# Publicar no Cloudflare (grátis)

O site é só arquivos estáticos (Workers Static Assets). A configuração fica no `wrangler.jsonc` da raiz:
o Cloudflare roda `npx wrangler deploy`, que **gera o app** (`npm ci && npm run build` em `apps/web`) e
publica `apps/web/dist`. As rotas do app (`/mapa`, `/mundo/1`...) abrem o `index.html` (modo SPA).

## Configuração (uma vez)

1. Conta grátis em https://dash.cloudflare.com
2. **Workers & Pages → Create → Import a repository** e escolha `meu-mundo-das-letras`.
   - Deixe **Root directory** vazio (a raiz) e **Deploy command** `npx wrangler deploy`.
   - **Build command**: pode ficar vazio, pois o `wrangler.jsonc` já define o build.
3. O nome do Worker no painel precisa ser **igual** ao campo `name` do `wrangler.jsonc`
   (`meu-mundo-das-letras`). Se o build reclamar de nome diferente, ajuste um dos dois.

O endereço será `https://<nome>.<sua-conta>.workers.dev`. Cada push na `main` publica uma nova versão.

> Atenção: o fluxo de importação do Cloudflare pode **copiar** o repositório para um novo
> (`meu-mundo-das-letras-v1`) e construir a partir da cópia. Atualizações feitas no original não
> chegam à cópia. Para evitar duas fontes, conecte o Worker diretamente ao repositório original.

## O que funciona (e o que não) no site publicado

- Funciona: atividades, áudios, imagens, progresso salvo no aparelho e modo offline.
- Não existe servidor: o **Diagnóstico** mostra "servidor indisponível" (aviso). API e reconhecimento de
  voz (marcos M3/M4) precisarão de um servidor próprio.
- O progresso da criança fica **só no aparelho** (IndexedDB); nada é enviado ao Cloudflare.

## Atualizar o conteúdo

O site publica o que está versionado em `apps/web/public/generated`. Depois de mudar o conteúdo (YAML):

```powershell
docker compose --profile tools run --rm tools build   # regenera imagens, áudios e o bundle
git add -A; git commit -m "conteúdo: ..."; git push
```

## Aviso sobre os áudios

Os áudios foram gerados com o edge-tts (serviço não oficial da Microsoft). Antes de divulgar o link,
confirme se os termos permitem redistribuí-los, ou substitua por gravações humanas
(`assets/audio/human/<id>.mp3`) e rode `tools bundle`.
