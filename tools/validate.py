"""Validação do conteúdo e da mídia. Falha (código != 0) se algo estiver errado."""
from __future__ import annotations

import json

from .content import Content
from .images import TAMANHO, WORDS_DIR
from .tts import HUMAN_DIR, INDEX, TTS_DIR, itens

DURACAO_MINIMA = 0.15  # s: abaixo disso o áudio é praticamente silêncio


def checar_midia(c: Content) -> list[str]:
    from PIL import Image

    erros: list[str] = []

    for p in c.palavras:
        arq = WORDS_DIR / f"{p['id']}.webp"
        if not arq.exists():
            erros.append(f"imagem ausente: {arq.name} ({p['texto']})")
            continue
        try:
            with Image.open(arq) as im:
                if im.size != (TAMANHO, TAMANHO):
                    erros.append(f"imagem {arq.name} com tamanho {im.size}")
                if im.mode != "RGBA":
                    erros.append(f"imagem {arq.name} sem canal alfa ({im.mode})")
        except Exception as e:
            erros.append(f"imagem corrompida {arq.name}: {e}")

    idx = json.loads(INDEX.read_text(encoding="utf-8")) if INDEX.exists() else {}
    for it in itens(c):
        humano = HUMAN_DIR / f"{it.id}.mp3"
        tts = TTS_DIR / f"{it.id}.mp3"
        if humano.exists() and humano.stat().st_size > 500:
            continue
        if not tts.exists() or tts.stat().st_size <= 500:
            erros.append(f"áudio ausente: {it.id} ('{it.texto}')")
            continue
        reg = idx.get(it.id)
        if not reg:
            erros.append(f"áudio sem registro no índice: {it.id}")
        elif reg["duracao"] < DURACAO_MINIMA:
            erros.append(f"áudio quase mudo: {it.id} ({reg['duracao']}s)")
    return erros


def relatorio(c: Content) -> str:
    por_nivel: dict[int, int] = {}
    for p in c.palavras:
        if p["nivel"]:
            por_nivel[p["nivel"]] = por_nivel.get(p["nivel"], 0) + 1
    cats: dict[str, int] = {}
    for p in c.palavras:
        cats[p["categoria"]] = cats.get(p["categoria"], 0) + 1
    por_grupo: dict[str, int] = {}
    for s in c.silabas:
        por_grupo[s["grupo"]] = por_grupo.get(s["grupo"], 0) + 1
    linhas = [
        f"letras: {len(c.letras)} | vogais: {len(c.vogais)} | encontros vocálicos: {len(c.encontros)}",
        f"sílabas: {len(c.silabas)}  {dict(sorted(por_grupo.items()))}",
        f"palavras: {len(c.palavras)}  por nível {dict(sorted(por_nivel.items()))}  (+{sum(1 for p in c.palavras if p['estrangeira'])} estrangeiras)",
        f"categorias: {dict(sorted(cats.items()))}",
        f"instruções: {len(c.instrucoes)} | falas da mascote: {sum(len(v) for v in c.falas.values())}",
        f"áudios previstos: {len(itens(c))}",
    ]
    return "\n".join(linhas)
