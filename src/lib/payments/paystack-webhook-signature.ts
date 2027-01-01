import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  secret: string,
  nowMs = Date.now(),
): boolean {
  const header = signatureHeader.trim();
  if (header.startsWith("t=")) {
    const fields = header.split(",");
    const timestampField = fields.find((field) => field.startsWith("t="));
    const timestampText = timestampField?.slice(2);
    if (!timestampText || !/^\\d{1,12}$/.test(timestampText)) return false;
    const timestamp = Number(timestampText);
    if (!Number.isSafeInteger(timestamp) || Math.abs(Math.floor(nowMs / 1000) - timestamp) > 300) return false;
    const candidates = fields.filter((field) => field.startsWith("v1=")).map((field) => field.slice(3).split(":").at(-1) ?? "");
    if (!candidates.length) return false;
    const expected = createHmac("sha512", secret).update(`${timestampText}.${rawBody}`).digest();
    return candidates.some((candidate) => {
      if (!/^[0-9a-f]{128}$/i.test(candidate)) return false;
      const provided = Buffer.from(candidate, "hex");
      return provided.length === expected.length && timingSafeEqual(expected, provided);
    });
  }
  const candidate = header.replace(/^(sha512|v1)=/i, "");
  if (!/^[0-9a-f]{128}$/i.test(candidate)) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest();
  const provided = Buffer.from(candidate, "hex");
  return provided.length === expected.length && timingSafeEqual(expected, provided);
}
