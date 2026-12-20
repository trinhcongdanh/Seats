"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";

const INTERVAL_MS = 10_000;

/**
 * Re-fetches the server-rendered event data every 10 s while the tab is visible.
 * router.refresh() keeps client state (form inputs, shown codes, focus) because components are reused.
 * shortcut: polling, not push; switch to Server-Sent Events if 10 s staleness or request volume matters.
 */
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const refresh = () => startTransition(() => router.refresh());
    const start = () => {
      clearInterval(timer);
      timer = setInterval(refresh, INTERVAL_MS);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refresh(); // catch up straight away after the tab was hidden
        start();
      } else {
        clearInterval(timer);
      }
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router]);
  return null;
}
