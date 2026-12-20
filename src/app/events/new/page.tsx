import type { Metadata } from "next";
import Link from "next/link";
import { EventForm } from "@/components/EventForm";
import { card } from "@/components/ui";

export const metadata: Metadata = { title: "New event" };

export default function NewEventPage() {
  return (
    <div className="mx-auto max-w-xl">
      <Link href="/" className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-slate-500 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
        <span aria-hidden>←</span> All events
      </Link>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Create an event</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
        Set a capacity. Once it&apos;s full, new attendees join a waitlist and are promoted automatically when someone
        cancels.
      </p>
      <div className={`${card} mt-8 p-6 sm:p-8`}>
        <EventForm />
      </div>
    </div>
  );
}
