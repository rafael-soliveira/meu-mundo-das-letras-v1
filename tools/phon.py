"""Fonética e silabação do português do Brasil usadas na geração de conteúdo."""
from __future__ import annotations

import re
import unicodedata

VOGAIS = set("aeiouáéíóúâêôãõà")
ACENTO_FINAL = {"a": "á", "e": "ê", "o": "ô"}  # vogal final sem acento -> pista para o TTS
CLUSTERS = ("br", "cr", "dr", "fr", "gr", "pr", "tr", "vr", "bl", "cl", "fl", "gl", "pl", "tl")


def fold(s: str) -> str:
    """minúsculas sem acentos (ç -> c)."""
    d = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in d if unicodedata.category(c) != "Mn")


def slug_palavra(texto: str) -> str:
    return fold(texto).replace(" ", "-")


_MARCAS = {"́": "ac", "̂": "ci", "̃": "ti", "̧": "ce", "̀": "gr"}


def slug_silaba(texto: str) -> str:
    """id estável e único de uma sílaba. Acentos viram sufixos (ré -> re_ac, ça -> ca_ce),
    para que RÉ e RE (áudios diferentes) nunca colidam."""
    base, marcas = [], []
    for ch in unicodedata.normalize("NFD", texto.lower()):
        if unicodedata.category(ch) == "Mn":
            marcas.append(_MARCAS.get(ch, "x"))
        else:
            base.append(ch)
    return "".join(base) + ("_" + "_".join(marcas) if marcas else "")


def _is_vogal(c: str) -> bool:
    return c in VOGAIS


def classificar_silaba(texto: str) -> tuple[str, int]:
    """Devolve (tipo, dificuldade 1-4).

    tipo: V, CV, CVC, DIT (ditongo/hiato), NAS (nasal), DIG (CH/LH/NH), CCV (encontro consonantal)
    dificuldade: 1 simples | 3 CVC/nasal/ditongo | 4 dígrafo/encontro consonantal
    """
    t = unicodedata.normalize("NFC", texto.lower())
    onset_len = 0
    tipo_onset = None
    if t[:2] in ("ch", "lh", "nh"):
        onset_len, tipo_onset = 2, "DIG"
    elif t[:2] in CLUSTERS and len(t) > 2 and _is_vogal(t[2]):
        onset_len, tipo_onset = 2, "CCV"
    elif t[:2] in ("qu", "gu") and len(t) > 2 and _is_vogal(t[2]):
        onset_len = 2  # o U é parte da "consoante" QU/GU
    elif t and not _is_vogal(t[0]):
        onset_len = 1
    resto = t[onset_len:]

    i = 0
    while i < len(resto) and _is_vogal(resto[i]):
        i += 1
    nucleo, coda = resto[:i], resto[i:]

    nasal = any(c in "ãõ" for c in t) or coda[:1] in ("m", "n")
    if tipo_onset:
        return tipo_onset, 4
    if nasal:
        return "NAS", 3
    if coda:
        return "CVC", 3
    if len(nucleo) > 1:
        return "DIT", 3
    return ("CV" if onset_len else "V"), 1


def nivel_palavra(ranks: list[int]) -> int:
    """1: dissílaba simples | 2: 3+ sílabas simples | 3: CVC/nasal/ditongo | 4: dígrafo/encontro consonantal."""
    m = max(ranks)
    if m >= 4:
        return 4
    if m == 3:
        return 3
    return 1 if len(ranks) <= 2 else 2


def fala_automatica(texto: str) -> str:
    """Texto para o TTS de uma sílaba que NÃO está nas famílias. É uma aproximação:
    o resultado fica marcado como 'fala automática' para revisão humana."""
    t = unicodedata.normalize("NFC", texto.lower())
    if any(ord(c) > 127 for c in t):  # já tem acento/til: o TTS entende
        return t
    if t[-1] in ACENTO_FINAL and len(t) > 1:
        antes = t[-2]
        # consoante antes da vogal (BA) ou o U de QU/GU (GUA, QUA): sílaba aberta -> acentua
        if not _is_vogal(antes) or (antes == "u" and len(t) > 2 and t[-3] in "gq"):
            return t[:-1] + ACENTO_FINAL[t[-1]]
    return t


def vogal_com_acento(v: str) -> str:
    return {"a": "á", "e": "ê", "i": "i", "o": "ô", "u": "u"}[v]
