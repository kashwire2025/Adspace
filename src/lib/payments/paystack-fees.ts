import type { PaystackCurrency, PaystackMethod } from "./paystack-types";

function positiveIntegerEnv(name: string, required = false): number {
  const raw = process.env[name]?.trim();
  if (!raw) {
    if (required) throw new Error(`Missing required payment fee configuration: ${name}`);
    return 0;
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid payment fee configuration: ${name}`);
  return value;
}

export function calculatePaystackCustomerFee(baseMinor: number, method: PaystackMethod, currency: PaystackCurrency): number {
  if (!Number.isSafeInteger(baseMinor) || baseMinor <= 0) throw new RangeError("Payment amount must be a positive integer.");
  const prefix = `PAYSTACK_FEE_${method.toUpperCase()}_${currency}`;
  // Paystack's NGN card rate depends on card origin. The issuer/origin is not
  // available when we create the checkout quote, so use the published
  // international-NGN rate (3.9% + NGN 100) as the conservative pass-through
  // estimate. The customer, not Chiptrakk, bears this processing charge.
  const defaults = currency === "USD"
    ? { bps: 390, fixed: 0, cap: 0 }
    : method === "card"
      ? { bps: 390, fixed: 10_000, cap: 0 }
      : method === "bank_transfer" || method === "ussd"
        ? { bps: 150, fixed: 10_000, cap: 200_000 }
        : null;
  if (!defaults) throw new Error("Unsupported Paystack payment method and currency.");
  const configuredBps = process.env[`${prefix}_BPS`]?.trim();
  const configuredFixed = process.env[`${prefix}_FIXED_MINOR`]?.trim();
  const configuredCap = process.env[`${prefix}_CAP_MINOR`]?.trim();
  const configuredBpsValue = configuredBps ? positiveIntegerEnv(`${prefix}_BPS`, true) : defaults.bps;
  const bps = currency === "NGN" && method === "card" ? Math.max(defaults.bps, configuredBpsValue) : configuredBpsValue;
  const configuredFixedValue = configuredFixed ? positiveIntegerEnv(`${prefix}_FIXED_MINOR`) : defaults.fixed;
  const fixed = currency === "NGN" && method === "card" ? Math.max(defaults.fixed, configuredFixedValue) : configuredFixedValue;
  // Do not apply a local-card cap to NGN card quotes: international cards
  // have a higher published fee and are not covered by the local NGN cap.
  const cap = currency === "NGN" && method === "card"
    ? 0
    : configuredCap ? positiveIntegerEnv(`${prefix}_CAP_MINOR`) : defaults.cap;
  if (bps > 5_000) throw new Error("Configured payment fee percentage is outside the supported range.");

  // The NGN 100 component is waived below NGN 2,500 for local NGN pricing.
  // The international-card default is not subject to that local-card waiver.
  const percentageOnly = bps === 0 ? 0 : Math.ceil((baseMinor * bps) / (10_000 - bps));
  const grossWithoutFixed = baseMinor + percentageOnly;
  const fixedApplies = currency !== "NGN" || method === "card" || Boolean(configuredFixed)
    ? true
    : grossWithoutFixed >= 250_000;
  const appliedFixed = fixedApplies ? fixed : 0;
  const numerator = baseMinor * bps + appliedFixed * 10_000;
  const fee = bps === 0 ? appliedFixed : Math.ceil(numerator / (10_000 - bps));
  return cap > 0 ? Math.min(fee, cap) : fee;
}
