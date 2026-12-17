import "server-only";
import pg from "pg";

// One pool per server process (kept on globalThis so dev reloads don't leak).
const g = globalThis as unknown as { __doxaPool?: pg.Pool };

export function pool() {
  if (!g.__doxaPool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    g.__doxaPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  }
  return g.__doxaPool;
}

export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  const r = await pool().query(text, params);
  return r.rows as T[];
}

export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  return (await q<T>(text, params))[0] ?? null;
}

/** Run several queries in one transaction. */
export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    const out = await fn(c);
    await c.query("COMMIT");
    return out;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
