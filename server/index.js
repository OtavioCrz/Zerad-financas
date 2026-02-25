import "dotenv/config";
import bcrypt from "bcryptjs";
import cors from "cors";
import express from "express";
import { createSessionForUser, generateId, resolveUserByToken, revokeSessionByToken } from "./auth.js";
import { pool, query } from "./db.js";

const app = express();
const port = Number(process.env.PORT || 4000);
const frontendOriginRaw =
  process.env.FRONTEND_ORIGIN || "http://localhost:5173,https://otaviocrz.github.io";
const allowedOrigins = frontendOriginRaw
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const DRE_CATEGORIES = new Set([
  "receita_bruta",
  "impostos",
  "custo_variavel",
  "despesas_administrativas",
  "aluguel",
  "mao_de_obra",
  "outras_despesas"
]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Origin nao permitida pela politica de CORS."));
    }
  })
);
app.use(express.json({ limit: "1mb" }));

function getClientIp(req) {
  const forwardedFor = req.headers["x-forwarded-for"];
  if (typeof forwardedFor === "string") {
    return forwardedFor.split(",")[0].trim();
  }
  return req.socket.remoteAddress || null;
}

function getBearerToken(req) {
  const authorization = req.headers.authorization || "";
  if (!authorization.startsWith("Bearer ")) return "";
  return authorization.slice("Bearer ".length).trim();
}

function parseAmount(value) {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return Number.NaN;
  return Number(value.replace(",", "."));
}

function mapUser(row) {
  return {
    id: row.user_id || row.id,
    name: row.name,
    email: row.email
  };
}

function mapEntry(row) {
  return {
    id: row.id,
    description: row.description,
    amount: Number(row.amount),
    category: row.category,
    createdAt: new Date(row.created_at).toISOString()
  };
}

async function requireAuth(req, res, next) {
  try {
    const token = getBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: "Sessão inválida ou expirada." });
    }

    const auth = await resolveUserByToken(token);
    if (!auth) {
      return res.status(401).json({ error: "Sessão inválida ou expirada." });
    }

    req.accessToken = token;
    req.auth = {
      sessionId: auth.session_id,
      user: mapUser(auth)
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/register", async (req, res, next) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!name || !email || !password) {
    return res.status(400).json({ error: "Preencha todos os campos obrigatórios." });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: "A senha precisa ter no mínimo 6 caracteres." });
  }

  const client = await pool.connect();

  try {
    await client.query("begin");

    const existing = await client.query("select id from users where email = $1 limit 1", [email]);
    if (existing.rowCount > 0) {
      await client.query("rollback");
      return res.status(409).json({ error: "Já existe uma conta com este e-mail." });
    }

    const userId = generateId();
    const subscriptionId = generateId();
    const passwordHash = await bcrypt.hash(password, 12);

    await client.query(
      `
        insert into users (id, name, email, password_hash)
        values ($1, $2, $3, $4)
      `,
      [userId, name, email, passwordHash]
    );

    await client.query(
      `
        insert into subscriptions (id, user_id, plan, status)
        values ($1, $2, 'starter', 'active')
      `,
      [subscriptionId, userId]
    );

    await client.query("commit");

    const token = await createSessionForUser(userId, {
      userAgent: req.headers["user-agent"] || null,
      ipAddress: getClientIp(req)
    });

    return res.status(201).json({
      session: {
        token,
        user: { id: userId, name, email }
      }
    });
  } catch (error) {
    await client.query("rollback");
    if (error.code === "23505") {
      return res.status(409).json({ error: "Já existe uma conta com este e-mail." });
    }
    return next(error);
  } finally {
    client.release();
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!email || !password) {
    return res.status(400).json({ error: "Informe e-mail e senha." });
  }

  try {
    const { rows } = await query(
      `
        select id, name, email, password_hash
        from users
        where email = $1
        limit 1
      `,
      [email]
    );

    if (!rows[0]) {
      return res.status(401).json({ error: "Credenciais inválidas." });
    }

    const user = rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ error: "Credenciais inválidas." });
    }

    const token = await createSessionForUser(user.id, {
      userAgent: req.headers["user-agent"] || null,
      ipAddress: getClientIp(req)
    });

    return res.json({
      session: {
        token,
        user: mapUser(user)
      }
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/auth/session", requireAuth, async (req, res) => {
  res.json({ user: req.auth.user });
});

app.post("/api/auth/logout", requireAuth, async (req, res, next) => {
  try {
    await revokeSessionByToken(req.accessToken);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get("/api/entries", requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `
        select id, description, amount, category, created_at
        from entries
        where user_id = $1
        order by created_at desc, id desc
      `,
      [req.auth.user.id]
    );

    res.json({ entries: rows.map(mapEntry) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/entries", requireAuth, async (req, res, next) => {
  const category = String(req.body?.category || "").trim();
  const description = String(req.body?.description || "").trim() || "Lançamento";
  const amount = parseAmount(req.body?.amount);

  if (!DRE_CATEGORIES.has(category)) {
    return res.status(400).json({ error: "Categoria inválida para DRE." });
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: "Informe um valor válido maior que zero." });
  }

  const createdAtValue = req.body?.createdAt ? new Date(req.body.createdAt) : new Date();
  const createdAt = Number.isNaN(createdAtValue.getTime())
    ? new Date().toISOString()
    : createdAtValue.toISOString();

  try {
    const entryId = generateId();
    const { rows } = await query(
      `
        insert into entries (id, user_id, description, amount, category, created_at)
        values ($1, $2, $3, $4, $5, $6)
        returning id, description, amount, category, created_at
      `,
      [entryId, req.auth.user.id, description, amount, category, createdAt]
    );

    res.status(201).json({ entry: mapEntry(rows[0]) });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/entries/:entryId", requireAuth, async (req, res, next) => {
  const entryId = String(req.params.entryId || "").trim();
  if (!entryId) return res.status(400).json({ error: "Lançamento inválido." });

  try {
    const { rowCount } = await query(
      `
        delete from entries
        where id = $1 and user_id = $2
      `,
      [entryId, req.auth.user.id]
    );

    if (rowCount === 0) {
      return res.status(404).json({ error: "Lançamento não encontrado." });
    }

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "Erro interno do servidor." });
});

const server = app.listen(port, () => {
  console.log(`API Zerad ativa em http://localhost:${port}`);
});

function shutdown(signal) {
  console.log(`${signal} recebido. Encerrando API...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
