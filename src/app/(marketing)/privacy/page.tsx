import Link from "next/link";
import { F1, Grid as BroadcastGrid, SectionHeader } from "@/components/shared/broadcast";
import { createPageMetadata } from "@/lib/seo/metadata";

const description = "What F1lytics stores when you use Lock In, which services handle it, and how to have it deleted.";

export const metadata = createPageMetadata({
  title: "Privacy",
  description,
  path: "/privacy",
});

const HANDLERS = [
  "Neon (Singapore region) hosts the database.",
  "Vercel hosts the site and runs its server code.",
  "Google handles Google sign-in; F1lytics never sees your Google password.",
  "Resend delivers sign-in links and, only if you opted in, race-weekend emails.",
] as const;

export default function PrivacyPage() {
  return (
    <div className="relative" style={{ background: F1.bg, color: F1.fg }}>
      <BroadcastGrid color={F1.line} size={64} opacity={0.18} />
      <header className="relative" style={{ padding: "56px clamp(20px, 6vw, 80px) 44px", borderBottom: `1px solid ${F1.line}` }}>
        <div className="flex flex-col items-start gap-2 font-mono text-[11px] uppercase sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
          <span className="shrink-0 tracking-[0.24em] text-signal-red">Privacy</span>
          <span aria-hidden className="hidden h-px w-10 shrink-0 bg-line sm:block" />
          <span className="min-w-0 leading-relaxed tracking-[0.16em] text-text-muted">No account needed to browse · {HANDLERS.length} services handle account data · No ads</span>
        </div>
        <h1 className="font-display mt-3 uppercase" style={{ fontSize: "clamp(42px, 8vw, 96px)", fontWeight: 700, lineHeight: 0.9 }}>
          Your data<span style={{ color: F1.red }}>.</span>
        </h1>
        <p className="mt-5 max-w-3xl text-lg" style={{ color: F1.fg2 }}>
          Browsing F1lytics needs no account. The site uses standard server logs and page analytics. Interactive exhibits and optional account features involve the services described below.
        </p>
      </header>
      <div className="relative mx-auto grid max-w-4xl gap-12 px-5 py-12 md:px-10">
        <section>
          <SectionHeader label="INTERACTIVE 3D EXHIBITS" />
          <p style={{ color: F1.fg2 }}>Garage previews are served by F1lytics. Choosing “Explore in 3D” loads an embedded Sketchfab viewer, connecting your browser to Sketchfab. Its handling of your connection and browser information is governed by its <a href="https://sketchfab.com/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">privacy policy</a>. Closing the viewer or choosing another car removes the embed.</p>
        </section>
        <section>
          <SectionHeader label="WHAT IS STORED" />
          <ul className="grid gap-px border border-line bg-line text-text-secondary">
            <li className="flex gap-3 bg-bg-secondary px-4 py-3"><span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 bg-signal-red" /><span className="min-w-0">Your email address, and your name and profile picture if you sign in with Google.</span></li>
            <li className="flex gap-3 bg-bg-secondary px-4 py-3"><span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 bg-signal-red" /><span className="min-w-0">A display name you can change, shown on leaderboards and share cards.</span></li>
            <li className="flex gap-3 bg-bg-secondary px-4 py-3"><span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 bg-signal-red" /><span className="min-w-0">Your calls for each round, your scores, and the leagues you belong to.</span></li>
            <li className="flex gap-3 bg-bg-secondary px-4 py-3"><span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 bg-signal-red" /><span className="min-w-0">Whether you asked for race-weekend emails. The default is off.</span></li>
            <li className="flex gap-3 bg-bg-secondary px-4 py-3"><span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 bg-signal-red" /><span className="min-w-0">A session cookie that keeps you signed in for up to 90 days, and short-lived rate-limit counters.</span></li>
          </ul>
        </section>
        <section>
          <SectionHeader label="WHO HANDLES IT" />
          <ul className="grid gap-px border border-line bg-line text-text-secondary">
            {HANDLERS.map((line) => <li key={line} className="flex gap-3 bg-bg-secondary px-4 py-3"><span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 bg-signal-red" /><span className="min-w-0">{line}</span></li>)}
          </ul>
          <p className="mt-4" style={{ color: F1.fg2 }}>Nothing is sold or shared with advertisers. There are no ads.</p>
        </section>
        <section>
          <SectionHeader label="DELETION AND CONTACT" />
          <p style={{ color: F1.fg2 }}>
            To delete your account and everything attached to it, open an issue on{" "}
            <a href="https://github.com/shvmmshr/f1lytics/issues" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">GitHub</a>{" "}
            to request a private follow-up, or reply to a sign-in email F1lytics sent you. Do not post your email address or other private information in a public issue. Account deletion is handled manually.
          </p>
        </section>
        <div>
          <Link href="/" className="inline-flex min-h-11 items-center border border-line-hi bg-bg-secondary px-5 font-mono text-[11px] uppercase tracking-[0.18em] text-text-secondary hover:bg-bg-tertiary hover:text-white">
            ← Back to F1lytics
          </Link>
        </div>
      </div>
    </div>
  );
}
