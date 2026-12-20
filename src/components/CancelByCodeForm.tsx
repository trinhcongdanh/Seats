"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { postJson } from "@/lib/api-client";
import { removeCodeValue } from "@/lib/savedCodes";
import type { CancelResult } from "@/lib/types";
import { Alert, btn, card, describedBy, Field, inputClass } from "./ui";

export function CancelByCodeForm({ eventId }: { eventId: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Open state is the user's alone, so clearing a message mid-resubmit can't collapse the panel.
  const [open, setOpen] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const pending = sending || refreshing;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const code = String(new FormData(formEl).get("code") ?? "").trim();
    setMessage(null);
    if (!code) {
      setError("Paste the cancellation code you received when you signed up.");
      return;
    }
    setError(null);
    setSending(true);
    const res = await postJson<CancelResult>(`/api/events/${eventId}/cancel`, { cancellationCode: code });
    setSending(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    removeCodeValue(eventId, code);
    formEl.reset();
    setMessage(
      res.data.alreadyCancelled
        ? "That signup was already cancelled. Nothing changed."
        : res.data.promoted
          ? "Your signup was cancelled. The next person on the waitlist has been confirmed."
          : "Your signup was cancelled.",
    );
    startRefresh(() => router.refresh());
  }

  return (
    <details className={`${card} group`} open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-6 py-4 text-sm font-medium text-slate-700 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 [&::-webkit-details-marker]:hidden">
        Have a cancellation code?
        <svg aria-hidden viewBox="0 0 20 20" className="size-4 shrink-0 fill-slate-400 transition group-open:rotate-180">
          <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4Z" />
        </svg>
      </summary>
      <div className="border-t border-slate-100 px-6 pb-6 pt-4">
        <p className="text-sm text-slate-600">Cancel from any device using the code shown when you signed up.</p>
        <form onSubmit={onSubmit} noValidate className="mt-4 space-y-3">
          {message && <Alert tone="success">{message}</Alert>}
          <Field id="code" label="Cancellation code" error={error ?? undefined}>
            <input id="code" name="code" autoComplete="off" spellCheck={false} maxLength={100} className={`${inputClass} font-mono`} readOnly={pending} {...describedBy("code", error ?? undefined)} />
          </Field>
          <button type="submit" className={`${btn.secondary} w-full`} disabled={pending}>
            {sending ? "Cancelling…" : "Cancel my signup"}
          </button>
        </form>
      </div>
    </details>
  );
}
