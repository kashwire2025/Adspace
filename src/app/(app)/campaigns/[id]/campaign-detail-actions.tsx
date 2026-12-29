"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { duplicateCampaignAction, requestCancellationAction } from "./actions";

export function CampaignActions({
  orderId,
  status,
}: {
  orderId: string;
  status: string;
}) {
  const router = useRouter();
  const [duplicating, setDuplicating] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onDuplicate() {
    if (duplicating) return;
    setDuplicating(true);
    setError(null);
    const res = await duplicateCampaignAction(orderId);
    setDuplicating(false);
    if (res.ok) {
      router.push(`/campaigns/${res.id}`);
    } else {
      setError(res.error);
    }
  }

  async function onCancel() {
    setCancelling(true);
    setError(null);
    const res = await requestCancellationAction(orderId);
    setCancelling(false);
    setShowCancel(false);
    if (res.ok) {
      router.refresh();
    } else {
      setError(res.error);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onDuplicate}
          disabled={duplicating}
          className="inline-flex items-center gap-2 rounded-xl bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {duplicating ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              Duplicating…
            </>
          ) : (
            "Duplicate campaign"
          )}
        </button>
        {status === "live" ? (
          <button
            type="button"
            onClick={() => setShowCancel(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50"
          >
            Request cancellation
          </button>
        ) : null}
      </div>
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {showCancel ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-navy-950">
              Request cancellation?
            </h2>
            <p className="mt-2 text-sm text-navy-700/80">
              This pauses the campaign for settlement. Advertising spend is paid directly to the ad platform, so any refund of that spend is handled by the platform. Adspace service fees and Paystack charges may be non-refundable.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCancel(false)}
                disabled={cancelling}
                className="rounded-xl border border-navy-200 bg-white px-4 py-2 text-sm font-medium text-navy-950 transition hover:bg-mist-50 disabled:opacity-60"
              >
                Keep running
              </button>
              <button
                type="button"
                onClick={onCancel}
                disabled={cancelling}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {cancelling ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Cancelling…
                  </>
                ) : (
                  "Confirm cancellation"
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}