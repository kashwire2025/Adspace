"use client";

import { useState } from "react";
import { Turnstile } from "@/components/turnstile";

export function ContactForm() {
  const [token, setToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!token) { setError("Complete the security verification before sending."); return; }
    setPending(true); setError(""); setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/contact", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: form.get("name"), email: form.get("email"), category: form.get("category"), subject: form.get("subject"), message: form.get("message"), turnstileToken: token }),
      });
      const result = await response.json().catch(() => ({})) as { message?: string; error?: string };
      if (!response.ok) setError(result.error ?? "Your message could not be sent. Please try again.");
      else { setMessage(result.message ?? "Your message has been sent."); formElement.reset(); setToken(null); }
    } catch { setError("Network error. Please try again."); }
    finally { setPending(false); setCaptchaResetKey((key) => key + 1); }
  }

  return <form onSubmit={submit} className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-medium text-navy-950">Full name<input name="name" required maxLength={80} autoComplete="name" className="mt-1.5 w-full rounded-lg border border-navy-200 px-3 py-2.5 font-normal" /></label>
      <label className="block text-sm font-medium text-navy-950">Email address<input name="email" type="email" required maxLength={254} autoComplete="email" className="mt-1.5 w-full rounded-lg border border-navy-200 px-3 py-2.5 font-normal" /></label>
    </div>
    <label className="block text-sm font-medium text-navy-950">Enquiry type<select name="category" className="mt-1.5 w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 font-normal"><option>General question</option><option>Account and sign-in</option><option>Campaign or order</option><option>Payment or refund</option><option>Report a problem</option></select></label>
    <label className="block text-sm font-medium text-navy-950">Subject<input name="subject" required minLength={3} maxLength={120} className="mt-1.5 w-full rounded-lg border border-navy-200 px-3 py-2.5 font-normal" /></label>
    <label className="block text-sm font-medium text-navy-950">Message<textarea name="message" required minLength={10} maxLength={5000} rows={6} className="mt-1.5 w-full rounded-lg border border-navy-200 px-3 py-2.5 font-normal" /></label>
    <div><p className="mb-2 text-sm font-medium text-navy-950">Security verification</p><Turnstile action="contact" onVerify={setToken} resetKey={captchaResetKey} /></div>
    {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
    {message ? <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
    <button type="submit" disabled={pending || !token} className="rounded-lg bg-navy-950 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{pending ? "Sending..." : "Send message"}</button>
  </form>;
}
