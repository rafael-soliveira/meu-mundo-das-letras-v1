FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 VOSK_MODEL_DIR=/opt/vosk-model-small-pt-0.3
WORKDIR /srv

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Modelo pt-BR (32 MB) com hash fixado: o build falha se o arquivo for diferente do verificado.
COPY fetch_model.py .
RUN python fetch_model.py && rm fetch_model.py

COPY app ./app
COPY tests ./tests
COPY pytest.ini .

EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
