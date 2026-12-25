import Link from "next/link";
import { GitHubMark } from "@/components/layout/github-mark";
import { Logo } from "@/components/shared/logo";
import { CURRENT_SEASON } from "@/lib/season";

const LINKS = [["/about", "About"], ["/support", "Support"], ["/privacy", "Privacy"]] as const;

export function Footer() {
  return (
    <footer className="border-t-2 border-signal-red bg-bg-ink px-[var(--page-gutter)] py-6 text-sm text-text-secondary">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <Logo />
          <p>An unofficial fan project for the {CURRENT_SEASON} season.</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6">
          {LINKS.map(([href, label]) => <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-white">{label}</Link>)}
          <a href="https://github.com/shvmmshr/f1lytics" target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="inline-flex h-11 w-11 items-center justify-center hover:text-white"><GitHubMark /></a>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-x-6">
        <details className="max-w-sm">
          <summary className="flex min-h-11 cursor-pointer items-center hover:text-white">Team radio</summary>
          <p className="pb-4 leading-relaxed">Box, box. You’ve reached the end of the lap. Thanks for riding along.</p>
        </details>
        <a href="#main-content" className="inline-flex min-h-11 items-center hover:text-white">Back to top</a>
      </div>
    </footer>
  );
}
