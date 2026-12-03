"""Empacota o conteúdo para o app: apps/web/public/generated/{content.json,audio/,images/}."""
from __future__ import annotations

import json
import shutil

from .content import ROOT, Content
from .images import WORDS_DIR
from .tts import HUMAN_DIR, INDEX, TTS_DIR, itens

OUT = ROOT / "apps/web/public/generated"


def empacotar(c: Content) -> dict:
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "audio").mkdir(parents=True)
    (OUT / "images").mkdir(parents=True)

    idx = json.loads(INDEX.read_text(encoding="utf-8"))
    audio: dict[str, dict] = {}
    for it in itens(c):
        humano = HUMAN_DIR / f"{it.id}.mp3"
        if humano.exists() and humano.stat().st_size > 500:
            origem, fonte = humano, "humana"
            dur = None  # medido no cliente; gravação humana substitui o TTS
        else:
            origem, fonte = TTS_DIR / f"{it.id}.mp3", "tts"
            dur = idx[it.id]["duracao"]
            it.fala_auto = it.fala_auto or bool(idx[it.id].get("suspeito"))
        shutil.copyfile(origem, OUT / "audio" / f"{it.id}.mp3")
        audio[it.id] = {
            "d": dur, "fonte": fonte, "grupo": it.grupo,
            "revisar": bool(it.precisa_gravacao or it.fala_auto) and fonte == "tts",
        }

    for p in c.palavras:
        shutil.copyfile(WORDS_DIR / f"{p['id']}.webp", OUT / "images" / f"{p['id']}.webp")

    bundle = {
        "versao": 1,
        "meta": {"app": c.meta["app"], "mascote": c.meta["mascote"]},
        "letras": [
            {**l, "audioNome": f"letra-nome-{l['id']}", "audioSom": f"letra-som-{l['id']}"} for l in c.letras
        ],
        "vogais": [{**v, "audio": f"vogal-{v['id']}"} for v in c.vogais],
        "encontros": [{**e, "audio": f"enc-{e['id']}"} for e in c.encontros],
        "silabas": [
            {k: s[k] for k in ("id", "texto", "tipo", "dificuldade", "familia", "grupo", "mundo", "falaAuto")}
            | {"audio": f"sil-{s['id']}", "audioLento": f"sil-{s['id']}-lento"}
            for s in c.silabas
        ],
        "palavras": [
            {k: p[k] for k in ("id", "texto", "silabas", "silabasTexto", "categoria", "imagem", "estrangeira", "nivel")}
            | {"audio": f"pal-{p['id']}", "audioLento": f"pal-{p['id']}-lento"}
            for p in c.palavras
        ],
        "instrucoes": [{"id": i["id"], "texto": i["texto"], "audio": f"instr-{i['id']}"} for i in c.instrucoes],
        "falas": {g: [{"id": f["id"], "texto": f["texto"], "audio": f"fala-{f['id']}"} for f in fs] for g, fs in c.falas.items()},
        "audio": audio,
    }
    (OUT / "content.json").write_text(json.dumps(bundle, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tamanho = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    return {"arquivos_audio": len(audio), "imagens": len(c.palavras), "mb": round(tamanho / 1e6, 1)}
