"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { postJson } from "@/lib/api-client";
import type { CancelResult } from "@/lib/types";
import { Alert, btn, card, describedBy, Field, inputClass } from "./ui";

export function CancelByCodeForm({ eventId }: { eventId: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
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
    <section className={`${card} p-6`} aria-labelledby="cancel-heading">
      <h2 id="cancel-heading" className="text-base font-semibold">
        Have a cancellation code?
      </h2>
      <p className="mt-1 text-sm text-slate-600">Cancel from any device using the code shown when you signed up.</p>
      <form onSubmit={onSubmit} noValidate className="mt-4 space-y-3">
        {message && <Alert tone="success">{message}</Alert>}
        <Field id="code" label="Cancellation code" error={error ?? undefined}>
          <input id="code" name="code" autoComplete="off" spellCheck={false} maxLength={100} className={`${inputClass} font-mono`} disabled={pending} {...describedBy("code", error ?? undefined)} />
        </Field>
        <button type="submit" className={`${btn.secondary} w-full`} disabled={pending}>
          {sending ? "Cancelling…" : "Cancel my signup"}
        </button>
      </form>
    </section>
  );
}
