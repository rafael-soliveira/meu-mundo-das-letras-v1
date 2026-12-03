"""Serviço de reconhecimento de voz (pt-BR, local).

M0: esqueleto honesto. Nenhum motor de reconhecimento está carregado ainda, e o
endpoint de saúde diz isso explicitamente para que o app nunca finja ter voz.
Vosk + faster-whisper chegam no M4.
"""
from fastapi import FastAPI

app = FastAPI(title="Meu Mundo das Letras - Voz", docs_url=None, openapi_url=None)


@app.get("/speech/health")
def health() -> dict:
    return {"status": "ok", "engines": {"vosk": False, "whisper": False}, "recognitionAvailable": False}
