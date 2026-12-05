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
| Testes do reconhecimento de voz | `docker compose --profile test run --rm --build speech-test` |
| Testes do front (Vitest) | `docker compose --profile dev run --rm web-npm npm test` |
| Checagem de tipos | `docker compose --profile dev run --rm web-npm npm run typecheck` |
| Testes E2E (celular/tablet) | `docker compose --profile e2e run --rm --build e2e` |
| Testes E2E de voz (microfone falso) | `docker compose --profile e2e run --rm e2e npx playwright test voz --project=voz-celular` |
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

## Atividades de voz (falar o nome da letra no microfone)

O reconhecimento é **real e local** (Vosk pt-BR no container `speech`, sem nuvem). O áudio é
analisado em memória e descartado: não é gravado nem enviado para a internet.

- **Desligado por padrão.** Um responsável liga em *Responsáveis → Atividades de voz* (o navegador
  pede a permissão do microfone nesse momento). Em *Responsáveis → Testar o microfone* dá para
  conferir o reconhecimento letra por letra.
- Só funciona onde o serviço de voz roda (o PC de casa). No site público não existe: as atividades de
  falar simplesmente não aparecem e o resto do app funciona igual.
- **Letras reconhecidas (17):** A B C D E H I J K L M Q S T U V Y. **Não são pedidas:** F, G, N, W
  (o modelo não tem essas palavras no vocabulário) e O, P, R, X, Z (medidas como não confiáveis:
  confundidas com "á", "tê", "vê", não reconhecidas ou instáveis). Esse limite é do modelo pequeno;
  o plano é somar um segundo motor (faster-whisper) no marco M4.
- Falar **nunca vale estrela, nunca volta como reforço e sempre pode ser pulado**. "Não entendi"
  (silêncio, ruído, volume baixo) é tratado como falha técnica, nunca como erro da criança.
- A avaliação (`speech-test`) usa a voz sintética das próprias letras, que é uma medida **otimista**:
  voz infantil, ruído de sala e sotaque podem render menos.

## Estrutura

```
apps/web         PWA React (Vite + TypeScript + Tailwind)
services/api     FastAPI: progresso, recompensas, painel dos pais
services/speech  reconhecimento de voz local (Vosk pt-BR + gramática restrita)
tools            geração/validação de conteúdo e áudio
content          conteúdo pedagógico em YAML (fonte única)
tests/e2e        Playwright (Chromium) em 3 tamanhos de tela + microfone falso
Caddyfile        HTTPS local
```

## Estado atual

**M0 — Fundação: concluído.** Stack sobe, HTTPS local por IP, PWA instalável e offline,
página de diagnóstico, testes em container.

**M1 — Conteúdo: concluído.** 26 letras, 5 vogais, 12 encontros vocálicos, 317 sílabas
(16 famílias + QU/GU + dígrafos + encontros consonantais + derivadas), 258 palavras em 12
categorias com imagem (Fluent Emoji 3D, MIT), 43 instruções e 26 falas da mascote Lia,
1.288 áudios (edge-tts, sem silêncio, volume normalizado).

**M2 — Jogos: concluído.** Coruja **Lia** (SVG animado), mapa com 12 mundos, **Mundos 1–4 jogáveis**
(Reino das Letras, Jardim das Vogais, Fábrica das Sílabas, Juntando Sílabas), 10 tipos de atividade
(apresentar, escolher, memória, caça às letras/sílabas, bolhas, montar a palavra, completar, contar
sílabas, **lição de encontro vocálico** e **falar no microfone**), estrelas e Scrish, desbloqueio por
domínio (2+ estrelas), reforço do que a criança errou, nome da criança, área dos responsáveis com
portão de adulto, tudo salvo no aparelho (IndexedDB) e funcionando offline. O app só se atualiza no
mapa, nunca no meio de uma atividade.

**Melhorias pós-M2:** layout sem cortes em celular (320–412 px), bolhas que nunca passam da borda,
palavra escrita ao lado da figura em "com qual letra começa", letra-alvo em cor de destaque,
"minúscula/maiúscula" nos dois sentidos, pausa antes de a professora repetir o som, lição que
ensina o encontro vocálico antes da prática, mais variedade (3 receitas por mundo, "leia e escolha"
sem áudio, mesma sílaba, rima, letra final, memória palavra↔figura) e microfone.

Mundos 5–12 aparecem como "em breve". Escrita com o dedo (M4), recompensas completas (M5) e
histórias (M6) ainda não existem.
