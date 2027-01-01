import { HostedAdForm } from "./hosted-ad-form";

export const dynamic = "force-dynamic";

export default function NewHostedAdPage() {
  return <div className="mx-auto max-w-3xl space-y-5">
    <div><p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Chiptrakk Ads marketplace</p><h1 className="mt-1 text-3xl font-semibold text-navy-950">Publish an ad</h1><p className="mt-2 text-sm text-navy-700/70">Choose your categories and duration. Your ad is published only after payment verification and policy screening.</p></div>
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><strong>Advertising policy:</strong> Illegal products or services, adult/sexual content, illicit drugs, gambling, scams, deceptive claims and unlawful activity are prohibited. Ads may be held for review.</div>
    <HostedAdForm />
  </div>;
}
