import { z } from "zod";

import {
  MAX_AD_SPEND_CENTS,
  MIN_AD_SPEND_CENTS,
} from "../pricing";
import { assertSafeDestinationUrl } from "../security/destination";

const currencySchema = z
  .string()
  .trim()
  .min(3)
  .max(3)
  .regex(/^[A-Za-z]{3}$/)
  .transform((value) => value.toUpperCase());

const destinationUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2_048)
  .refine((value) => {
    try {
      assertSafeDestinationUrl(value);
      return true;
    } catch {
      return false;
    }
  }, "Must be a public HTTPS URL");

const creativeUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2_048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Must be a valid HTTP(S) URL");

export const createOrderSchema = z.object({
  platform_key: z.string().trim().min(1).max(64),
  destination_url: destinationUrlSchema,
  creative_url: creativeUrlSchema,
  targeting_json: z.record(z.string(), z.unknown()).superRefine((value, ctx) => {
    const min = value.age_min;
    const max = value.age_max;
    if (min !== undefined && (typeof min !== "number" || !Number.isInteger(min) || min < 13 || min > 65)) {
      ctx.addIssue({ code: "custom", path: ["age_min"], message: "Minimum age must be a whole number from 13 to 65." });
    }
    if (max !== undefined && (typeof max !== "number" || !Number.isInteger(max) || max < 13 || max > 65)) {
      ctx.addIssue({ code: "custom", path: ["age_max"], message: "Maximum age must be a whole number from 13 to 65." });
    }
    if (typeof min === "number" && typeof max === "number" && min > max) {
      ctx.addIssue({ code: "custom", path: ["age_max"], message: "Maximum age must be greater than or equal to minimum age." });
    }
    for (const key of ["geo", "interests"] as const) {
      const items = value[key];
      if (items !== undefined && (!Array.isArray(items) || items.length > 30 || items.some((item) => typeof item !== "string" || item.length > 100))) {
        ctx.addIssue({ code: "custom", path: [key], message: "Provide up to 30 text values, each no longer than 100 characters." });
      }
    }
    if (value.gender !== undefined && !["male", "female"].includes(String(value.gender))) {
      ctx.addIssue({ code: "custom", path: ["gender"], message: "Invalid gender targeting value." });
    }
  }),
  ad_spend_cents: z
    .number()
    .int()
    .min(MIN_AD_SPEND_CENTS, "Ad spend must be at least $50.00")
    .max(MAX_AD_SPEND_CENTS),
  currency: currencySchema.refine((value) => value === "USD", "Campaign advertising budgets are currently denominated in USD."),
  terms_accepted: z.literal(true),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const listOrdersQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().trim().min(1).optional(),
});

export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;

function firstPresent(...values: unknown[]): unknown {
  return values.find(
    (value) => value !== undefined && value !== null && value !== "",
  );
}

/** Accepts common snake_case/camelCase aliases without trusting any price fields. */
export function normalizePaymentWebhookPayload(input: unknown): unknown {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return input;
  }

  const record = input as Record<string, unknown>;

  return {
    ...record,
    order_id: firstPresent(record.order_id, record.orderId),
    amount_paid_cents: firstPresent(
      record.amount_paid_cents,
      record.amountPaidCents,
    ),
    raw_status: firstPresent(
      record.raw_status,
      record.rawStatus,
      record.status,
    ),
    gateway_ref: firstPresent(record.gateway_ref, record.gatewayRef),
  };
}

export const paymentWebhookSchema = z.object({
  gateway_ref: z.string().trim().min(1).max(255),
  order_id: z.string().uuid(),
  amount_paid_cents: z.coerce.number().int().nonnegative(),
  currency: currencySchema,
  raw_status: z.string().trim().min(1).max(64),
});

export type PaymentWebhookPayload = z.infer<typeof paymentWebhookSchema>;
