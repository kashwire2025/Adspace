import type { UserRole } from "@/lib/db/schema";

export const OWNER_PORTAL_HOST = "ctglobal.chiptrakk.com";

export function isOwnerPortalLoginAllowed(input: {
  host: string;
  ownerPortal: boolean;
  role: UserRole;
}): boolean {
  const host = input.host.split(":")[0].toLowerCase();
  if (host === OWNER_PORTAL_HOST) {
    return input.ownerPortal && input.role === "owner";
  }
  return !input.ownerPortal;
}
