"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { postJson } from "@/lib/api-client";
import { saveCode, useSavedCodes } from "@/lib/savedCodes";
import type { SignupResult } from "@/lib/types";
import { fieldErrors, signupSchema } from "@/lib/validation";
import { Alert, btn, card, describedBy, Field, inputClass } from "./ui";

export function SignupForm({ eventId, isFull }: { eventId: number; isFull: boolean }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<(SignupResult & { name: string; saved: boolean }) | null>(null);
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const pending = sending || refreshing;
  const codes = useSavedCodes(eventId);
  // Hide the confirmation once that signup is cancelled (its saved code is removed).
  const showResult = result !== null && (!result.saved || codes[result.signupId] !== undefined);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const parsed = signupSchema.safeParse({ name: form.get("name") ?? "", email: form.get("email") ?? "" });
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      setErrors(errs);
      formEl.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`)?.focus();
      return;
    }
    setErrors({});
    setFormError(null);
    setSending(true);
    const res = await postJson<SignupResult>(`/api/events/${eventId}/signups`, parsed.data);
    setSending(false);
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    const saved = saveCode(eventId, res.data.signupId, res.data.cancellationCode);
    setResult({ ...res.data, name: parsed.data.name, saved });
    formEl.reset();
    startRefresh(() => router.refresh()); // re-read authoritative counts and lists
  }

  return (
    <section className={`${card} relative overflow-hidden p-6 ring-1 ring-indigo-100`} aria-labelledby="signup-heading">
      <div aria-hidden className={`absolute inset-x-0 top-0 h-1 ${isFull ? "bg-amber-400" : "bg-indigo-600"}`} />
      <h2 id="signup-heading" className="text-lg font-semibold tracking-tight text-slate-900">
        {isFull ? "Join the waitlist" : "Reserve a seat"}
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        {isFull
          ? "This event is full. You'll be promoted automatically, in order, when a seat frees up."
          : "Your name appears on the public attendee list. Your email stays private."}
      </p>

      {result && showResult && (
        <div className="mt-5 space-y-3">
          <Alert
            tone="success"
            title={
              result.status === "confirmed"
                ? `${result.name}, you're confirmed!`
                : `${result.name}, you joined the waitlist at position #${result.position}`
            }
          >
            {result.status === "confirmed"
              ? "Your seat is reserved."
              : "You'll be confirmed automatically when a seat frees up. Your live position is shown in the waitlist."}
          </Alert>
          <CodeBox code={result.cancellationCode} saved={result.saved} />
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
        {formError && <Alert tone="error" title="Signup failed">{formError}</Alert>}
        <Field id="name" label="Full name" error={errors.name}>
          <input id="name" name="name" autoComplete="name" maxLength={80} required className={inputClass} readOnly={pending} {...describedBy("name", errors.name)} />
        </Field>
        <Field id="email" label="Email" error={errors.email}>
          <input id="email" name="email" type="email" autoComplete="email" maxLength={254} required className={inputClass} readOnly={pending} {...describedBy("email", errors.email)} />
        </Field>
        <button type="submit" className={`${btn.primary} w-full`} disabled={pending}>
          {sending ? "Signing up…" : isFull ? "Join waitlist" : "Sign up"}
        </button>
      </form>
    </section>
  );
}

function CodeBox({ code, saved }: { code: string; saved: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-medium text-slate-900">Your cancellation code</p>
      <p className="mt-1 text-xs text-slate-600">
        {saved
          ? "Saved in this browser. Keep a copy to cancel from another device — it's shown only once."
          : "This browser couldn't save it. Copy it now — it's shown only once and you'll need it to cancel."}
      </p>
      <div className="mt-3 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800" title={code}>
          {code}
        </code>
        <button
          type="button"
          className={btn.small}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <span className="sr-only" role="status">
        {copied ? "Cancellation code copied to clipboard" : ""}
      </span>
    </div>
  );
}
