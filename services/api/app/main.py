"""API do Meu Mundo das Letras.

M0: apenas saúde/diagnóstico. Perfis, progresso, recompensas e painel dos pais
entram nos marcos seguintes.
"""
import os
import tempfile
from pathlib import Path

from fastapi import FastAPI

DATA_DIR = Path(os.environ.get("DATA_DIR", "/data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Meu Mundo das Letras - API", docs_url="/api/docs", openapi_url="/api/openapi.json")


@app.get("/api/health")
def health() -> dict:
    # Confirma que o volume de dados é gravável (progresso precisa persistir).
    # Um arquivo temporário ÚNICO por requisição: um nome fixo causava corrida
    # (uma requisição apagava o arquivo enquanto outra o usava => falso "não grava").
    try:
        with tempfile.NamedTemporaryFile(dir=DATA_DIR, prefix=".write-probe-") as f:
            f.write(b"ok")
            f.flush()
        writable = True
    except OSError:
        writable = False
    return {"status": "ok" if writable else "degraded", "dataWritable": writable}
