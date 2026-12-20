"use client";

import { useSyncExternalStore } from "react";

const FORMATS: Record<"full" | "short" | "time" | "date", Intl.DateTimeFormatOptions> = {
  time: { hour: "numeric", minute: "2-digit", timeZoneName: "short" },
  date: { weekday: "long", month: "long", day: "numeric", year: "numeric" },
  full: { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" },
  short: { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" },
};
const noopSubscribe = () => () => {};

const useIsClient = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

/** Shows the time in the viewer's timezone; the server render falls back to UTC. */
export function LocalDateTime({
  iso,
  format = "short",
}: {
  iso: string;
  format?: "full" | "short" | "time" | "date";
}) {
  const isClient = useIsClient();
  const opts = isClient ? FORMATS[format] : { ...FORMATS[format], timeZone: "UTC" };
  return <time dateTime={iso}>{new Date(iso).toLocaleString(isClient ? undefined : "en-US", opts)}</time>;
}

/** Calendar-style month/day tile, in the viewer's timezone. */
export function DateBlock({ iso, size = "md" }: { iso: string; size?: "md" | "lg" }) {
  const isClient = useIsClient();
  const d = new Date(iso);
  const tz = isClient ? undefined : "UTC";
  const month = d.toLocaleString("en-US", { month: "short", timeZone: tz });
  const day = d.toLocaleString("en-US", { day: "numeric", timeZone: tz });
  return (
    <div
      aria-hidden
      className={`flex shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-center shadow-xs ${size === "lg" ? "w-16" : "w-14"}`}
    >
      <span className="bg-indigo-600 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">{month}</span>
      <span className={`font-semibold tabular-nums tracking-tight text-slate-900 ${size === "lg" ? "py-1.5 text-2xl" : "py-1 text-xl"}`}>
        {day}
      </span>
    </div>
  );
}
