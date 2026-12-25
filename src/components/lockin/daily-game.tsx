"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { trackGameEvent } from "@/lib/analytics/events";
import { dailyScore, dailyStreak, readDailyDays, readDailyProgress, type DailyChallenge, type StrategyCall } from "@/lib/lockin/daily";
import { ShareActions } from "./share-actions";
import styles from "./game.module.css";

const DAY_MS = 86_400_000;
const DAYS_KEY = "lockin-daily-days-v1";
const utcDay = () => new Date().toISOString().slice(0, 10);
const OPTION_KEYS = ["A", "B", "C"] as const;
const VERDICT = ["Tough day on the wall", "One right call", "Two out of three", "A perfect wall"] as const;

/** Every puzzle is one time against another; drawing both makes the answer obvious. */
function TimeRace({ race }: { race: StrategyCall["race"] }) {
  const longest = Math.max(...race.map((lane) => lane.seconds));
  return (
    <div className={styles.race}>
      {race.map((lane) => (
        <div key={lane.label} className={styles.lane}><span>{lane.label}<b className="tabular-nums text-text-primary">{lane.seconds}s</b></span><i style={{ width: `${(lane.seconds / longest) * 100}%` }} /></div>
      ))}
    </div>
  );
}

export function DailyGame({ challenge }: { challenge: DailyChallenge }) {
  const router = useRouter();
  const total = challenge.calls.length;
  const [choices, setChoices] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [ready, setReady] = useState(false);
  const [days, setDays] = useState<string[]>([]);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [expired, setExpired] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const key = `lockin-daily-v1-${challenge.day}`;

  useEffect(() => {
    const check = () => { if (utcDay() !== challenge.day) setExpired(true); };
    const timer = setTimeout(check, Math.max(0, Date.parse(`${challenge.day}T00:00:00Z`) + DAY_MS - Date.now()) + 100);
    document.addEventListener("visibilitychange", check);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", check); };
  }, [challenge.day]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        setChoices(readDailyProgress(localStorage.getItem(key), challenge.day).choices);
        setDays(readDailyDays(localStorage.getItem(DAYS_KEY)));
      } catch { setStorageAvailable(false); }
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [challenge.day, key]);

  const answer = (index: number) => {
    if (!ready || revealed || choices.length >= total) return;
    if (utcDay() !== challenge.day) { setExpired(true); return; }
    const next = [...choices, index];
    if (next.length === 1) trackGameEvent("daily_started", "daily");
    setChoices(next);
    setRevealed(true);
    const finished = next.length === total;
    const played = finished ? [...new Set([...days, challenge.day])].sort() : days;
    if (finished) { trackGameEvent("daily_completed", "daily"); setDays(played); }
    try {
      localStorage.setItem(key, JSON.stringify({ day: challenge.day, choices: next }));
      if (finished) localStorage.setItem(DAYS_KEY, JSON.stringify(played));
    } catch { setStorageAvailable(false); }
  };
  const advance = () => { setRevealed(false); heading.current?.focus(); };

  const done = choices.length === total && !revealed;
  const index = Math.min(total - 1, revealed ? choices.length - 1 : choices.length);
  const call = challenge.calls[index];
  const score = dailyScore(challenge, choices);
  const streak = dailyStreak(days, challenge.day);

  return (
    <>
      {expired && <p className={styles.notice} role="status">There is a new set of calls. <button type="button" onClick={() => router.refresh()} className="min-h-11 underline underline-offset-4">Load today’s</button></p>}
      <section className={styles.call} aria-label="Today’s strategy calls">
        <div className={styles.bar}>
          <span className={styles.barState}>Pit Wall {challenge.number}</span>
          <span aria-hidden>{done ? "Debrief" : <>Call <b>{index + 1}/{total}</b></>}</span>
          <div className={styles.progress} role="img" aria-label={`${choices.length} of ${total} answered`}>
            {challenge.calls.map((item, i) => <i key={item.id} data-state={i < choices.length ? (choices[i] === item.answer ? "right" : "wrong") : i === index ? "now" : "next"} />)}
          </div>
        </div>
        <div className={styles.callBody}>
        <div>
          <p className={styles.label}>{done ? "Result" : "Situation"}</p>
          <h2 ref={heading} tabIndex={-1} className={`${styles.callTitle} mt-2`}>{done ? VERDICT[score] : call.title}</h2>
          {done ? (
            <>
              <p className={styles.score} aria-label={`${score} of ${total} correct`}>{score}/{total}</p>
              <p className={styles.lede}>{storageAvailable ? `Your streak is ${streak} ${streak === 1 ? "day" : "days"}. The next set arrives at midnight UTC.` : "Your browser is blocking storage, so this result will not be kept."}</p>
            </>
          ) : (
            <>
              <p className={styles.radio}><span className={styles.label}>Team radio</span><span>{call.radio}</span></p>
              <dl className={styles.facts}>{call.facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
            </>
          )}
        </div>
        {done ? (
          <div>
            <ShareActions url="https://f1lytics.com/lockin/daily" text={`Pit Wall ${challenge.number}: ${score} out of ${total}. Can you beat it?`} />
            <div className={styles.debrief}>{challenge.calls.map((item) => <div key={item.id}><h3>{item.title}</h3><p className={`${styles.small} mt-1`}>{item.explanation}</p></div>)}</div>
            <Link href="/lockin" className={`${styles.primary} mt-6`}>Call the next race</Link>
          </div>
        ) : (
          <div>
            <p className={styles.label}>Your call</p>
            <div className={styles.options}>
              {call.options.map((option, i) => (
                <button key={`${call.id}-${option}`} type="button" onClick={() => answer(i)} disabled={!ready || revealed || expired} className={styles.option} data-result={revealed ? (i === call.answer ? "right" : i === choices[index] ? "wrong" : undefined) : undefined}><i aria-hidden>{OPTION_KEYS[i]}</i><span>{option}</span></button>
              ))}
            </div>
            {revealed && (
              <div className={styles.verdict} role="status">
                <p>{choices[index] === call.answer ? "Right call." : `Not this time. The answer is “${call.options[call.answer]}”.`}</p>
                <TimeRace race={call.race} />
                <p className={`${styles.small} mt-4`}>{call.explanation}</p>
                <button type="button" onClick={advance} className={`${styles.primary} mt-5`}>{choices.length === total ? "See my score" : "Next call"}</button>
              </div>
            )}
          </div>
        )}
        </div>
      </section>
    </>
  );
}
