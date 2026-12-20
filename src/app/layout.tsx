import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { HeaderNav } from "@/components/HeaderNav";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Seats", template: "%s · Seats" },
  description: "Event signups with capacity and a fair waitlist.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#main"
          className="sr-only rounded-md bg-white px-3 py-2 text-sm font-medium text-indigo-700 shadow focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-md text-[17px] font-semibold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
            >
              <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-sm shadow-indigo-600/30">
                <svg viewBox="0 0 20 20" className="size-4 fill-white">
                  <rect x="4" y="3" width="12" height="8" rx="2.5" />
                  <rect x="3" y="12" width="14" height="3" rx="1.5" />
                  <rect x="5" y="15" width="2" height="3" rx="1" />
                  <rect x="13" y="15" width="2" height="3" rx="1" />
                </svg>
              </span>
              Seats
            </Link>
            <Suspense fallback={<span aria-hidden className="h-10 w-32" />}>
              <HeaderNav />
            </Suspense>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
          {children}
        </main>
        <footer className="border-t border-slate-200/80 py-6 text-center text-xs text-slate-500">
          Seats — demo app. Attendee names are public; emails are never shown.
        </footer>
      </body>
    </html>
  );
}
