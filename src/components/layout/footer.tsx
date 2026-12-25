import Link from "next/link";
import { GitHubMark } from "@/components/layout/github-mark";
import { Logo } from "@/components/shared/logo";
import { CURRENT_SEASON } from "@/lib/season";

const LINKS = [["/about", "About"], ["/support", "Support"], ["/privacy", "Privacy"]] as const;

const CELL = "inline-flex min-h-11 items-center px-4 transition-colors hover:bg-bg-secondary hover:text-white";

export function Footer() {
  return (
    <footer className="border-t-2 border-signal-red bg-bg-ink font-mono text-[11px] uppercase tracking-[0.16em] text-text-secondary">
      <div className="flex flex-col gap-x-6 gap-y-3 px-[var(--page-gutter)] py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Logo />
          <span aria-hidden className="hidden h-3 w-px bg-line sm:block" />
          <p className="leading-relaxed text-text-muted">An unofficial fan project for the {CURRENT_SEASON} season.</p>
        </div>
        <div className="-mx-4 flex flex-wrap items-center lg:mx-0 lg:border-l lg:border-line">
          {LINKS.map(([href, label]) => <Link key={href} href={href} className={`${CELL} lg:border-r lg:border-line`}>{label}</Link>)}
          <a href="https://github.com/shvmmshr/f1lytics" target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="inline-flex h-11 w-11 items-center justify-center transition-colors hover:bg-bg-secondary hover:text-white lg:border-r lg:border-line"><GitHubMark /></a>
        </div>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-x-6 border-t border-line px-[var(--page-gutter)]">
        <details className="group max-w-sm">
          <summary className="flex min-h-11 cursor-pointer items-center hover:text-white">Team radio <span aria-hidden className="ml-2 text-signal-red group-open:hidden">+</span><span aria-hidden className="ml-2 hidden text-signal-red group-open:inline">-</span></summary>
          <p className="pb-4 font-sans text-sm normal-case leading-relaxed tracking-normal">Box, box. You’ve reached the end of the lap. Thanks for riding along.</p>
        </details>
        <a href="#main-content" className="inline-flex min-h-11 items-center gap-2 hover:text-white">Back to top <span aria-hidden className="text-signal-red">↑</span></a>
      </div>
    </footer>
  );
}
