import assert from "node:assert/strict";
import test from "node:test";

import { isOwnerPortalLoginAllowed, OWNER_PORTAL_HOST } from "../src/lib/auth/owner-portal";

test("only owner-role users can use the dedicated owner portal", () => {
  assert.equal(isOwnerPortalLoginAllowed({ host: OWNER_PORTAL_HOST, ownerPortal: true, role: "owner" }), true);
  assert.equal(isOwnerPortalLoginAllowed({ host: OWNER_PORTAL_HOST, ownerPortal: true, role: "admin" }), false);
  assert.equal(isOwnerPortalLoginAllowed({ host: OWNER_PORTAL_HOST, ownerPortal: true, role: "user" }), false);
});

test("owner portal form cannot be submitted from the public website", () => {
  assert.equal(isOwnerPortalLoginAllowed({ host: "chiptrakk.com", ownerPortal: true, role: "owner" }), false);
  assert.equal(isOwnerPortalLoginAllowed({ host: "www.chiptrakk.com", ownerPortal: true, role: "owner" }), false);
});

test("normal public sign-in remains available on the public host", () => {
  assert.equal(isOwnerPortalLoginAllowed({ host: "chiptrakk.com", ownerPortal: false, role: "user" }), true);
  assert.equal(isOwnerPortalLoginAllowed({ host: "chiptrakk.com", ownerPortal: false, role: "owner" }), true);
  assert.equal(isOwnerPortalLoginAllowed({ host: OWNER_PORTAL_HOST, ownerPortal: false, role: "owner" }), false);
});
