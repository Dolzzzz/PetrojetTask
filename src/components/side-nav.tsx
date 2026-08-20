"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = {
  href: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
};

const items: NavItem[] = [
  {
    href: "/inventory",
    label: "Inventory",
    hint: "Stock across all sites",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
        <path
          d="M2.5 6.5 10 2.5l7.5 4v7l-7.5 4-7.5-4v-7Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M2.5 6.5 10 10.5l7.5-4M10 10.5v7"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    href: "/transfers",
    label: "Transfers",
    hint: "Movement history",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
        <path
          d="M3 7h11m0 0-3-3m3 3-3 3M17 13H6m0 0 3-3m-3 3 3 3"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    href: "/transfers/new",
    label: "New transfer",
    hint: "Move stock between sites",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
        <path
          d="M10 4.5v11M4.5 10h11"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
];

export function SideNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 lg:flex-col">
      {items.map((item) => {
        // /transfers must not light up while we are on /transfers/new.
        const isActive =
          item.href === "/transfers"
            ? pathname === "/transfers"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
              isActive
                ? "bg-accent-soft text-accent"
                : "text-muted hover:bg-surface-2 hover:text-text"
            }`}
          >
            <span
              aria-hidden
              className={`absolute left-0 top-1/2 hidden h-5 w-0.5 -translate-y-1/2 rounded-full bg-accent transition-opacity lg:block ${
                isActive ? "opacity-100" : "opacity-0"
              }`}
            />
            <span className="shrink-0">{item.icon}</span>
            <span className="flex flex-col">
              <span className="font-medium leading-tight">{item.label}</span>
              <span className="hidden text-[11px] leading-tight text-faint lg:block">
                {item.hint}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
