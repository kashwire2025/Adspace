import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";

import { getDatabaseUrl } from "./env";
import * as schema from "./schema";

function createDb(client: Pool) {
  return drizzle(client, { schema });
}

type WebhookDb = ReturnType<typeof createDb>;

/**
 * Runs a database operation with a request-scoped Neon pool.
 *
 * Cloudflare Workers can reuse an isolate across requests, but a Neon Pool
 * owns request-context-sensitive WebSocket I/O. Never cache that pool or its
 * Drizzle client at module scope. Close the pool before the request finishes.
 */
export async function withWebhookDb<T>(operation: (db: WebhookDb) => Promise<T>): Promise<T> {
  const pool = new Pool({
    connectionString: getDatabaseUrl(),
    max: 1,
    idleTimeoutMillis: 0,
    connectionTimeoutMillis: 10_000,
  });

  pool.on("error", (error: Error) => {
    console.error("Neon request-scoped transaction pool error", error);
  });

  try {
    return await operation(createDb(pool));
  } finally {
    await pool.end();
  }
}
