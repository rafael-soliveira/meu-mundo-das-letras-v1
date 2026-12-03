"""Gera os áudios com edge-tts (voz neural pt-BR) e mantém um índice com duração e origem.

Cada item tem um id estável. Se existir assets/audio/human/<id>.mp3 (gravação humana),
o bundle usa essa e ignora a de TTS (ver bundle.py).
"""
from __future__ import annotations

import asyncio
import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

from .audio_proc import PROC_VERSION, processar
from .content import ROOT, Content

RAW_DIR = ROOT / "assets/audio/tts-raw"   # saída crua do serviço de TTS (cache; com silêncio)
TTS_DIR = ROOT / "assets/audio/tts"       # processada (sem silêncio, volume normalizado)
HUMAN_DIR = ROOT / "assets/audio/human"
INDEX = TTS_DIR / "index.json"
SIMULTANEOS = 6
TENTATIVAS = 4


@dataclass
class Item:
    id: str
    texto: str          # texto enviado ao TTS
    grupo: str
    lento: bool = False
    precisa_gravacao: bool = False   # o TTS só aproxima; ideal substituir por gravação humana
    fala_auto: bool = False          # pronúncia derivada por regra: revisar


def itens(c: Content) -> list[Item]:
    out: list[Item] = []
    ex = {p["id"]: p for p in c.palavras}

    for l in c.letras:
        out.append(Item(f"letra-nome-{l['id']}", l["nome"], "letras"))
        palavra = ex[l["exemplo"]]["texto"].lower()
        # O som isolado (fonema) não sai bem do TTS: usamos "bê, de bola" como aproximação.
        out.append(Item(f"letra-som-{l['id']}", f"{l['nome']}, de {palavra}", "letras-som", precisa_gravacao=True))

    for v in c.vogais:
        out.append(Item(f"vogal-{v['id']}", v["fala"], "vogais"))
    for e in c.encontros:
        out.append(Item(f"enc-{e['id']}", e["fala"], "encontros"))

    for s in c.silabas:
        # Fala derivada por regra OU grupo consonantal (CH, LH, NH, BR, CR...): o TTS pode errar
        # (ex.: inserir vogal entre as consoantes). Fica na fila de revisão humana.
        auto = s["falaAuto"] or s["grupo"] in ("digrafos", "encontros_consonantais")
        out.append(Item(f"sil-{s['id']}", s["fala"], f"silabas-{s['grupo']}", fala_auto=auto))
        out.append(Item(f"sil-{s['id']}-lento", s["fala"], f"silabas-{s['grupo']}", lento=True, fala_auto=auto))

    for p in c.palavras:
        out.append(Item(f"pal-{p['id']}", p["texto"].lower(), "palavras"))
        out.append(Item(f"pal-{p['id']}-lento", p["texto"].lower(), "palavras", lento=True))

    for i in c.instrucoes:
        out.append(Item(f"instr-{i['id']}", i["texto"], "instrucoes"))
    for grupo, fs in c.falas.items():
        for f in fs:
            out.append(Item(f"fala-{f['id']}", f["texto"], f"falas-{grupo}"))

    ids = [i.id for i in out]
    dups = {i for i in ids if ids.count(i) > 1}
    if dups:
        raise ValueError(f"ids de áudio duplicados: {sorted(dups)}")
    return out


def _hash(texto: str, voz: str, rate: str) -> str:
    return hashlib.sha1(f"{voz}|{rate}|{texto}".encode()).hexdigest()[:12]


def _texto_tts(it: Item) -> str:
    # Sílabas e letras muito curtas: o ponto final dá entonação de fim de frase.
    t = it.texto.strip()
    return t if t[-1] in ".!?" else t + "."


async def _gerar_um(it: Item, voz: str, rate: str, sem: asyncio.Semaphore) -> tuple[Item, str | None]:
    import edge_tts

    destino = RAW_DIR / f"{it.id}.mp3"
    async with sem:
        ultimo = None
        for tentativa in range(1, TENTATIVAS + 1):
            try:
                await edge_tts.Communicate(_texto_tts(it), voz, rate=rate).save(str(destino))
                if destino.exists() and destino.stat().st_size > 500:
                    return it, None
                ultimo = "arquivo vazio/curto"
            except Exception as e:  # rede, limite do serviço, etc.
                ultimo = f"{type(e).__name__}: {e}"
            await asyncio.sleep(1.5 * tentativa)
        destino.unlink(missing_ok=True)
        return it, ultimo


def gerar(c: Content, forcar: bool = False) -> dict:
    meta = c.meta
    voz = meta["vozes"]["padrao"]
    rates = meta["velocidades"]
    TTS_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    antigo = json.loads(INDEX.read_text(encoding="utf-8")) if INDEX.exists() else {}

    todos = itens(c)
    pendentes = []
    novo_idx: dict = {}
    reprocessar: list[str] = []
    for it in todos:
        rate = rates["lento"] if it.lento else rates["normal"]
        h = _hash(_texto_tts(it), voz, rate)
        reg = antigo.get(it.id)
        cru = RAW_DIR / f"{it.id}.mp3"
        if not forcar and reg and reg.get("hash") == h and cru.exists() and cru.stat().st_size > 500:
            novo_idx[it.id] = reg
            pronto = (TTS_DIR / f"{it.id}.mp3").exists() and reg.get("proc") == PROC_VERSION
            if not pronto:
                reprocessar.append(it.id)
        else:
            pendentes.append((it, rate, h))

    falhas: list[tuple[str, str]] = []

    async def rodar():
        sem = asyncio.Semaphore(SIMULTANEOS)
        res = await asyncio.gather(*[_gerar_um(it, voz, rate, sem) for it, rate, _ in pendentes])
        return res

    if pendentes:
        for (it, rate, h), (_, erro) in zip(pendentes, asyncio.run(rodar())):
            if erro:
                falhas.append((it.id, erro))
            else:
                novo_idx[it.id] = {"hash": h}
                reprocessar.append(it.id)

    # Pós-processamento: corta o silêncio do serviço e normaliza o volume.
    por_id = {i.id: i for i in todos}
    for id_ in reprocessar:
        if id_ not in novo_idx:
            continue
        try:
            dur = processar(RAW_DIR / f"{id_}.mp3", TTS_DIR / f"{id_}.mp3")
            novo_idx[id_].update({"proc": PROC_VERSION, "duracao": round(dur, 3)})
        except ValueError as e:
            falhas.append((id_, str(e)))
            novo_idx.pop(id_)

    for id_, reg in novo_idx.items():
        it = por_id[id_]
        reg.update({
            "texto": it.texto, "grupo": it.grupo, "voz": voz, "lento": it.lento,
            "precisaGravacao": it.precisa_gravacao, "falaAuto": it.fala_auto,
        })

    # Sílabas bem mais longas que as demais costumam indicar leitura errada do TTS
    # (soletrada, vogal extra...): marcamos como suspeitas para revisão humana.
    import statistics

    durs = [r["duracao"] for k, r in novo_idx.items() if k.startswith("sil-") and not r["lento"]]
    limite = statistics.median(durs) * 1.5 if durs else 0
    for k, r in novo_idx.items():
        r["suspeito"] = bool(k.startswith("sil-") and not r["lento"] and r["duracao"] > limite)

    INDEX.write_text(json.dumps(novo_idx, ensure_ascii=False, indent=1), encoding="utf-8")
    return {
        "total": len(todos), "gerados": len(pendentes), "reaproveitados": len(todos) - len(pendentes),
        "processados": len(reprocessar), "falhas": falhas,
    }
