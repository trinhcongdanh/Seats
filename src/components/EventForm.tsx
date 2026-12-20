"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { postJson } from "@/lib/api-client";
import type { EventSummary } from "@/lib/types";
import { createEventSchema, fieldErrors } from "@/lib/validation";
import { Alert, btn, describedBy, Field, inputClass } from "./ui";

export function EventForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const local = String(form.get("startsAt") ?? "");
    const date = local ? new Date(local) : null; // datetime-local is the creator's local time
    const capacityRaw = String(form.get("capacity") ?? "").trim();
    const input = {
      title: String(form.get("title") ?? ""),
      startsAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : "",
      capacity: capacityRaw === "" ? Number.NaN : Number(capacityRaw),
    };
    const parsed = createEventSchema.safeParse(input);
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      if (!local) errs.startsAt = "Choose a date and time.";
      if (capacityRaw === "") errs.capacity = "Enter a capacity.";
      setErrors(errs);
      formEl.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`)?.focus();
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    const res = await postJson<EventSummary>("/api/events", parsed.data);
    if (res.ok) {
      router.push(`/events/${res.data.id}`);
      return; // keep the button disabled while navigating
    }
    setPending(false);
    setFormError(res.message);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {formError && <Alert tone="error" title="Couldn't create the event">{formError}</Alert>}
      <Field id="title" label="Event title" error={errors.title}>
        <input id="title" name="title" maxLength={120} required placeholder="e.g. Product design meetup" className={inputClass} disabled={pending} {...describedBy("title", errors.title)} />
      </Field>
      <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <Field id="startsAt" label="Date and time" error={errors.startsAt} hint="Your local time.">
          <input id="startsAt" name="startsAt" type="datetime-local" required className={inputClass} disabled={pending} {...describedBy("startsAt", errors.startsAt, true)} />
        </Field>
        <Field id="capacity" label="Capacity" error={errors.capacity} hint="1–10,000 seats.">
          <input id="capacity" name="capacity" type="number" inputMode="numeric" min={1} max={10000} step={1} required placeholder="50" className={inputClass} disabled={pending} {...describedBy("capacity", errors.capacity, true)} />
        </Field>
      </div>
      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
        <Link
          href="/"
          className={`${btn.secondary} ${pending ? "pointer-events-none opacity-50" : ""}`}
          aria-disabled={pending || undefined}
          tabIndex={pending ? -1 : undefined}
          onClick={(e) => pending && e.preventDefault()}
        >
          Cancel
        </Link>
        <button type="submit" className={btn.primary} disabled={pending}>
          {pending ? "Creating…" : "Create event"}
        </button>
      </div>
    </form>
  );
}
