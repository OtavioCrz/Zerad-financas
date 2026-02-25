# Zerad

Site e app React do Zerad com autenticação e lançamentos financeiros persistidos em PostgreSQL.

## Stack

- Frontend: React + Vite
- API: Node.js + Express
- Banco: PostgreSQL

## Estrutura de dados (SQL)

O schema está em `server/schema.sql` e cria:

- `users`
- `subscriptions`
- `entries`
- `sessions`

## Configuração local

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

## Scripts

- `npm run dev`: sobe cliente e API em paralelo
- `npm run dev:client`: sobe apenas frontend
- `npm run dev:server`: sobe apenas API
- `npm run server`: inicia API sem watch
- `npm run db:init`: aplica schema SQL
- `npm run build`: build do frontend

