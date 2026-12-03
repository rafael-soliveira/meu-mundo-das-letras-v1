# Imagem de testes ponta a ponta (navegador real, Chromium).
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates libnss3-tools \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /e2e
COPY package.json ./
RUN npm install && npx playwright install --with-deps chromium
COPY entrypoint.sh /e2e/entrypoint.sh
RUN chmod +x /e2e/entrypoint.sh
# Os testes são montados em /e2e/specs (veja docker-compose.yml).
ENTRYPOINT ["/e2e/entrypoint.sh"]
CMD ["npx", "playwright", "test"]
