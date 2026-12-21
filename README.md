# Tutscine

O diário de filmes e séries do casal. App web instalável (PWA), sem etapa de build.

- `index.html`, `styles.css`, `js/`: o app
- `js/config.js`: chaves públicas do Supabase e do TMDB. Sem elas, o app abre em **modo prévia** com dados de exemplo.
- `supabase/schema.sql`: estrutura do banco e regras de acesso. Cole no SQL Editor do Supabase e rode.
- `sw.js` e `manifest.webmanifest`: instalação na tela inicial e funcionamento offline.

Dados de filmes e séries: [TMDB](https://www.themoviedb.org). Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.
