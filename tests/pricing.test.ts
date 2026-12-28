import { describe, it, expect } from "vitest";
import { calculatePricing } from "../src/lib/pricing";

describe("pricing", () => {
  it("computes fees", () => {
    const p = calculatePricing(10000);
    expect(p.totalChargedCents).toBeGreaterThan(10000);
  });
});
