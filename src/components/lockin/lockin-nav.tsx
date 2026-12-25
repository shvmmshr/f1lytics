"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { F1 } from "@/components/shared/broadcast";

interface Item { href: string; label: string; exact?: boolean }

const OPEN_ITEMS: Item[] = [{ href: "/lockin", label: "This round", exact: true }, { href: "/lockin/daily", label: "Pit Wall" }];
const ACCOUNT_ITEMS: Item[] = [{ href: "/lockin/leaderboard", label: "Leaderboard" }, { href: "/lockin/leagues", label: "Leagues" }];
const RULES: Item = { href: "/lockin/rules", label: "Rules" };

export function LockInNav({ accountsOpen, signedIn, displayName }: { accountsOpen: boolean; signedIn: boolean; displayName: string | null }) {
  const pathname = usePathname();
  const account: Item = signedIn
    ? { href: "/lockin/account", label: displayName ?? "Account" }
    : { href: `/lockin/sign-in?next=${encodeURIComponent(pathname)}`, label: "Sign in" };
  const items = accountsOpen ? [...OPEN_ITEMS, ...ACCOUNT_ITEMS, RULES, account] : [...OPEN_ITEMS, RULES];
  return (
    <nav aria-label="Lock In" className="flex overflow-x-auto overflow-y-hidden" style={{ borderBottom: `1px solid ${F1.line}`, background: F1.bg }}>
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href.split("?")[0]);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className="relative flex min-h-12 shrink-0 items-center transition-colors hover:text-white"
            style={{ padding: "0 18px", fontSize: 15, color: active ? F1.fg : F1.fg2, borderRight: `1px solid ${F1.line}`, fontWeight: active ? 700 : 500 }}
          >
            {active && <span aria-hidden style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 2, background: F1.red }} />}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
