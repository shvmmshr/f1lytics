import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "@/components/lockin/game.module.css";
import { ComingSoon } from "@/components/lockin/coming-soon";
import { PicksCard } from "@/components/lockin/picks-card";
import { nowMs } from "@/lib/clock";
import { env } from "@/lib/env";
import { getShare } from "@/lib/lockin/queries";
import { getOpenRound, getRoundByDate, toRoundSummary } from "@/lib/lockin/rounds";
import { hasOutcome } from "@/lib/lockin/scoring";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ shareId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shareId } = await params;
  const share = env.lockInEnabled ? await getShare(shareId).catch(() => null) : null;
  const round = share ? getRoundByDate(share.raceDate) : undefined;
  const title = share && round ? `${share.displayName} called the ${round.season} ${round.fullName}` : "Lock In card";
  return createPageMetadata({
    title,
    description: share?.score ? `${share.score.points} points on Lock In. Make your own calls before the next race.` : "Pole, podium, fastest lap and the margin, locked in before qualifying.",
    path: `/lockin/c/${shareId}`,
    imagePath: `/api/og/lockin?share=${encodeURIComponent(shareId)}`,
    noIndex: true,
  });
}

export default async function ShareCardPage({ params }: Props) {
  const { shareId } = await params;
  if (!env.lockInEnabled) return <ComingSoon title="Shared cards are not open yet" text="They arrive with accounts. You can fill in a practice card now." />;
  const share = await getShare(shareId);
  if (!share) notFound();
  const round = getRoundByDate(share.raceDate);
  if (!round) notFound();
  const { raceSettled, ...result } = share.result;
  const open = getOpenRound(nowMs());

  return (
    <div className={`${styles.shell} mx-auto max-w-5xl`}>
      <PicksCard
        heading="h1"
        round={toRoundSummary(round)}
        picks={share.picks}
        result={raceSettled || hasOutcome(result) ? result : null}
        breakdown={share.score?.breakdown ?? null}
        displayName={share.displayName}
        points={share.score?.points ?? null}
        rank={share.score?.rank ?? null}
        players={share.score?.players ?? null}
      />
      <section className={`${styles.panel} mt-8 flex flex-wrap items-end justify-between gap-6`}>
        <div className="min-w-0">
          <h2 className={styles.panelTitle}>Think you can do better?</h2>
          <p className="mt-3 max-w-prose leading-relaxed text-text-secondary">{open ? `The ${open.fullName} is next. Call pole, the podium and the fastest lap for free.` : "The season is over. The daily strategy calls carry on."}</p>
        </div>
        <Link href={open ? "/lockin" : "/lockin/daily"} className={styles.primary}>{open ? "Make your calls" : "Play today’s Pit Wall"}</Link>
      </section>
    </div>
  );
}
