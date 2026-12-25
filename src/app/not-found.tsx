import Link from "next/link";

export default function NotFound() {
  return <section className="flex min-h-[70vh] flex-col items-center justify-center bg-bg-primary px-6 py-16 text-center text-text-primary">
    <h1 className="font-display text-5xl uppercase sm:text-7xl">Off the circuit</h1>
    <p className="mt-4 max-w-md text-base leading-relaxed text-text-secondary">This page does not exist. The link may be outdated, or this driver, team or race is not part of the current season.</p>
    <div className="mt-8 flex flex-wrap justify-center gap-3"><Link className="bg-signal-red px-6 py-3 text-sm font-semibold text-bg-ink" href="/">Return home</Link><Link className="border border-line-hi px-6 py-3 text-sm font-semibold" href="/calendar">Explore the calendar</Link></div>
  </section>;
}
