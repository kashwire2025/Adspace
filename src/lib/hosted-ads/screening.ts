import "server-only";

const PROHIBITED_PATTERNS = [
  /\b(?:cocaine|heroin|methamphetamine|fentanyl|mdma|psychedelic mushrooms)\b/i,
  /\b(?:escort|sex work|porn(?:ography)?|adult services|explicit content|sexual services)\b/i,
  /\b(?:sportsbook|sports betting|casino|wagering|betting tips|gambling)\b/i,
  /\b(?:counterfeit|fake passport|stolen goods|unlicensed weapon|weapon sales)\b/i,
  /\b(?:guaranteed returns|risk[- ]free profit|double your money|ponzi|pyramid scheme)\b/i,
];

const REVIEW_PATTERNS = [
  /\b(?:miracle cure|cure[s]? cancer|lose \d+\s*(?:kg|pounds?)\s*in|100% guaranteed|instant approval|no verification)\b/i,
  /\b(?:crypto signal|forex signal|investment opportunity|loan approval)\b/i,
];

export type HostedAdScreening = { decision: "pass" | "block" | "review"; reason: string };

export function screenHostedAd(input: { title: string; description: string; destinationUrl: string }): HostedAdScreening {
  const text = `${input.title}\n${input.description}`;
  if (PROHIBITED_PATTERNS.some((pattern) => pattern.test(text))) {
    return { decision: "block", reason: "The submitted copy appears to promote a prohibited product, service, or activity." };
  }
  if (REVIEW_PATTERNS.some((pattern) => pattern.test(text))) {
    return { decision: "review", reason: "The submitted claims require a manual policy review." };
  }
  const host = new URL(input.destinationUrl).hostname.toLowerCase();
  if (/(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|shorturl\.at)$/.test(host)) {
    return { decision: "review", reason: "Shortened destination links require manual review." };
  }
  return { decision: "pass", reason: "No prohibited text patterns were detected." };
}
