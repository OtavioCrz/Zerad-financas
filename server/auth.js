import crypto from "node:crypto";
import { query } from "./db.js";

const SESSION_TTL_DAYS = Number(process.env.SESSION_TTL_DAYS || 30);

function addDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function generateId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return crypto.randomBytes(16).toString("hex");
}

export function generateSessionToken() {
  return crypto.randomBytes(48).toString("hex");
}

export function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSessionForUser(userId, metadata = {}) {
  const sessionId = generateId();
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = addDays(new Date(), SESSION_TTL_DAYS).toISOString();

  await query(
    `
      insert into sessions (
        id,
        user_id,
        token_hash,
        user_agent,
        ip_address,
        expires_at
      )
      values ($1, $2, $3, $4, $5, $6)
    `,
    [
      sessionId,
      userId,
      tokenHash,
      metadata.userAgent || null,
      metadata.ipAddress || null,
      expiresAt
    ]
  );

  return token;
}

export async function revokeSessionByToken(token) {
  const tokenHash = hashSessionToken(token);
  await query(
    `
      update sessions
      set revoked_at = now()
      where token_hash = $1
    `,
    [tokenHash]
  );
}

export async function resolveUserByToken(token) {
  const tokenHash = hashSessionToken(token);
  const { rows } = await query(
    `
      select
        s.id as session_id,
        u.id as user_id,
        u.name,
        u.email
      from sessions s
      join users u on u.id = s.user_id
      where s.token_hash = $1
        and s.revoked_at is null
        and s.expires_at > now()
      limit 1
    `,
    [tokenHash]
  );

  return rows[0] || null;
}
