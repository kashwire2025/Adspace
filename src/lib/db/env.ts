let cached: string | null = null;

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}. Copy .env.example to .env.local and fill it in.`);
  }
  return value;
}

/** Lazily reads DATABASE_URL so importing this module never connects. */
export function getDatabaseUrl(): string {
  cached ??= required("DATABASE_URL");
  return cached;
}
