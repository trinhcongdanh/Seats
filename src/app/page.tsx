import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AvailabilityBadge, CapacityBar } from "@/components/Capacity";
import { DateBlock, LocalDateTime } from "@/components/LocalDateTime";
import { btn, card } from "@/components/ui";
import { getDb } from "@/lib/db";
import { listEvents } from "@/lib/events.service";
import type { EventSummary } from "@/lib/types";

export default function HomePage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Events</h1>
      <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-slate-600">
        Reserve a seat while there&apos;s room. When an event fills up, you join a first-come, first-served
        waitlist and move up automatically.
      </p>
      <Suspense fallback={<EventGridSkeleton />}>
        <EventGrid />
      </Suspense>
    </>
  );
}

async function EventGrid() {
  await connection(); // sync SQLite read: run per request, never prerender
  const events = listEvents(getDb());
  if (events.length === 0) {
    return (
      <div className={`${card} mt-8 px-6 py-14 text-center`}>
        <h2 className="text-base font-semibold">No events yet</h2>
        <p className="mt-1 text-sm text-slate-600">Create the first one and share the link with attendees.</p>
        <Link href="/events/new" className={`${btn.primary} mt-6`}>
          Create an event
        </Link>
      </div>
    );
  }
  return (
    <ul className="mt-8 grid gap-5 md:grid-cols-2">
      {events.map((event) => (
        <li key={event.id}>
          <EventCard event={event} />
        </li>
      ))}
    </ul>
  );
}

function EventCard({ event }: { event: EventSummary }) {
  const full = event.seatsLeft <= 0;
  return (
    <Link
      href={`/events/${event.id}`}
      className={`${card} group flex h-full flex-col p-5 transition hover:border-indigo-200 hover:shadow-md hover:shadow-indigo-950/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:p-6`}
    >
      <div className="flex items-start gap-4">
        <DateBlock iso={event.startsAt} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold leading-snug tracking-tight text-slate-900 group-hover:text-indigo-700">
            {event.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            <LocalDateTime iso={event.startsAt} />
          </p>
        </div>
      </div>
      <div className="mt-6 flex-1 content-end">
        <CapacityBar seatsLeft={event.seatsLeft} capacity={event.capacity} compact />
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <AvailabilityBadge seatsLeft={event.seatsLeft} capacity={event.capacity} />
        <span className="text-sm font-semibold text-indigo-700">
          {full ? "Join waitlist" : "Reserve a seat"}{" "}
          <span aria-hidden className="inline-block transition group-hover:translate-x-0.5">→</span>
        </span>
      </div>
    </Link>
  );
}

function EventGridSkeleton() {
  return (
    <ul aria-busy="true" aria-label="Loading events" className="mt-8 grid gap-5 md:grid-cols-2">
      {[0, 1].map((i) => (
        <li key={i} className={`${card} h-48 animate-pulse bg-slate-100/60`} />
      ))}
    </ul>
  );
}
