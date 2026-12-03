# Meu Mundo das Letras

> Aprender a ler é uma aventura mágica!

App de alfabetização infantil (pt-BR) em PWA React + Python, **100% em Docker** — não é
preciso instalar Node, Python nem nada além do Docker Desktop.

Planejamento completo: veja o plano de arquitetura e os marcos M0–M7 (pasta `.claude/plans` do usuário).

## Começar

```powershell
copy .env.example .env          # ajuste HOST_IP (ipconfig -> IPv4)
docker compose up -d --build
```

Abra `https://localhost` no PC. Para o tablet, siga `docs/tablet-setup.md`.

## Comandos (tudo em container)

| O que | Comando |
|---|---|
| Subir o app | `docker compose up -d --build` |
| Testes da API (pytest) | `docker compose --profile test run --rm api-test` |
| Testes do front (Vitest) | `docker compose --profile dev run --rm web-npm npm test` |
| Checagem de tipos | `docker compose --profile dev run --rm web-npm npm run typecheck` |
| Testes E2E (celular/tablet) | `docker compose --profile e2e run --rm --build e2e` |
| Instalar pacote npm | `docker compose --profile dev run --rm web-npm npm install <pacote>` |
| Ferramentas de conteúdo | `docker compose --profile tools run --rm tools <comando>` |
| Gerar/atualizar todo o conteúdo (imagens + áudios + validação + bundle) | `docker compose --profile tools run --rm tools build` |
| Testes do conteúdo (Python) | `docker compose --profile tools run --rm --entrypoint python tools -m pytest -q` |
| Reconstruir o app com o novo conteúdo | `docker compose up -d --build web` |

### Adicionar conteúdo

Edite os YAML em `content/` (ex.: uma palavra em `content/words/animais.yaml`:
`LEBRE: {s: LE-BRE, i: Rabbit}`), rode `tools build` e reconstrua o `web`. O validador confere
a divisão silábica, o nome da imagem e gera os áudios; nada precisa ser reescrito no app.

### Revisar a pronúncia
Abra `https://<IP-do-PC>/conteudo` no tablet. Itens com ⚠️ têm pronúncia aproximada. Para
substituir um áudio por gravação humana, salve `assets/audio/human/<id>.mp3` (o id aparece em
"Tocando: ...") e rode `tools bundle`; a gravação passa a valer no lugar do TTS.

## Estrutura

```
apps/web         PWA React (Vite + TypeScript + Tailwind)
services/api     FastAPI: progresso, recompensas, painel dos pais
services/speech  reconhecimento de voz local (motores reais no marco M4)
tools            geração/validação de conteúdo e áudio
content          conteúdo pedagógico em YAML (fonte única)
tests/e2e        Playwright (Chromium) em 3 tamanhos de tela
Caddyfile        HTTPS local
```

## Estado atual

**M0 — Fundação: concluído.** Stack sobe, HTTPS local por IP, PWA instalável e offline,
página de diagnóstico, testes em container.

**M1 — Conteúdo: concluído.** 26 letras, 5 vogais, 12 encontros vocálicos, 317 sílabas
(16 famílias + QU/GU + dígrafos + encontros consonantais + derivadas), 258 palavras em 12
categorias com imagem (Fluent Emoji 3D, MIT), 39 instruções e 26 falas da mascote Lia,
1.284 áudios (edge-tts, sem silêncio, volume normalizado).

**M2 — Jogos: concluído.** Coruja **Lia** (SVG animado), mapa com 12 mundos, **Mundos 1–4 jogáveis**
(Reino das Letras, Jardim das Vogais, Fábrica das Sílabas, Juntando Sílabas), 8 tipos de atividade
(apresentar, escolher, memória, caça às letras, bolhas, montar a palavra, completar, contar sílabas),
estrelas e Scrish, desbloqueio por domínio (2+ estrelas), reforço do que a criança errou, nome da
criança, área dos responsáveis com portão de adulto, tudo salvo no aparelho (IndexedDB) e funcionando offline.
O app só se atualiza no mapa, nunca no meio de uma atividade.

Mundos 5–12 aparecem como "em breve". Voz (M4), escrita com o dedo (M4), recompensas completas (M5) e
histórias (M6) ainda não existem.
