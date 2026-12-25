"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface Item { href: string; label: string; exact?: boolean }

const OPEN_ITEMS: Item[] = [{ href: "/lockin", label: "This round", exact: true }, { href: "/lockin/daily", label: "Pit Wall" }];
const ACCOUNT_ITEMS: Item[] = [{ href: "/lockin/leaderboard", label: "Leaderboard" }, { href: "/lockin/leagues", label: "Leagues" }];
const RULES: Item = { href: "/lockin/rules", label: "Rules" };

/** The section tabs: boxed mono cells, the current one lit with a red top rule. */
export function LockInNav({ accountsOpen, signedIn, displayName }: { accountsOpen: boolean; signedIn: boolean; displayName: string | null }) {
  const pathname = usePathname();
  const account: Item = signedIn
    ? { href: "/lockin/account", label: displayName ?? "Account" }
    : { href: `/lockin/sign-in?next=${encodeURIComponent(pathname)}`, label: "Sign in" };
  const items = accountsOpen ? [...OPEN_ITEMS, ...ACCOUNT_ITEMS, RULES, account] : [...OPEN_ITEMS, RULES];
  return (
    <nav aria-label="Lock In" className="flex overflow-x-auto overflow-y-hidden border-b border-line bg-bg-primary">
      <span aria-hidden className="hidden shrink-0 items-center border-r border-line bg-signal-red px-4 font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-bg-ink sm:flex">Lock In</span>
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href.split("?")[0]);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-h-12 max-w-[60vw] shrink-0 items-center border-r border-line px-4 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors hover:bg-bg-secondary hover:text-text-primary sm:px-[18px] ${active ? "bg-bg-secondary font-bold text-text-primary" : "text-text-secondary"}`}
          >
            {active && <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-signal-red" />}
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
