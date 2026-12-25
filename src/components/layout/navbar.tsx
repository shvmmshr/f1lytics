"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, useCallback, useEffect } from "react";
import { F1, LiveDot } from "@/components/shared/broadcast";
import { GitHubMark } from "@/components/layout/github-mark";
import { SeasonBar } from "@/components/layout/season-bar";
import { seasonOfPath, sectionHref, type SitePath } from "@/lib/season-links";
import { Logo } from "@/components/shared/logo";
import { ROUND_COUNT, getRoundNumber } from "@/lib/constants";
import { useNextEvent } from "@/hooks/use-next-event";
import { getActiveHeadlineSession } from "@/lib/constants/sessions";

const NAV_ITEMS: { label: string; href: SitePath; live?: boolean }[] = [
  { label: "Standings", href: "/standings" },
  { label: "Drivers", href: "/drivers" },
  { label: "Teams", href: "/teams" },
  { label: "Races", href: "/races" },
  { label: "Calendar", href: "/calendar" },
  { label: "Circuits", href: "/circuits" },
  { label: "News", href: "/news" },
  { label: "Compare", href: "/compare" },
  { label: "Garage", href: "/garage" },
  { label: "Lock In", href: "/lockin" },
  { label: "Live", href: "/live", live: true },
];

export function Navbar() {
  const pathname = usePathname();
  const season = seasonOfPath(pathname);
  const navItems = NAV_ITEMS.map((item) => ({ ...item, href: sectionHref(item.href, season) }));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileOverlayRef = useRef<HTMLDialogElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);

  const event = useNextEvent();
  const nextRace = event?.circuit;

  // The LIVE dot must blink ONLY when a competitive session (quali / sprint
  // quali / sprint / race — not practice) is on-track. Schedule-derived
  // client-side; false until mounted so server and client first render agree
  // (no hydration mismatch).
  const [sessionLive, setSessionLive] = useState(false);
  useEffect(() => {
    const check = () => setSessionLive(getActiveHeadlineSession(Date.now()) !== null);
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const dialog = mobileOverlayRef.current;
    const toggle = mobileToggleRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog?.showModal();
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      toggle?.focus();
    };
  }, [mobileMenuOpen]);

  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);

  // Close a mobile modal when switching to desktop, including tablet rotation.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const close = () => { if (mq.matches) closeMobileMenu(); };
    mq.addEventListener("change", close);
    return () => mq.removeEventListener("change", close);
  }, [closeMobileMenu]);

  return (
    <>
      <SeasonBar />
      {/* Solid, not blurred: a blurred bar is repainted on every frame the page scrolls or the circuit moves behind it. */}
      <header className="sticky top-0 z-50 w-full border-b border-line bg-bg-ink">
        <nav aria-label="Main navigation" className="flex h-16 items-stretch">
          <div className="flex items-center pl-5 pr-4"><Logo /></div>

          <ul className="m-0 hidden flex-1 list-none items-stretch p-0 min-[1280px]:flex">
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              // The one destination whose urgency changes: a red plate while a competitive session is on.
              const liveNow = Boolean(item.live && sessionLive);
              return (
                <li key={item.href} className="flex">
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    data-live={liveNow || undefined}
                    className="nav-link"
                  >
                    {liveNow && <LiveDot size={6} color={F1.ink} />}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="ml-auto flex min-w-0 items-center">
            {nextRace && (
              <Link
                href={`/races/${nextRace.slug}`}
                aria-label={`Next race: ${nextRace.name}, round ${getRoundNumber(nextRace)}`}
                className="hidden h-full max-w-[200px] flex-col justify-center px-4 text-sm leading-tight hover:bg-white/5 min-[520px]:flex"
              >
                <span className="truncate font-semibold">{nextRace.country}</span>
                <span className="text-[13px] text-text-secondary">Round {getRoundNumber(nextRace)} of {ROUND_COUNT}</span>
              </Link>
            )}
            <a
              href="https://github.com/shvmmshr/f1lytics"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              className="hidden h-full w-12 items-center justify-center text-text-secondary hover:bg-white/5 hover:text-text-primary md:inline-flex"
            >
              <GitHubMark />
            </a>
          </div>

          <button
            type="button"
            ref={mobileToggleRef}
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-controls="mobile-navigation"
            aria-expanded={mobileMenuOpen}
            aria-label="Open navigation menu"
            className="inline-flex w-14 shrink-0 items-center justify-center text-text-secondary min-[1280px]:hidden"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.75} stroke="currentColor" aria-hidden>
              <path strokeLinecap="round" d="M3.75 7h16.5M3.75 12h16.5M3.75 17h16.5" />
            </svg>
          </button>
        </nav>
      </header>

      {mobileMenuOpen && (
        <dialog
          id="mobile-navigation"
          ref={mobileOverlayRef}
          aria-label="Navigation"
          onCancel={(event) => { event.preventDefault(); closeMobileMenu(); }}
          className="fixed inset-0 z-[60] m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overflow-x-hidden border-0 bg-bg-ink p-0 text-text-primary"
        >
          <div className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-line bg-bg-ink pl-6 pr-2">
            <span className="font-semibold">Menu</span>
            <button type="button" onClick={closeMobileMenu} aria-label="Close navigation menu" className="flex h-12 w-12 items-center justify-center text-2xl">×</button>
          </div>
          <ul className="menu-in m-0 list-none px-6 py-4">
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={closeMobileMenu}
                    aria-current={isActive ? "page" : undefined}
                    className="flex min-h-13 items-center gap-3 border-l-4 border-transparent font-display text-[28px] font-bold text-text-secondary aria-[current=page]:border-signal-red aria-[current=page]:pl-4 aria-[current=page]:text-text-primary"
                  >
                    {item.live && sessionLive && <LiveDot size={8} />}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          {nextRace && (
            <Link href={`/races/${nextRace.slug}`} onClick={closeMobileMenu} className="mx-6 mb-8 block border-t border-line pt-5">
              <span className="block text-sm text-text-secondary">Next race, round {getRoundNumber(nextRace)} of {ROUND_COUNT}</span>
              <span className="mt-1 block text-lg font-semibold">{nextRace.fullName}</span>
            </Link>
          )}
        </dialog>
      )}
    </>
  );
}
