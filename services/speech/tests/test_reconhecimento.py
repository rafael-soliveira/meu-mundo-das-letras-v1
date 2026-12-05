"""Avaliação do reconhecimento com áudio REAL de letras (voz sintética do TTS).

ATENÇÃO: voz sintética limpa é uma avaliação otimista. Fala infantil, ruído de sala e sotaques
podem ser bem piores; por isso o app nunca pune uma tentativa não reconhecida.
"""
import random
import struct
import wave
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.letras import NOMES_ACEITOS
from app.main import app, reconhecedor

FIX = Path(__file__).parent / "fixtures"


def pcm(letra: str) -> bytes:
    with wave.open(str(FIX / f"letra-{letra}.wav"), "rb") as w:
        assert w.getframerate() == 16000 and w.getnchannels() == 1 and w.getsampwidth() == 2
        return w.readframes(w.getnframes())


@pytest.fixture(scope="module")
def rec():
    r = reconhecedor()
    assert r is not None, "modelo de voz não carregou"
    return r


def test_so_oferece_letras_que_o_modelo_realmente_reconhece(rec):
    """F, G, N, W não existem no vocabulário; O, P, R, X, Z foram MEDIDOS como não confiáveis."""
    for letra in "fgnwoprxz":
        assert letra not in rec.letras_suportadas
    assert rec.letras_suportadas == list("abcdehijklmqstuvy")


def test_cada_letra_suportada_e_reconhecida_com_a_voz_do_tts(rec):
    """O Vosk NÃO é determinístico (a mesma gravação varia um pouco): cada letra é tentada 3 vezes
    e precisa ser reconhecida em pelo menos 2."""
    falhas = {}
    for letra in rec.letras_suportadas:
        resultados = [rec.reconhecer(pcm(letra), letra) for _ in range(3)]
        certos = sum(r["resultado"] == "correto" for r in resultados)
        if certos < 2:
            falhas[letra] = (certos, [(r["resultado"], r.get("texto"), r["palavras"]) for r in resultados])
    total = len(rec.letras_suportadas)
    print(f"\nreconhecidas de forma estável: {total - len(falhas)}/{total}")
    for letra, info in falhas.items():
        print(f"  FALHOU {letra}: {info}")
    assert not falhas, f"letras oferecidas que não são reconhecidas de forma estável: {falhas}"


def test_letra_trocada_nunca_conta_como_correta(rec):
    """Dizer 'bê' quando se pedia 'pê' (ou qualquer outra) não pode virar 'correto'."""
    confusoes = []
    for falada in rec.letras_suportadas:
        for pedida in rec.letras_suportadas:
            if falada != pedida and rec.reconhecer(pcm(falada), pedida)["resultado"] == "correto":
                confusoes.append((falada, pedida))
    print(f"\nconfusões aceitas indevidamente: {confusoes}")
    total = len(rec.letras_suportadas) * (len(rec.letras_suportadas) - 1)
    assert len(confusoes) / total <= 0.02, confusoes


def test_silencio_nao_e_entendido_e_nao_e_erro_de_pronuncia(rec):
    r = rec.reconhecer(b"\x00\x00" * 24000, "b")
    assert r["resultado"] == "nao_entendi" and r["motivo"] == "silencio"


def test_audio_curto_demais(rec):
    assert rec.reconhecer(b"\x10\x00" * 800, "b")["resultado"] == "nao_entendi"


def test_ruido_branco_nao_vira_letra_correta(rec):
    random.seed(7)
    ruido = struct.pack("<24000h", *[random.randint(-6000, 6000) for _ in range(24000)])
    for letra in ("b", "a", "o"):
        assert rec.reconhecer(ruido, letra)["resultado"] != "correto"


def test_api_corpo_pcm_e_contrato():
    c = TestClient(app)
    h = c.get("/speech/health").json()
    assert h["recognitionAvailable"] is True and h["engines"]["vosk"] is True
    assert "b" in h["letras"] and "f" not in h["letras"]

    ok = c.post("/speech/reconhecer?esperado=b", content=pcm("b"), headers={"content-type": "application/octet-stream"})
    assert ok.status_code == 200
    corpo = ok.json()
    assert corpo["resultado"] == "correto" and corpo["reconhecido"] == "b" and corpo["motor"] == "vosk"

    assert c.post("/speech/reconhecer?esperado=f", content=pcm("b")).status_code == 422  # letra não suportada
    assert c.post("/speech/reconhecer?esperado=b", content=b"\x00" * (16000 * 2 * 7)).status_code == 413  # longo demais


def test_nomes_aceitos_cobrem_o_alfabeto():
    assert sorted(NOMES_ACEITOS) == list("abcdefghijklmnopqrstuvwxyz")
