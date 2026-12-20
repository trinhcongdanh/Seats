import Link from "next/link";
import { btn, card } from "@/components/ui";

export default function NotFound() {
  return (
    <div className={`${card} mx-auto max-w-md px-6 py-14 text-center`}>
      <p className="text-sm font-semibold text-indigo-700">404</p>
      <h1 className="mt-2 text-xl font-semibold">Event not found</h1>
      <p className="mt-2 text-sm text-slate-600">The link may be wrong, or the event doesn&apos;t exist.</p>
      <Link href="/" className={`${btn.primary} mt-6`}>
        Browse events
      </Link>
    </div>
  );
}
