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
  const defaults = currency === "USD"
    ? { bps: 390, fixed: 0, cap: 0 }
    : method === "card" || method === "bank_transfer" || method === "ussd"
      ? { bps: 150, fixed: 10_000, cap: 200_000 }
      : null;
  if (!defaults) throw new Error("Unsupported Paystack payment method and currency.");
  const configuredBps = process.env[`${prefix}_BPS`]?.trim();
  const configuredFixed = process.env[`${prefix}_FIXED_MINOR`]?.trim();
  const configuredCap = process.env[`${prefix}_CAP_MINOR`]?.trim();
  const bps = configuredBps ? positiveIntegerEnv(`${prefix}_BPS`, true) : defaults.bps;
  const fixed = configuredFixed ? positiveIntegerEnv(`${prefix}_FIXED_MINOR`) : defaults.fixed;
  const cap = configuredCap ? positiveIntegerEnv(`${prefix}_CAP_MINOR`) : defaults.cap;
  if (bps > 5_000) throw new Error("Configured payment fee percentage is outside the supported range.");

  // Paystack waives the NGN 100 component when the actual customer payment
  // (including the passed-through fee) is below NGN 2,500. Check the grossed-up
  // amount, not merely the underlying order amount, to avoid a threshold edge.
  const percentageOnly = bps === 0 ? 0 : Math.ceil((baseMinor * bps) / (10_000 - bps));
  const grossWithoutFixed = baseMinor + percentageOnly;
  const fixedApplies = currency !== "NGN" || configuredFixed !== undefined
    ? true
    : grossWithoutFixed >= 250_000;
  const appliedFixed = fixedApplies ? fixed : 0;
  const numerator = baseMinor * bps + appliedFixed * 10_000;
  const fee = bps === 0 ? appliedFixed : Math.ceil(numerator / (10_000 - bps));
  return cap > 0 ? Math.min(fee, cap) : fee;
}
