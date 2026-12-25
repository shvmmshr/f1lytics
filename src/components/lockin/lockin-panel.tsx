"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { RoundState, RoundSummary } from "@/lib/lockin/rounds";
import type { Breakdown, Picks } from "@/lib/lockin/scoring";
import styles from "./game.module.css";

interface Summary {
  round: RoundSummary;
  state: RoundState;
  players: number;
  me: { picks: Picks | null; score: { points: number; rank: number | null; players: number | null; breakdown: Breakdown } | null } | null;
}

/**
 * Race-page island: the page stays static; this fetches the round summary
 * after mount and renders nothing at all when Lock In is switched off.
 */
export function LockInPanel({ raceDate, slug }: { raceDate: string; slug: string }) {
  const [summary, setSummary] = useState<Summary | null | "off">(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/lockin/summary?round=${raceDate}`)
      .then(async (res) => {
        if (res.status === 503 || res.status === 404) return "off" as const;
        if (!res.ok) return null;
        return (await res.json()) as Summary;
      })
      .then((s) => {
        if (!cancelled) setSummary(s);
      })
      .catch(() => {
        if (!cancelled) setSummary("off");
      });
    return () => {
      cancelled = true;
    };
  }, [raceDate]);

  if (summary === null || summary === "off") return null;
  const { round, state, players, me } = summary;
  const deadline = round.isSprint ? "sprint qualifying" : "qualifying";
  const headline = me?.score ? `You scored ${me.score.points}${me.score.rank && me.score.players ? `, finishing ${me.score.rank} of ${me.score.players}` : " so far"}`
    : me?.picks ? (state === "open" ? "Your calls are in" : "Your calls are locked")
    : state === "open" ? "Call the podium"
    : state === "upcoming" ? "Calls open soon"
    : state === "settled" ? "See who called it" : "Calls are closed";
  const detail = state === "open" ? (me?.picks ? `Change them until ${deadline}.` : `Lock In closes when ${deadline} starts.`)
    : state === "settling" ? "Waiting for the official result."
    : players > 0 ? `${players} ${players === 1 ? "player" : "players"} locked in.` : "Lock In, our free predictions game.";

  return (
    <Link href={`/lockin/${slug}`} className={styles.leagueRow}>
      <span className={styles.tag}>Lock In · Free predictions</span>
      <strong>{headline}</strong>
      <span className={styles.panelDetail}>{detail} <span aria-hidden>→</span></span>
    </Link>
  );
}
