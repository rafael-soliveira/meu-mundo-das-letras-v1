"""Imagens das palavras: Microsoft Fluent Emoji 3D (licença MIT).

Baixa só os emojis usados, converte para WebP 256x256 e grava em assets/images/words/<id>.webp.
"""
from __future__ import annotations

import difflib
import io
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

from .content import ROOT, Content

IMG_DIR = ROOT / "assets/images"
WORDS_DIR = IMG_DIR / "words"
INDEX = IMG_DIR / "_fluent_index.json"
REPO = "microsoft/fluentui-emoji"
UA = {"User-Agent": "mundo-das-letras-tools"}
TAMANHO = 256


def _get(url: str, timeout: int = 60) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def carregar_indice(forcar: bool = False) -> dict[str, str]:
    """nome do emoji (minúsculas) -> caminho do PNG 3D no repositório."""
    if INDEX.exists() and not forcar:
        return json.loads(INDEX.read_text(encoding="utf-8"))
    tree = json.loads(_get(f"https://api.github.com/repos/{REPO}/git/trees/main?recursive=1", 120))
    if tree.get("truncated"):
        raise RuntimeError("lista do GitHub truncada; índice incompleto")
    direto: dict[str, str] = {}
    padrao: dict[str, str] = {}
    for e in tree["tree"]:
        p = e["path"]
        m = re.fullmatch(r"assets/([^/]+)/3D/[^/]+\.png", p)
        if m:
            direto[m.group(1).lower()] = p
            continue
        m = re.fullmatch(r"assets/([^/]+)/Default/3D/[^/]+\.png", p)
        if m:
            padrao[m.group(1).lower()] = p
    idx = {**padrao, **direto}
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    INDEX.write_text(json.dumps(idx, ensure_ascii=False, indent=0), encoding="utf-8")
    return idx


def verificar_nomes(c: Content, idx: dict[str, str]) -> list[str]:
    erros = []
    for p in c.palavras:
        if p["imagemEmoji"].lower() not in idx:
            sug = difflib.get_close_matches(p["imagemEmoji"].lower(), idx.keys(), n=4, cutoff=0.5)
            erros.append(f"{p['texto']}: emoji '{p['imagemEmoji']}' não existe. Parecidos: {sug}")
    return erros


def baixar(c: Content, idx: dict[str, str]) -> tuple[int, int]:
    """Baixa o que falta. Devolve (baixadas, já existentes)."""
    from PIL import Image

    WORDS_DIR.mkdir(parents=True, exist_ok=True)
    novas = existentes = 0
    for p in c.palavras:
        destino = WORDS_DIR / f"{p['id']}.webp"
        if destino.exists() and destino.stat().st_size > 0:
            existentes += 1
            continue
        caminho = idx[p["imagemEmoji"].lower()]
        url = f"https://raw.githubusercontent.com/{REPO}/main/" + urllib.parse.quote(caminho)
        dados = _get(url)
        img = Image.open(io.BytesIO(dados))
        img.load()  # falha cedo se o arquivo estiver corrompido
        img = img.convert("RGBA").resize((TAMANHO, TAMANHO), Image.LANCZOS)
        img.save(destino, "WEBP", quality=88, method=6)
        novas += 1
    return novas, existentes


def baixar_licenca() -> None:
    lic = IMG_DIR / "FLUENT-EMOJI-LICENSE.txt"
    if not lic.exists():
        lic.write_bytes(_get(f"https://raw.githubusercontent.com/{REPO}/main/LICENSE"))
    (IMG_DIR / "ATTRIBUTION.md").write_text(
        "# Imagens\n\nAs ilustrações das palavras são **Fluent Emoji 3D**, © Microsoft Corporation, "
        "licença MIT (ver `FLUENT-EMOJI-LICENSE.txt`). Fonte: https://github.com/microsoft/fluentui-emoji\n"
        "Convertidas para WebP 256x256.\n",
        encoding="utf-8",
    )
