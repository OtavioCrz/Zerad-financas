import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL não definido. Configure no ambiente para conectar ao PostgreSQL."
  );
}

const ssl =
  process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined;

export const pool = new Pool({
  connectionString,
  ssl
});

export function query(text, params = []) {
  return pool.query(text, params);
}
