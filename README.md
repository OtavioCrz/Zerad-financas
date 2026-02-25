# Zerad

SaaS de gestao financeira com DRE, indicadores e dashboard.

## Stack

- Frontend: React + Vite
- API: Node.js + Express
- Banco: PostgreSQL

## Estrutura de dados (SQL)

O schema esta em `server/schema.sql` e cria:

- `users`
- `subscriptions`
- `entries`
- `sessions`

## Configuracao local

1. Copie `.env.example` para `.env` e ajuste `DATABASE_URL`.
2. Crie o banco PostgreSQL (exemplo: `zerad`).
3. Aplique o schema:

```bash
npm run db:init
```

4. Inicie frontend + API:

```bash
npm run dev
```

## Deploy no GitHub Pages

- O workflow de deploy esta em `.github/workflows/deploy-pages.yml`.
- Em `Settings > Pages`, selecione `Source: GitHub Actions`.
- O Pages publica somente o frontend estatico (build de `dist`).
- Para login funcionar no Pages, publique a API separadamente (Render/Railway/etc.).
- Crie em `Settings > Secrets and variables > Actions > Variables`:
  - `VITE_API_URL=https://SEU_BACKEND/api`
- Configure no backend a variavel `FRONTEND_ORIGIN` com:
  - `https://otaviocrz.github.io`

## Scripts

- `npm run dev`: sobe cliente e API em paralelo
- `npm run dev:client`: sobe apenas frontend
- `npm run dev:server`: sobe apenas API
- `npm run server`: inicia API sem watch
- `npm run db:init`: aplica schema SQL
- `npm run build`: build do frontend
