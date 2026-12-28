import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";

import { getDatabaseUrl } from "./env";
import * as schema from "./schema";

function createDb(client: ReturnType<typeof neon>) {
  return drizzle(client, { schema });
}

let instance: ReturnType<typeof createDb> | null = null;

/** Lazily creates the Neon HTTP client so importing this module never connects. */
export function getDb() {
  if (!instance) {
    instance = createDb(neon(getDatabaseUrl()));
  }
  return instance;
}
