import "server-only";

const PROHIBITED_PATTERNS = [
  /\b(?:cocaine|heroin|methamphetamine|fentanyl|mdma|psychedelic mushrooms)\b/i,
  /\b(?:escort|sex work|porn(?:ography)?|adult services|explicit content|sexual services)\b/i,
  /\b(?:sportsbook|sports betting|casino|wagering|betting tips|gambling)\b/i,
  /\b(?:counterfeit|fake passport|stolen goods|unlicensed weapon|weapon sales)\b/i,
  /\b(?:guaranteed returns|risk[- ]free profit|double your money|ponzi|pyramid scheme)\b/i,
];

export type HostedAdScreening = { decision: "pass" | "block" | "review"; reason: string };

/** OpenAI's multimodal moderation checks both copy and the submitted creative. */
export async function screenHostedAd(input: { title: string; description: string; destinationUrl: string; creativeUrl: string }): Promise<HostedAdScreening> {
  const text = `${input.title}\n${input.description}`;
  if (PROHIBITED_PATTERNS.some((pattern) => pattern.test(text))) {
    return { decision: "block", reason: "The submitted copy appears to promote a prohibited product, service, or activity." };
  }
  const key = process.env.OPENAI_MODERATION_API_KEY?.trim();
  if (!key) return { decision: "review", reason: "Automated text and image moderation is not configured; manual review is required before publication." };
  try {
    const response = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: "omni-moderation-latest",
        input: [{ type: "text", text }, { type: "image_url", image_url: { url: input.creativeUrl } }],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) return { decision: "review", reason: "Automated moderation is temporarily unavailable; manual review is required." };
    const payload = await response.json() as { results?: Array<{ flagged?: boolean; categories?: Record<string, boolean> }> };
    const results = payload.results;
    // The API returns one result per input item. Require both the text and image
    // result; a partial response must never be treated as a successful screen.
    if (!Array.isArray(results) || results.length !== 2 || results.some((result) => !result || typeof result.flagged !== "boolean")) {
      return { decision: "review", reason: "Moderation returned an incomplete result; manual review is required." };
    }
    if (results.some((result) => result.flagged === true)) {
      return { decision: "block", reason: "Automated content moderation flagged this creative or its copy." };
    }
    return { decision: "pass", reason: "Automated text and image moderation passed." };
  } catch {
    return { decision: "review", reason: "Automated moderation could not be completed; manual review is required." };
  }
}
