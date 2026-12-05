"""Serviço de reconhecimento de voz (pt-BR, local, sem nuvem).

O áudio é processado em memória e DESCARTADO: nada é gravado em disco nem registrado em log.
Contrato do POST /speech/reconhecer:
  corpo: PCM 16-bit little-endian, mono, 16 kHz (application/octet-stream), até 6 s
  query: esperado = id da letra ("b")
"""
import os

from fastapi import FastAPI, HTTPException, Query, Request

from .reconhecedor import TAXA, Reconhecedor

MODELO = os.environ.get("VOSK_MODEL_DIR", "/opt/vosk-model")
MAX_BYTES = TAXA * 2 * 6

app = FastAPI(title="Meu Mundo das Letras - Voz", docs_url=None, openapi_url=None)
_reconhecedor: Reconhecedor | None = None
_erro_carga: str | None = None


def reconhecedor() -> Reconhecedor | None:
    global _reconhecedor, _erro_carga
    if _reconhecedor is None and _erro_carga is None:
        try:
            _reconhecedor = Reconhecedor(MODELO)
        except Exception as e:  # modelo ausente/corrompido: o health diz a verdade
            _erro_carga = f"{type(e).__name__}: {e}"
    return _reconhecedor


@app.on_event("startup")
def carregar_modelo() -> None:
    reconhecedor()


@app.get("/speech/health")
def health() -> dict:
    r = reconhecedor()
    return {
        "status": "ok",
        "engines": {"vosk": r is not None, "whisper": False},
        "recognitionAvailable": r is not None,
        "modelo": "vosk-model-small-pt-0.3" if r else None,
        "letras": r.letras_suportadas if r else [],
        "erro": _erro_carga,
    }


@app.post("/speech/reconhecer")
async def reconhecer(request: Request, esperado: str = Query(min_length=1, max_length=1)) -> dict:
    r = reconhecedor()
    if r is None:
        raise HTTPException(503, "reconhecimento de voz indisponível")
    if esperado not in r.letras_suportadas:
        raise HTTPException(422, f"letra '{esperado}' não é reconhecível por nome com este modelo")
    pcm = await request.body()
    if len(pcm) > MAX_BYTES:
        raise HTTPException(413, "áudio longo demais (máximo 6 s)")
    return r.reconhecer(pcm, esperado)
