import assert from "node:assert/strict";
import test from "node:test";

import { getCountryLabel, isIsoCountryCode, ISO_3166_ALPHA2_CODES } from "../src/lib/countries";

test("contains unique ISO 3166-1 alpha-2 country and territory codes", () => {
  assert.equal(ISO_3166_ALPHA2_CODES.length, 249);
  assert.equal(new Set(ISO_3166_ALPHA2_CODES).size, 249);
  assert.equal(isIsoCountryCode("NG"), true);
  assert.equal(isIsoCountryCode("US"), true);
});

test("rejects names, unknown codes, and lowercase country values", () => {
  assert.equal(isIsoCountryCode("Nigeria"), false);
  assert.equal(isIsoCountryCode("ZZ"), false);
  assert.equal(isIsoCountryCode("ng"), false);
});

test("resolves country labels from standard region codes", () => {
  assert.equal(getCountryLabel("NG"), "Nigeria");
});
