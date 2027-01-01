import { z } from "zod";
import { sendTransactionalEmail } from "@/lib/email/brevo";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { isContactSubmissionAllowed } from "@/lib/security/login-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  category: z.string().trim().min(1).max(80),
  subject: z.string().trim().min(3).max(120).regex(/^[^\\r\\n]+$/, "Subject must be a single line"),
  message: z.string().trim().min(10).max(5_000),
  turnstileToken: z.string().min(10).max(2_048),
});

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);
  let raw: unknown;
  try { raw = await request.json(); } catch { return errorResponse("Invalid JSON body", 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return errorResponse("Please complete all contact form fields correctly.", 422);
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await isContactSubmissionAllowed(parsed.data.email, ip))) return errorResponse("Too many messages. Please try again later.", 429);
  if (!(await verifyTurnstileToken(parsed.data.turnstileToken, "contact", ip, new URL(request.url).hostname))) return errorResponse("Security verification failed. Please try again.", 403);

  const recipient = process.env.SUPPORT_EMAIL_ADDRESS?.trim() || process.env.EMAIL_FROM_ADDRESS?.trim();
  if (!recipient || !process.env.BREVO_API_KEY?.trim()) return errorResponse("Customer support messaging is temporarily unavailable. Please try again later.", 503);

  const safe = {
    name: escapeHtml(parsed.data.name), email: escapeHtml(parsed.data.email),
    category: escapeHtml(parsed.data.category), subject: escapeHtml(parsed.data.subject),
    message: escapeHtml(parsed.data.message).replace(/\n/g, "<br>"),
  };
  const result = await sendTransactionalEmail({
    to: { email: recipient, name: "Adspace Customer Support" },
    replyTo: { email: parsed.data.email, name: parsed.data.name },
    subject: `Adspace support: ${parsed.data.subject}`,
    htmlContent: `<h2>Customer support enquiry</h2><p><b>Name:</b> ${safe.name}</p><p><b>Email:</b> ${safe.email}</p><p><b>Category:</b> ${safe.category}</p><p><b>Message:</b><br>${safe.message}</p>`,
    textContent: `Customer support enquiry\nName: ${parsed.data.name}\nEmail: ${parsed.data.email}\nCategory: ${parsed.data.category}\n\n${parsed.data.message}`,
  });
  if (!result.ok) return errorResponse("We could not send your message right now. Please try again later.", 503);
  return jsonResponse({ message: "Your message has been sent to Adspace customer support." }, 200);
}
