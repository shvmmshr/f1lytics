import Link from "next/link";
import { Brackets, F1, Grid } from "@/components/shared/broadcast";

export default function NotFound() {
  return <section className="flex min-h-[70vh] flex-col items-center justify-center bg-bg-primary px-4 py-16 text-text-primary sm:px-6">
    <div className="relative w-full max-w-2xl border border-line bg-bg-secondary">
      <Brackets color={F1.red} size={14} weight={2} />
      <div className="relative overflow-hidden px-5 py-10 text-center sm:px-10 sm:py-14">
        <Grid size={32} opacity={0.3} />
        <div className="relative">
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-signal-red">404 · Off the circuit</p>
          <h1 className="mt-4 font-display text-5xl font-bold uppercase leading-[0.95] sm:text-7xl">This page is missing<span className="text-signal-red">.</span></h1>
          <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-text-secondary">The link may be outdated, or this driver, team or race is not part of the current season.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link className="inline-flex min-h-11 items-center bg-signal-red px-6 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-bg-ink" href="/">Return home</Link>
            <Link className="inline-flex min-h-11 items-center border border-line-hi bg-bg-primary px-6 font-mono text-[11px] font-bold uppercase tracking-[0.18em] hover:bg-bg-tertiary" href="/calendar">Explore the calendar</Link>
          </div>
        </div>
      </div>
    </div>
  </section>;
}
