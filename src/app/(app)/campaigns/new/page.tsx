import { eq } from "drizzle-orm";

import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { platformConfigs } from "@/lib/db/schema";
import { CampaignForm } from "./campaign-form";

export const dynamic = "force-dynamic";

export default async function NewCampaignPage() {
  await requireUser();
  const db = getDb();
  const platforms = await db
    .select({
      platformKey: platformConfigs.platformKey,
      displayName: platformConfigs.displayName,
    })
    .from(platformConfigs)
    .where(eq(platformConfigs.isActive, true));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
          New campaign
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
          Create a campaign
        </h1>
        <p className="mt-1 text-sm text-navy-700/70">
          Submit your ad spend and targeting. Fees are computed server-side.
        </p>
      </div>
      <CampaignForm platforms={platforms} />
    </div>
  );
}