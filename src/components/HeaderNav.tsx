"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { btn } from "./ui";

/** Header action; hidden on the create page so it doesn't link to itself. */
export function HeaderNav() {
  if (usePathname() === "/events/new") return null;
  return (
    <Link href="/events/new" className={btn.primary}>
      <span aria-hidden className="-ml-0.5 text-base leading-none">+</span>
      New event
    </Link>
  );
}
