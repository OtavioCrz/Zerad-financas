import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const schemaPath = path.join(__dirname, "..", "schema.sql");

async function init() {
  const sql = await fs.readFile(schemaPath, "utf8");
  await pool.query(sql);
  await pool.end();
  console.log("Schema aplicado com sucesso.");
}

init().catch(async (error) => {
  console.error("Falha ao aplicar schema:", error.message);
  await pool.end();
  process.exit(1);
});
