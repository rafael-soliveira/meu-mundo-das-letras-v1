"""Ferramentas do projeto. Uso: docker compose --profile tools run --rm tools <comando>

  validate [--sem-midia]   valida o conteúdo (e, por padrão, imagens e áudios existentes)
  report                   resumo do conteúdo
  images [--check]         baixa as imagens das palavras (--check só confere os nomes)
  tts [--force]            gera os áudios com edge-tts (reaproveita o que não mudou)
  bundle                   empacota conteúdo+mídia para o app
  build                    images -> tts -> validate -> bundle
  icons                    ícones PNG da PWA
"""
import argparse
import sys

from .content import ROOT, carregar


def _carregar_ou_sair():
    c = carregar()
    for w in c.warnings:
        print("aviso:", w)
    if c.errors:
        print(f"\n{len(c.errors)} erro(s) no conteúdo:")
        for e in c.errors:
            print("  ✘", e)
        sys.exit(1)
    return c


def cmd_validate(a: argparse.Namespace) -> int:
    from .validate import checar_midia, relatorio

    c = _carregar_ou_sair()
    print(relatorio(c))
    if not a.sem_midia:
        erros = checar_midia(c)
        if erros:
            print(f"\n{len(erros)} problema(s) de mídia:")
            for e in erros[:60]:
                print("  ✘", e)
            if len(erros) > 60:
                print(f"  ... e mais {len(erros) - 60}")
            return 1
        print("mídia: todas as imagens e áudios existem e são válidos ✔")
    print("conteúdo válido ✔")
    return 0


def cmd_report(_: argparse.Namespace) -> int:
    from .validate import relatorio

    print(relatorio(_carregar_ou_sair()))
    return 0


def cmd_images(a: argparse.Namespace) -> int:
    from . import images

    c = _carregar_ou_sair()
    idx = images.carregar_indice()
    erros = images.verificar_nomes(c, idx)
    if erros:
        print("nomes de emoji inválidos:")
        for e in erros:
            print("  ✘", e)
        return 1
    print(f"todos os {len(c.palavras)} nomes de emoji existem no Fluent Emoji")
    if a.check:
        return 0
    images.baixar_licenca()
    novas, ja = images.baixar(c, idx)
    print(f"imagens: {novas} baixadas, {ja} já existiam")
    return 0


def cmd_tts(a: argparse.Namespace) -> int:
    from . import tts

    c = _carregar_ou_sair()
    r = tts.gerar(c, forcar=a.force)
    print(f"áudios: {r['total']} no total | {r['gerados']} gerados | {r['reaproveitados']} reaproveitados | {len(r['falhas'])} falhas")
    for id_, erro in r["falhas"][:30]:
        print("  ✘", id_, erro)
    return 1 if r["falhas"] else 0


def cmd_bundle(_: argparse.Namespace) -> int:
    from .bundle import empacotar

    c = _carregar_ou_sair()
    r = empacotar(c)
    print(f"bundle: {r['arquivos_audio']} áudios, {r['imagens']} imagens, {r['mb']} MB em apps/web/public/generated")
    return 0


def cmd_build(a: argparse.Namespace) -> int:
    for passo in (cmd_images, cmd_tts, cmd_validate, cmd_bundle):
        ns = argparse.Namespace(check=False, force=False, sem_midia=False)
        if passo(ns) != 0:
            print(f"\nconstrução interrompida em: {passo.__name__}")
            return 1
    return 0


def cmd_icons(_: argparse.Namespace) -> int:
    from PIL import Image, ImageDraw, ImageFont

    out = ROOT / "apps/web/public/icons"
    out.mkdir(parents=True, exist_ok=True)

    def make(size: int, maskable: bool) -> Image.Image:
        img = Image.new("RGB", (size, size), "#7c3aed")
        d = ImageDraw.Draw(img)
        for y in range(size):
            t = y / (size - 1)
            d.line([(0, y), (size, y)], fill=(int(124 + 112 * t), int(58 + 14 * t), int(237 - 84 * t)))
        pad = size * (0.2 if maskable else 0.1)
        d.rounded_rectangle([pad, pad, size - pad, size - pad], radius=size * 0.18, fill="#fff7d6")
        d.text((size / 2, size / 2), "Aa", font=ImageFont.load_default(size=int(size * 0.5)), fill="#7c3aed", anchor="mm")
        s, cx, cy = size * 0.09, size * 0.76, size * 0.27
        d.polygon([(cx, cy - s), (cx + s * .3, cy - s * .3), (cx + s, cy), (cx + s * .3, cy + s * .3),
                   (cx, cy + s), (cx - s * .3, cy + s * .3), (cx - s, cy), (cx - s * .3, cy - s * .3)], fill="#fbbf24")
        return img

    for size in (192, 512):
        make(size, False).save(out / f"icon-{size}.png")
        make(size, True).save(out / f"icon-{size}-maskable.png")
    make(180, False).save(out / "apple-touch-icon.png")
    print("ícones gerados em", out)
    return 0


def cmd_voicefix(_: argparse.Namespace) -> int:
    """Converte os áudios `letra-nome-*` (TTS) em WAV 16 kHz mono: o formato que o serviço de voz recebe.
    Servem de fixtures dos testes do reconhecimento (voz sintética: avaliação OTIMISTA)."""
    import wave

    import miniaudio

    out = ROOT / "services/speech/tests/fixtures"
    out.mkdir(parents=True, exist_ok=True)
    n = 0
    for mp3 in sorted((ROOT / "assets/audio/tts").glob("letra-nome-*.mp3")):
        d = miniaudio.decode_file(str(mp3), output_format=miniaudio.SampleFormat.SIGNED16, nchannels=1, sample_rate=16000)
        letra = mp3.stem.removeprefix("letra-nome-")
        pad = b"\x00\x00" * 2400  # 0,15 s de silêncio antes e depois, como numa gravação real
        with wave.open(str(out / f"letra-{letra}.wav"), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(16000)
            w.writeframes(pad + d.samples.tobytes() + pad)
        n += 1
    print(f"{n} fixtures de voz em {out}")
    return 0


def main() -> int:
    p = argparse.ArgumentParser(prog="tools", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    v = sub.add_parser("validate"); v.add_argument("--sem-midia", action="store_true"); v.set_defaults(fn=cmd_validate)
    sub.add_parser("report").set_defaults(fn=cmd_report)
    i = sub.add_parser("images"); i.add_argument("--check", action="store_true"); i.set_defaults(fn=cmd_images)
    t = sub.add_parser("tts"); t.add_argument("--force", action="store_true"); t.set_defaults(fn=cmd_tts)
    sub.add_parser("bundle").set_defaults(fn=cmd_bundle)
    sub.add_parser("build").set_defaults(fn=cmd_build)
    sub.add_parser("icons").set_defaults(fn=cmd_icons)
    sub.add_parser("voicefix").set_defaults(fn=cmd_voicefix)
    a = p.parse_args()
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
