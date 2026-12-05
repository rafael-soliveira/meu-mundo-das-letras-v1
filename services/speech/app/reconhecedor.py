"""Reconhecimento de nomes de letras com Vosk e gramática restrita (local, sem nuvem).

Decisão em 3 classes (nunca punitiva; quem decide o que fazer é o app):
  correto      a letra esperada foi reconhecida com confiança suficiente
  outra        o reconhecedor ouviu, com alta confiança, OUTRA letra
  nao_entendi  silêncio, volume baixo, áudio curto, ruído ou baixa confiança — falha TÉCNICA,
               que NÃO deve ser tratada como erro de pronúncia da criança

Um único motor não consegue afirmar "pronunciou errado": por isso `outra` pede apenas para ouvir
o modelo e tentar de novo, e o app não desconta nada.
"""
from __future__ import annotations

import json
import math
from array import array

from vosk import KaldiRecognizer, Model, SetLogLevel

from .letras import EXCLUIDAS, NOMES_ACEITOS

TAXA = 16000
DURACAO_MINIMA_S = 0.25
RMS_MINIMO = 0.008  # ~ -42 dBFS: abaixo disso é silêncio/microfone mudo
# Calibrados com a tabela medida em tests/: acertos legítimos têm confiança de 0,48 (A, C) a 1,0;
# as confusões de baixa confiança (O->"á" 0,32; P->"tê" 0,41) ficam abaixo de 0,45.
CONF_CORRETO = 0.45
CONF_OUTRA = 0.85


def rms_normalizado(pcm: bytes) -> float:
    amostras = array("h")
    amostras.frombytes(pcm[: len(pcm) - (len(pcm) % 2)])
    if not amostras:
        return 0.0
    return math.sqrt(sum(a * a for a in amostras) / len(amostras)) / 32768.0


class Reconhecedor:
    def __init__(self, caminho_modelo: str):
        SetLogLevel(-1)
        self.modelo = Model(caminho_modelo)
        # palavra -> letra, só com o que o vocabulário do modelo realmente contém
        self.palavras: dict[str, str] = {}
        for letra, nomes in NOMES_ACEITOS.items():
            for nome in nomes:
                if self.modelo.vosk_model_find_word(nome) > 0:
                    self.palavras[nome] = letra
        self.gramatica = json.dumps(list(self.palavras) + ["[unk]"], ensure_ascii=False)

    @property
    def letras_suportadas(self) -> list[str]:
        return sorted(set(self.palavras.values()) - EXCLUIDAS)

    def reconhecer(self, pcm: bytes, esperado: str) -> dict:
        duracao = len(pcm) / 2 / TAXA
        rms = rms_normalizado(pcm)
        base = {"duracao": round(duracao, 2), "rms": round(rms, 4), "esperado": esperado, "motor": "vosk"}

        if duracao < DURACAO_MINIMA_S:
            return {**base, "resultado": "nao_entendi", "motivo": "curto", "reconhecido": None, "palavras": []}
        if rms < RMS_MINIMO:
            return {**base, "resultado": "nao_entendi", "motivo": "silencio", "reconhecido": None, "palavras": []}

        rec = KaldiRecognizer(self.modelo, TAXA, self.gramatica)
        rec.SetWords(True)
        rec.AcceptWaveform(pcm)
        final = json.loads(rec.FinalResult())
        ouvidas = [
            {"palavra": p["word"], "conf": round(float(p.get("conf", 0.0)), 3)}
            for p in final.get("result", [])
            if p["word"] != "[unk]" and p["word"] in self.palavras
        ]
        base["texto"] = final.get("text", "")
        base["palavras"] = ouvidas

        pela_letra: dict[str, float] = {}
        for o in ouvidas:
            letra = self.palavras[o["palavra"]]
            pela_letra[letra] = max(pela_letra.get(letra, 0.0), o["conf"])

        if pela_letra.get(esperado, 0.0) >= CONF_CORRETO:
            return {**base, "resultado": "correto", "reconhecido": esperado}
        outras = {k: v for k, v in pela_letra.items() if k != esperado and v >= CONF_OUTRA}
        if outras:
            melhor = max(outras, key=outras.get)
            return {**base, "resultado": "outra", "reconhecido": melhor}
        return {**base, "resultado": "nao_entendi", "motivo": "baixa_confianca" if ouvidas else "nada_reconhecido", "reconhecido": None}
