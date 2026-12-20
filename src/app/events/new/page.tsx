import type { Metadata } from "next";
import Link from "next/link";
import { EventForm } from "@/components/EventForm";
import { card } from "@/components/ui";

export const metadata: Metadata = { title: "New event" };

export default function NewEventPage() {
  return (
    <div className="mx-auto max-w-xl">
      <Link href="/" className="text-sm font-medium text-slate-600 hover:text-indigo-700">
        <span aria-hidden>←</span> All events
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Create an event</h1>
      <p className="mt-1 text-sm text-slate-600">Attendees beyond the capacity join a waitlist automatically.</p>
      <div className={`${card} mt-6 p-6`}>
        <EventForm />
      </div>
    </div>
  );
}
