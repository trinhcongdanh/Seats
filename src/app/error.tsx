"use client";

import { btn, card } from "@/components/ui";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div role="alert" className={`${card} mx-auto max-w-md px-6 py-14 text-center`}>
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-slate-600">We couldn&apos;t load this page. Please try again.</p>
      <button type="button" onClick={() => retry()} className={`${btn.primary} mt-6`}>
        Try again
      </button>
    </div>
  );
}
