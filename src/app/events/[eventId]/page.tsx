import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AttendeeLists } from "@/components/AttendeeLists";
import { CancelByCodeForm } from "@/components/CancelByCodeForm";
import { AvailabilityBadge, CapacityBar } from "@/components/Capacity";
import { LocalDateTime } from "@/components/LocalDateTime";
import { SignupForm } from "@/components/SignupForm";
import { card } from "@/components/ui";
import { getDb } from "@/lib/db";
import { getEventSnapshot } from "@/lib/events.service";
import { parseId } from "@/lib/validation";

export default function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <>
      <Link href="/" className="text-sm font-medium text-slate-600 hover:text-indigo-700">
        <span aria-hidden>←</span> All events
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <EventDetail params={params} />
      </Suspense>
    </>
  );
}

async function EventDetail({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  let id: number;
  try {
    id = parseId(eventId);
  } catch {
    notFound();
  }
  await connection(); // sync SQLite read: run per request, never prerender
  const event = getEventSnapshot(getDb(), id);
  if (!event) notFound();

  const stats = [
    { label: "Capacity", value: event.capacity },
    { label: "Confirmed", value: event.confirmedCount },
    { label: "Seats left", value: event.seatsLeft },
    { label: "Waitlist", value: event.waitlist.length },
  ];

  return (
    <div className="mt-4 space-y-6">
      <section className={`${card} p-6`} aria-labelledby="event-title">
        <div className="flex flex-wrap items-center gap-2">
          <AvailabilityBadge seatsLeft={event.seatsLeft} capacity={event.capacity} />
        </div>
        <h1 id="event-title" className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          {event.title}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          <LocalDateTime iso={event.startsAt} format="full" />
        </p>
        <div className="mt-6">
          <CapacityBar seatsLeft={event.seatsLeft} capacity={event.capacity} />
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl bg-slate-50 px-4 py-3">
              <dt className="text-xs font-medium text-slate-500">{s.label}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Signup comes first in the DOM so keyboard order matches the mobile layout. */}
        <aside className="space-y-6 lg:col-start-2 lg:row-start-1">
          <SignupForm eventId={event.id} isFull={event.seatsLeft <= 0} />
          <CancelByCodeForm eventId={event.id} />
        </aside>
        <div className="lg:col-start-1 lg:row-start-1">
          <AttendeeLists eventId={event.id} confirmed={event.confirmed} waitlist={event.waitlist} />
        </div>
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading event" className="mt-4 space-y-6">
      <div className={`${card} h-64 animate-pulse bg-slate-100/60`} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className={`${card} h-48 animate-pulse bg-slate-100/60`} />
        <div className={`${card} h-72 animate-pulse bg-slate-100/60`} />
      </div>
    </div>
  );
}
