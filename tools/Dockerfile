FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /workspace

COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt

# O repositório é montado em /workspace (veja docker-compose.yml).
ENTRYPOINT ["python", "-m", "tools"]
CMD ["--help"]
