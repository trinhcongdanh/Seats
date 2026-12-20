"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { postJson } from "@/lib/api-client";
import { pruneCodes, removeCode, useSavedCodes } from "@/lib/savedCodes";
import type { CancelResult, EventSnapshot } from "@/lib/types";
import { Alert, Badge, btn, card } from "./ui";

type Person = { id: number; name: string; position?: number };

export function AttendeeLists({
  eventId,
  confirmed,
  waitlist,
}: {
  eventId: number;
  confirmed: EventSnapshot["confirmed"];
  waitlist: EventSnapshot["waitlist"];
}) {
  const router = useRouter();
  const codes = useSavedCodes(eventId);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [, startRefresh] = useTransition();

  const activeIds = [...confirmed, ...waitlist].map((p) => p.id).join(",");
  useEffect(() => {
    pruneCodes(eventId, activeIds ? activeIds.split(",").map(Number) : []);
  }, [eventId, activeIds]);

  async function cancel(person: Person) {
    const code = codes[person.id];
    if (!code) return;
    setBusyId(person.id);
    const res = await postJson<CancelResult>(`/api/events/${eventId}/cancel`, { cancellationCode: code });
    setBusyId(null);
    setConfirmingId(null);
    if (res.ok) {
      removeCode(eventId, person.id);
      setFeedback({
        tone: "success",
        text: res.data.alreadyCancelled
          ? `${person.name}'s signup was already cancelled.`
          : res.data.promoted
            ? `${person.name}'s seat was released and the next person on the waitlist was confirmed.`
            : `${person.name}'s signup was cancelled.`,
      });
    } else {
      if (res.code === "invalid_code") removeCode(eventId, person.id);
      setFeedback({ tone: "error", text: res.code === "invalid_code" ? "This saved code is no longer valid." : res.message });
    }
    startRefresh(() => router.refresh());
  }

  const row = (p: Person) => {
    const mine = Boolean(codes[p.id]);
    return (
      <li key={p.id} className="flex items-center gap-3 px-5 py-3">
        {p.position !== undefined ? (
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-amber-50 text-xs font-semibold tabular-nums text-amber-800 ring-1 ring-amber-600/20">
            #{p.position}
          </span>
        ) : (
          <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
            {p.name.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
          {p.position !== undefined && <span className="sr-only">Position {p.position}: </span>}
          {p.name}
        </span>
        {mine && <Badge tone="indigo">You</Badge>}
        {mine &&
          (confirmingId === p.id ? (
            <span className="flex shrink-0 items-center gap-1.5">
              <button type="button" className={btn.danger} disabled={busyId === p.id} onClick={() => cancel(p)} aria-label={`Confirm cancelling ${p.name}'s signup`}>
                {busyId === p.id ? "Cancelling…" : "Confirm"}
              </button>
              <button type="button" className={btn.small} disabled={busyId === p.id} onClick={() => setConfirmingId(null)}>
                Keep
              </button>
            </span>
          ) : (
            <button type="button" className={btn.small} onClick={() => setConfirmingId(p.id)} aria-label={`Cancel signup for ${p.name}`}>
              Cancel
            </button>
          ))}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {feedback && <Alert tone={feedback.tone}>{feedback.text}</Alert>}
      <ListCard title="Confirmed attendees" count={confirmed.length} tone="green" empty="No one has signed up yet. Be the first!">
        {confirmed.map((p) => row(p))}
      </ListCard>
      <ListCard title="Waitlist" count={waitlist.length} tone="amber" empty="No one is waiting. The waitlist opens when the event is full.">
        {waitlist.map((p) => row(p))}
      </ListCard>
    </div>
  );
}

function ListCard({
  title,
  count,
  tone,
  empty,
  children,
}: {
  title: string;
  count: number;
  tone: "green" | "amber";
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <section className={card} aria-label={`${title} (${count})`}>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="text-base font-semibold">{title}</h2>
        <Badge tone={tone}>{count}</Badge>
      </div>
      {count === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <ol className="divide-y divide-slate-100">{children}</ol>
      )}
    </section>
  );
}

