"""Carrega o conteúdo pedagógico (YAML), deriva ids/níveis/sílabas e valida tudo."""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml

from .phon import (
    classificar_silaba,
    fala_automatica,
    fold,
    nivel_palavra,
    slug_palavra,
    slug_silaba,
    vogal_com_acento,
)

ROOT = Path("/workspace")
CONTENT = ROOT / "content"
VOGAIS = "aeiou"


@dataclass
class Content:
    meta: dict
    letras: list[dict]
    vogais: list[dict]
    encontros: list[dict]
    silabas: list[dict]
    palavras: list[dict]
    instrucoes: list[dict]
    falas: dict[str, list[dict]]
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def _yaml(path: Path):
    with path.open(encoding="utf-8") as f:
        return yaml.safe_load(f)


def _subst(texto: str, meta: dict) -> str:
    return texto.replace("{mascote}", meta["mascote"]["nome"])


def _build_familias(spec: dict) -> list[dict]:
    out: list[dict] = []

    def add(grupo: str, mundo: int, itens: list[dict], vogais_padrao=VOGAIS):
        for it in itens:
            for v in it.get("vogais", vogais_padrao):
                texto = (it["id"] + v).upper()
                fala = it["fonema"] + vogal_com_acento(v)
                tipo, rank = classificar_silaba(texto)
                out.append({
                    "id": slug_silaba(texto), "texto": texto, "tipo": tipo, "dificuldade": rank,
                    "familia": it["id"], "grupo": grupo, "mundo": mundo,
                    "fala": spec.get("ajustes", {}).get(slug_silaba(texto), fala),
                    "falaAuto": False, "derivada": False,
                })

    add("simples", 3, spec["simples"])
    add("qugu", 3, spec["qugu"])
    add("digrafos", 6, spec["digrafos"])
    add("encontros_consonantais", 6, spec["encontros_consonantais"])
    return out


def carregar() -> Content:
    meta = _yaml(CONTENT / "meta.yaml")
    err: list[str] = []
    warn: list[str] = []

    # ---- letras ----
    letras = _yaml(CONTENT / "letters.yaml")["letters"]

    # ---- vogais e encontros ----
    vv = _yaml(CONTENT / "vowels.yaml")
    vogais, encontros = vv["vogais"], vv["encontros"]

    # ---- sílabas: famílias + vogais ----
    sspec = _yaml(CONTENT / "syllables.yaml")
    silabas = _build_familias(sspec)
    for v in vogais:
        silabas.append({
            "id": slug_silaba(v["texto"]), "texto": v["texto"], "tipo": "V", "dificuldade": 1,
            "familia": None, "grupo": "vogais", "mundo": 2, "fala": v["fala"],
            "falaAuto": False, "derivada": False,
        })
    por_texto = {s["texto"]: s for s in silabas}
    ids = [s["id"] for s in silabas]
    for dup in {i for i in ids if ids.count(i) > 1}:
        err.append(f"id de sílaba duplicado: {dup}")

    # ---- palavras ----
    palavras: list[dict] = []
    vistos: dict[str, str] = {}
    for arq in sorted((CONTENT / "words").glob("*.yaml")):
        dados = _yaml(arq)
        cat_arquivo = dados["categoria"]
        for texto, d in dados["palavras"].items():
            pid = d.get("id") or slug_palavra(texto)  # `id:` explícito resolve colisões (VOVÓ/VOVÔ)
            if pid in vistos:
                err.append(f"palavra duplicada: {texto} ({arq.name} e {vistos[pid]})")
            vistos[pid] = arq.name
            sil = d["s"].split("-")
            if "".join(sil) != texto:
                err.append(f"{texto}: sílabas {d['s']} não formam a palavra")
            estrangeira = bool(d.get("estrangeira"))
            sil_ids: list[str] = []
            ranks: list[int] = []
            if not estrangeira:
                for st in sil:
                    if st not in por_texto:
                        tipo, rank = classificar_silaba(st)
                        s = {
                            "id": slug_silaba(st), "texto": st, "tipo": tipo, "dificuldade": rank,
                            "familia": None, "grupo": "derivadas", "mundo": None,
                            "fala": sspec.get("ajustes", {}).get(slug_silaba(st), fala_automatica(st)),
                            "falaAuto": slug_silaba(st) not in sspec.get("ajustes", {}),
                            "derivada": True,
                        }
                        silabas.append(s)
                        por_texto[st] = s
                    s = por_texto[st]
                    sil_ids.append(s["id"])
                    ranks.append(s["dificuldade"])
            palavras.append({
                "id": pid, "texto": texto, "silabasTexto": sil, "silabas": sil_ids,
                "categoria": d.get("cat", cat_arquivo), "imagemEmoji": d["i"],
                "imagem": f"images/{pid}.webp", "estrangeira": estrangeira,
                "nivel": nivel_palavra(ranks) if ranks else None,
            })

    ids_pal = {p["id"]: p for p in palavras}

    # ---- letras: exemplo existe e começa com a letra ----
    ids_letras = [l["id"] for l in letras]
    if len(set(ids_letras)) != 26:
        err.append(f"esperadas 26 letras distintas, achei {len(set(ids_letras))}")
    for l in letras:
        ex = ids_pal.get(l["exemplo"])
        if not ex:
            err.append(f"letra {l['id']}: palavra-exemplo '{l['exemplo']}' não existe")
        elif not fold(ex["texto"]).startswith(l["id"]):
            err.append(f"letra {l['id']}: exemplo '{ex['texto']}' não começa com {l['maiuscula']}")
        for p in l.get("parecidas", []):
            if p not in ids_letras:
                err.append(f"letra {l['id']}: parecida '{p}' inexistente")

    # ---- vogais/encontros: exemplo existe e contém o som ----
    for item in vogais + encontros:
        ex = ids_pal.get(item["exemplo"])
        if not ex:
            err.append(f"'{item['texto']}': palavra-exemplo '{item['exemplo']}' não existe")
        elif fold(item["texto"]) not in fold(ex["texto"]):
            err.append(f"'{item['texto']}': exemplo '{ex['texto']}' não contém {item['texto']}")

    # ---- imagens repetidas deixam a associação ambígua ----
    por_img: dict[str, list[str]] = {}
    for p in palavras:
        por_img.setdefault(p["imagemEmoji"], []).append(p["texto"])
    for emoji, ws in por_img.items():
        if len(ws) > 1:
            err.append(f"mesma imagem '{emoji}' usada por {ws} (associação ambígua)")

    instrucoes = [{**i, "texto": _subst(i["texto"], meta)} for i in _yaml(CONTENT / "instructions.yaml")["instrucoes"]]
    falas = {
        g: [{**f, "texto": _subst(f["texto"], meta)} for f in itens]
        for g, itens in _yaml(CONTENT / "mascot_lines.yaml")["falas"].items()
    }

    todas = [i["id"] for i in instrucoes] + [f["id"] for g in falas.values() for f in g]
    for dup in {i for i in todas if todas.count(i) > 1}:
        err.append(f"id de instrução/fala duplicado: {dup}")

    n_auto = sum(1 for s in silabas if s["falaAuto"])
    warn.append(f"{n_auto} sílabas com fala automática (revisar pronúncia no Estúdio de Voz)")

    return Content(meta, letras, vogais, encontros, silabas, palavras, instrucoes, falas, err, warn)
