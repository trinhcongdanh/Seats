import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AvailabilityBadge, CapacityBar } from "@/components/Capacity";
import { LocalDateTime } from "@/components/LocalDateTime";
import { btn, card } from "@/components/ui";
import { getDb } from "@/lib/db";
import { listEvents } from "@/lib/events.service";
import type { EventSummary } from "@/lib/types";

export default function HomePage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Upcoming events</h1>
      <p className="mt-2 text-sm text-slate-600">
        Grab a seat while there is room. When an event fills up you join a first-come, first-served waitlist.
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
    <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
      className={`${card} group flex h-full flex-col p-5 transition-colors hover:border-indigo-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
    >
      <div className="flex items-start justify-between gap-3">
        <AvailabilityBadge seatsLeft={event.seatsLeft} capacity={event.capacity} />
      </div>
      <h2 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-indigo-700">{event.title}</h2>
      <p className="mt-1 text-sm text-slate-600">
        <LocalDateTime iso={event.startsAt} />
      </p>
      <div className="mt-5 flex-1 content-end">
        <CapacityBar seatsLeft={event.seatsLeft} capacity={event.capacity} />
      </div>
      <p className="mt-4 text-sm font-medium text-indigo-700">
        {full ? "Join the waitlist" : "Sign up"} <span aria-hidden>→</span>
      </p>
    </Link>
  );
}

function EventGridSkeleton() {
  return (
    <ul aria-busy="true" aria-label="Loading events" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <li key={i} className={`${card} h-52 animate-pulse bg-slate-100/60`} />
      ))}
    </ul>
  );
}
