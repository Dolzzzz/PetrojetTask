import type { Metadata } from "next";
import Link from "next/link";

import { SideNav } from "@/components/side-nav";
import { ThemeToggle } from "@/components/theme-toggle";

import "./globals.css";

export const metadata: Metadata = {
  title: "PetrojetTask - Multi-Warehouse Inventory",
  description:
    "Multi-warehouse inventory tracking and atomic stock transfers, built with Next.js and PostgreSQL.",
};

// Applies the stored theme before first paint, so a returning viewer never
// sees a flash of the other theme. Kept tiny and failure-tolerant.
const themeScript = `(function(){try{var t=localStorage.getItem("pj-theme");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <div className="lg:flex lg:min-h-screen">
          <aside className="relative border-b border-border bg-surface lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
            <div className="flex items-center gap-3 px-5 py-4 lg:px-4">
              <Link
                href="/inventory"
                className="flex items-center gap-2.5 rounded-lg"
              >
                <Mark />
                <span className="flex flex-col leading-none">
                  <span className="text-sm font-semibold tracking-tight">
                    Petrojet
                  </span>
                  <span className="mt-1 text-[10px] uppercase tracking-[0.18em] text-faint">
                    Warehouse
                  </span>
                </span>
              </Link>
              <div className="ml-auto lg:hidden">
                <ThemeToggle />
              </div>
            </div>

            <div className="overflow-x-auto px-3 pb-3 lg:pb-0">
              <SideNav />
            </div>

            <div className="hidden items-center justify-between gap-2 border-t border-border px-4 py-3 lg:absolute lg:inset-x-0 lg:bottom-0 lg:flex">
              <span className="flex items-center gap-2 text-[11px] text-faint">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-60" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-ok" />
                </span>
                Postgres connected
              </span>
              <ThemeToggle />
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-5 py-7 sm:px-8 lg:px-10 lg:py-10">
            <div className="mx-auto w-full max-w-6xl">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}

/** Three stacked bars narrowing upward - stock drawn down off a pallet. */
function Mark() {
  return (
    <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-on-accent">
      <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-5">
        <rect
          x="4"
          y="12.5"
          width="12"
          height="2.6"
          rx="1.3"
          fill="currentColor"
        />
        <rect
          x="5.8"
          y="8.7"
          width="8.4"
          height="2.6"
          rx="1.3"
          fill="currentColor"
          opacity="0.75"
        />
        <rect
          x="7.6"
          y="4.9"
          width="4.8"
          height="2.6"
          rx="1.3"
          fill="currentColor"
          opacity="0.5"
        />
      </svg>
    </span>
  );
}
