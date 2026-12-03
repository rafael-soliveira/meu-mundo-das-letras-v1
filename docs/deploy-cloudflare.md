# Publicar no Cloudflare Pages (grátis, repositório privado)

O repositório fica **privado** no GitHub; o Cloudflare Pages lê o código e publica o site com HTTPS
(microfone e instalação como app funcionam sem instalar certificado).

## Configuração (uma vez)

1. Crie uma conta grátis em https://dash.cloudflare.com
2. **Workers & Pages → Create → Pages → Connect to Git**.
3. Autorize o app do Cloudflare no GitHub e escolha **somente** o repositório `meu-mundo-das-letras`.
4. Configure o build:

   | Campo | Valor |
   |---|---|
   | Production branch | `main` |
   | Root directory | `apps/web` |
   | Build command | `npm ci && npm run build` |
   | Build output directory | `dist` |
   | Variável de ambiente | `NODE_VERSION` = `22` |

5. **Save and Deploy**. O endereço será `https://<nome>.pages.dev`.

Cada `git push` na branch `main` publica uma nova versão automaticamente. Quem já tem o app instalado
recebe a atualização ao voltar para o mapa (o app nunca se atualiza no meio de uma atividade).

## O que funciona (e o que não) no site publicado

- Funciona: todas as atividades, áudios, imagens, progresso salvo no aparelho e modo offline.
- Não existe servidor: a tela **Diagnóstico** mostra "servidor indisponível" (aviso, não erro). A API e o
  reconhecimento de voz (marcos M3/M4) precisarão de um servidor próprio.
- O progresso da criança fica **só no aparelho** (IndexedDB); nada é enviado ao Cloudflare.

## Atualizar o conteúdo

O site publica o que está versionado em `apps/web/public/generated`. Depois de mudar o conteúdo (YAML):

```powershell
docker compose --profile tools run --rm tools build   # regenera imagens, áudios e o bundle
git add -A; git commit -m "conteúdo: ..."; git push
```

## Aviso sobre os áudios

Os áudios foram gerados com o edge-tts (serviço não oficial da Microsoft). Antes de divulgar o link
publicamente, confirme se os termos permitem redistribuir esses áudios, ou substitua por gravações
humanas (`assets/audio/human/<id>.mp3`) e rode `tools bundle`.
