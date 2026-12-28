import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";

import { getDatabaseUrl } from "./env";
import * as schema from "./schema";

function createDb(client: Pool) {
  return drizzle(client, { schema });
}

let instance: ReturnType<typeof createDb> | null = null;
let pool: Pool | null = null;

/**
 * Neon's HTTP driver is stateless and cannot wrap writes in an interactive
 * transaction. The webhook flow uses a Pool-backed serverless driver instead so
 * payment insert + order status update are atomic.
 */
export function getWebhookDb() {
  if (!instance) {
    pool = new Pool({ connectionString: getDatabaseUrl() });
    pool.on("error", (error: Error) => {
      console.error("Neon transaction pool error", error);
    });
    instance = createDb(pool);
  }

  return instance;
}
