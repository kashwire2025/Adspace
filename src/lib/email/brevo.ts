export async function sendTransactionalEmail(input: {
  to: { email: string; name?: string };
  replyTo?: { email: string; name?: string };
  subject: string;
  htmlContent: string;
  textContent: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.BREVO_API_KEY;
  const fromEmail = process.env.EMAIL_FROM_ADDRESS;
  const fromName = process.env.EMAIL_FROM_NAME ?? "Chiptrakk Ads";
  if (!apiKey || !fromEmail) {
    console.error("Brevo email not configured");
    return { ok: false, error: "not_configured" };
  }
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [input.to],
        ...(input.replyTo ? { replyTo: input.replyTo } : {}),
        subject: input.subject,
        htmlContent: input.htmlContent,
        textContent: input.textContent,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("Brevo send failed", res.status, text.slice(0, 200));
      return { ok: false, error: `http_${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error("Brevo send error", err instanceof Error ? err.message : err);
    return { ok: false, error: "network" };
  }
}
