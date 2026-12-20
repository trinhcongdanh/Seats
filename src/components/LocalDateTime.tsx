"use client";

import { useSyncExternalStore } from "react";

const FORMATS: Record<"full" | "short", Intl.DateTimeFormatOptions> = {
  full: { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" },
  short: { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" },
};
const noopSubscribe = () => () => {};

/** Shows the time in the viewer's timezone; the server render falls back to UTC. */
export function LocalDateTime({ iso, format = "short" }: { iso: string; format?: "full" | "short" }) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const opts = isClient ? FORMATS[format] : { ...FORMATS[format], timeZone: "UTC" };
  return <time dateTime={iso}>{new Date(iso).toLocaleString(isClient ? undefined : "en-US", opts)}</time>;
}
