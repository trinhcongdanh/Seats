"use client";

import { useSyncExternalStore } from "react";

// Browser-only store of this visitor's cancellation codes: key seats:codes:<eventId> → { [signupId]: code }.
const key = (eventId: number) => `seats:codes:${eventId}`;
const CHANGE = "seats:codes-change";

export function getSavedCodes(eventId: number): Record<string, string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(key(eventId)) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function write(eventId: number, codes: Record<string, string>): boolean {
  let ok = true;
  try {
    if (Object.keys(codes).length === 0) localStorage.removeItem(key(eventId));
    else localStorage.setItem(key(eventId), JSON.stringify(codes));
  } catch {
    ok = false; // storage full or disabled: the code is still shown once so the user can copy it
  }
  window.dispatchEvent(new Event(CHANGE));
  return ok;
}

/** Returns false if the browser refused to store it. */
export function saveCode(eventId: number, signupId: number, code: string): boolean {
  return write(eventId, { ...getSavedCodes(eventId), [signupId]: code });
}

export function removeCode(eventId: number, signupId: number) {
  const codes = getSavedCodes(eventId);
  delete codes[signupId];
  write(eventId, codes);
}

/** Drop codes for signups that are no longer active (e.g. cancelled from another device). */
export function pruneCodes(eventId: number, activeIds: number[]) {
  const codes = getSavedCodes(eventId);
  const kept = Object.fromEntries(Object.entries(codes).filter(([id]) => activeIds.includes(Number(id))));
  if (Object.keys(kept).length !== Object.keys(codes).length) write(eventId, kept);
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** This visitor's saved codes for an event, kept in sync across components and tabs. */
export function useSavedCodes(eventId: number): Record<string, string> {
  // Snapshot is the raw string so React can compare it; parse after.
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key(eventId));
      } catch {
        return null;
      }
    },
    () => null,
  );
  if (!raw) return {};
  try {
    return JSON.parse(raw) ?? {};
  } catch {
    return {};
  }
}
