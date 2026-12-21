# Tutscine

O diário de filmes e séries do casal. App web instalável (PWA), sem etapa de build.

- `index.html`, `styles.css`, `js/`: o app
- `js/config.js`: chaves públicas do Supabase e do TMDB. Sem elas, o app abre em **modo prévia** com dados de exemplo.
- `supabase/schema.sql`: estrutura do banco e regras de acesso. Cole no SQL Editor do Supabase e rode.
- `sw.js` e `manifest.webmanifest`: instalação na tela inicial e funcionamento offline.

Dados de filmes e séries: [TMDB](https://www.themoviedb.org). Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.

## Notificações no celular (opcional)

1. Gere as chaves VAPID (o Claude gera para você) e coloque a pública em `js/config.js` (`VAPID_PUBLIC_KEY`).
2. No Supabase, crie a Edge Function `notify` com o código de `supabase/functions/notify/index.ts` e cadastre os segredos `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT`.
3. Em Database > Webhooks, crie um webhook: tabela `activity`, evento `INSERT`, destino a função `notify`.
