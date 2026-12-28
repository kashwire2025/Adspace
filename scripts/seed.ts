import { eq } from "drizzle-orm";

import { hashPassword } from "../src/lib/auth/password";
import { getDb } from "../src/lib/db/client";
import { platformConfigs, users } from "../src/lib/db/schema";

const platforms = [
  { key: "google_ads", name: "Google Ads" },
  { key: "meta_ads", name: "Meta Ads" },
  { key: "tiktok_ads", name: "TikTok Ads" },
] as const;

async function main() {
  const email = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
  const name = process.env.SEED_OWNER_NAME?.trim() || "Adspace Owner";
  const password = process.env.SEED_OWNER_PASSWORD ?? "";

  if (!email) {
    throw new Error("SEED_OWNER_EMAIL is required.");
  }

  if (password.length < 12) {
    throw new Error(
      "SEED_OWNER_PASSWORD must be at least 12 characters. Set a strong bootstrap password in .env.local.",
    );
  }

  const db = getDb();
  const passwordHash = hashPassword(password);

  const [owner] = await db
    .insert(users)
    .values({
      email,
      name,
      role: "owner",
      status: "active",
      tokenVersion: 1,
      emailVerifiedAt: new Date(),
      passwordHash,
    })
    .onConflictDoUpdate({
      target: users.email,
      set: {
        name,
        role: "owner",
        status: "active",
        passwordHash,
        tokenVersion: 1,
        emailVerifiedAt: new Date(),
        deletedAt: null,
      },
    })
    .returning({ id: users.id, email: users.email });

  if (!owner) {
    throw new Error("Owner upsert did not return a row.");
  }

  for (const platform of platforms) {
    await db
      .insert(platformConfigs)
      .values({
        platformKey: platform.key,
        displayName: platform.name,
        isActive: true,
        updatedBy: owner.id,
      })
      .onConflictDoUpdate({
        target: platformConfigs.platformKey,
        set: {
          displayName: platform.name,
          isActive: true,
          updatedBy: owner.id,
        },
      });
  }

  console.log(`Seed complete: owner ${owner.email} (${owner.id})`);
  console.log(`Active platforms: ${platforms.map((platform) => platform.key).join(", ")}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(
    "Seed failed:",
    message.replace(/(scrypt\$[^\s]+)/g, "scrypt$<redacted>"),
  );
  process.exitCode = 1;
});
