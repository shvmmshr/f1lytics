"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCountdownTick } from "@/hooks/use-countdown-tick";
import { trackGameEvent } from "@/lib/analytics/events";
import type { BoardDriver } from "@/lib/lockin/board-data";
import { requestLockIn } from "@/lib/lockin/client-request";
import { assignDriver, decodeDraft, draftFromPicks, emptyDraft, picksFromDraft, PICK_SLOTS, slotsFor, type Draft, type SlotKey } from "@/lib/lockin/draft";
import { createDraftStorage } from "@/lib/lockin/draft-storage";
import type { RoundSummary } from "@/lib/lockin/rounds";
import { maxPoints, POINTS, type Picks } from "@/lib/lockin/scoring";
import { ShareActions } from "./share-actions";
import styles from "./game.module.css";

interface PickBoardProps {
  round: RoundSummary;
  drivers: BoardDriver[];
  initialPicks: Picks | null;
  initialShareId?: string | null;
  signedIn: boolean;
  /** Where a signed-out player goes to sign in, returning here afterwards. */
  signInHref: string;
  /** Accounts are closed: the card stays on this device and never enters a competition. */
  practice?: boolean;
}

type Status = { kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string };

const PODIUM_ORDER = ["p2", "p1", "p3"] as const;
const STEP_NUMBER = { p1: 1, p2: 2, p3: 3 } as const;
const pad = (n: number) => String(n).padStart(2, "0");

/** A different round, line-up or saved card starts a fresh editing session. */
export function PickBoard(props: PickBoardProps) {
  return <PickBoardSession key={`${props.round.raceDate}:${props.drivers.map((d) => d.id).join(",")}:${JSON.stringify(props.initialPicks)}`} {...props} />;
}

function PickBoardSession({ round, drivers, initialPicks, initialShareId = null, signedIn, signInHref, practice = false }: PickBoardProps) {
  const router = useRouter();
  const eligible = useMemo(() => new Set(drivers.map((driver) => driver.id)), [drivers]);
  const byId = useMemo(() => new Map(drivers.map((driver) => [driver.id, driver])), [drivers]);
  const slots = slotsFor(round.isSprint);
  const [draft, setDraft] = useState<Draft>(() => initialPicks ? draftFromPicks(initialPicks, eligible) : emptyDraft());
  const [active, setActive] = useState<SlotKey>("p1");
  const [locked, setLocked] = useState(false);
  const [shareId, setShareId] = useState(initialShareId);
  const [status, setStatus] = useState<Status>({ kind: initialPicks ? "saved" : "idle" });
  const countdown = useRef<HTMLSpanElement>(null);
  const margin = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const lineupChanged = initialPicks !== null && PICK_SLOTS.some(({ key }) => { const id = initialPicks[key]; return id !== null && !eligible.has(id); });

  const storage = useMemo(
    () => createDraftStorage<Draft>(`${practice ? "lockin-practice" : "lockin-draft"}-${round.raceDate}`, (raw) => decodeDraft(raw, round.isSprint, eligible)),
    [practice, round.raceDate, round.isSprint, eligible],
  );
  // Read before the first write, or a blank board would replace the stored one.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const stored = storage.restore(initialPicks !== null);
      if (!stored) return;
      setDraft(stored);
      setActive(slotsFor(round.isSprint).find(({ key }) => !stored[key])?.key ?? "p1");
    });
    return () => cancelAnimationFrame(frame);
  }, [initialPicks, round.isSprint, storage]);
  useEffect(() => { storage.persist(draft); }, [draft, storage]);

  useCountdownTick(round.lockAtMs, ({ d, h, m, s, done }) => {
    if (countdown.current) countdown.current.textContent = done ? "closed" : d > 0 ? `${d}d ${h}h ${pad(m)}m` : `${pad(h)}:${pad(m)}:${pad(s)}`;
    if (done) setLocked(true);
  });

  const picks = picksFromDraft(draft, round.isSprint, eligible);
  const filled = slots.filter(({ key }) => draft[key]).length;
  const busy = locked || status.kind === "saving";
  const activeSlot = PICK_SLOTS.find(({ key }) => key === active) ?? PICK_SLOTS[0];

  const choose = (driverId: string) => {
    if (busy) return;
    if (filled === 0) trackGameEvent("picks_started", practice ? "practice" : "race");
    const next = assignDriver(draft, active, driverId);
    setDraft(next);
    setStatus({ kind: "idle" });
    const following = slots.find(({ key }) => !next[key]);
    if (following) setActive(following.key);
    else if (!next.marginSeconds) margin.current?.focus();
  };

  const submit = async () => {
    if (!picks || busy || submitting.current) return;
    if (Date.now() >= round.lockAtMs) { setLocked(true); return; }
    if (practice) { setStatus({ kind: "saved" }); trackGameEvent("picks_saved", "practice"); return; }
    if (!signedIn) { router.push(signInHref); return; }
    submitting.current = true;
    setStatus({ kind: "saving" });
    const response = await requestLockIn<{ shareId?: string }>("/api/lockin/picks", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ raceDate: round.raceDate, picks }),
    }, "Your calls were not saved. Try again.");
    submitting.current = false;
    if (!response.ok) { setStatus({ kind: "error", message: response.error }); return; }
    setShareId(response.data?.shareId ?? null);
    setStatus({ kind: "saved" });
    trackGameEvent("picks_saved", "race");
    router.refresh();
  };

  const slotButton = (key: SlotKey) => {
    const slot = PICK_SLOTS.find((candidate) => candidate.key === key) ?? PICK_SLOTS[0];
    const driver = byId.get(draft[key] ?? "");
    return { slot, driver, props: {
      type: "button" as const,
      onClick: () => setActive(key),
      disabled: busy,
      "aria-pressed": active === key,
      "aria-label": `${slot.label}: ${driver ? `${driver.firstName} ${driver.lastName}` : "no driver yet"}. ${slot.hint}, ${slot.points} points`,
      style: { "--team": driver?.color ?? "#3f3f46" } as React.CSSProperties,
    } };
  };

  const help = status.kind === "error" ? status.message
    : locked ? "Calls are closed. Only cards saved before the deadline count."
    : status.kind === "saved" ? practice ? "Card kept on this device. Practice cards are not entered or scored." : "Saved. You can change it until the deadline."
    : filled < slots.length ? `${slots.length - filled} ${slots.length - filled === 1 ? "call" : "calls"} to go.`
    : picks ? "Your card is complete." : "Add the winning margin in seconds, for example 5.25.";
  const action = locked ? "Calls closed" : status.kind === "saving" ? "Saving" : status.kind === "saved" ? "Locked in" : practice ? "Lock in practice card" : signedIn ? "Lock in my calls" : "Sign in to lock in";

  return (
    <div id="pick-board" className={styles.board} data-locked={status.kind === "saved"}>
      <section className={styles.stage} aria-label="Your calls">
        <div className={styles.podium}>
          {PODIUM_ORDER.map((key) => {
            const { driver, props } = slotButton(key);
            return (
              <button key={key} {...props} className={styles.step} data-step={key}>
                <span className={styles.figure}>
                  {driver && <Image key={driver.id} src={driver.image} alt="" width={300} height={862} sizes="(min-width: 1024px) 220px, 32vw" />}
                </span>
                <span className={styles.block}>
                  <b>{STEP_NUMBER[key]}</b>
                  <span>{driver?.lastName ?? "Choose"}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className={styles.extras}>
          {slots.filter(({ key }) => !(key in STEP_NUMBER)).map(({ key, label }) => {
            const { driver, props } = slotButton(key);
            return (
              <button key={key} {...props} className={styles.extra}>
                <span>{label}</span>
                <strong key={driver?.id}>{driver?.lastName ?? "Choose"}</strong>
              </button>
            );
          })}
          <label className={styles.margin}>
            <span>Winning margin</span>
            <span className="flex items-baseline gap-2">
              <input ref={margin} type="text" inputMode="decimal" autoComplete="off" maxLength={7} placeholder="0.000" disabled={busy} value={draft.marginSeconds} onChange={(event) => { setDraft({ ...draft, marginSeconds: event.target.value }); setStatus({ kind: "idle" }); }} aria-describedby="margin-help" />
              sec
            </span>
          </label>
        </div>
      </section>

      <section className={styles.picker} aria-label="Choose a driver">
        <div className={styles.pickerHead}>
          <h2>{activeSlot.label}</h2>
          <p>{activeSlot.hint}. {activeSlot.points} points.</p>
        </div>
        {lineupChanged && <p className={styles.notice} role="status">The entry list changed, so some of your calls were cleared. Your saved card stays as it was until you lock in again.</p>}
        <div className={styles.drivers}>
          {drivers.map((driver) => (
            <button key={driver.id} type="button" className={styles.driver} style={{ "--team": driver.color } as React.CSSProperties} disabled={busy} aria-pressed={draft[active] === driver.id} aria-label={`${driver.firstName} ${driver.lastName}, ${driver.teamName}`} onClick={() => choose(driver.id)}>
              <small>{driver.number}</small>{driver.lastName}
            </button>
          ))}
        </div>
        <div className={styles.finish}>
          <span className={styles.lights} aria-hidden>{[0, 1, 2, 3, 4].map((i) => <i key={i} data-on={status.kind !== "saved" && filled / slots.length >= (i + 1) / 5} />)}</span>
          <button type="button" className={styles.primary} onClick={submit} disabled={!picks || busy || status.kind === "saved"}>{action}</button>
          <p className={styles.help} aria-live="polite">{help}</p>
        </div>
        <p id="margin-help" className={styles.small}>
          Calls close in <span ref={countdown} className="tabular-nums text-text-primary">--</span>, when {round.isSprint ? "sprint qualifying" : "qualifying"} starts. {maxPoints(round.isSprint)} points available, including {POINTS.podiumPerfect} for a perfect podium. The margin only breaks ties.{" "}
          <a href={`/api/lockin/calendar?round=${round.raceDate}`} className="underline underline-offset-4 hover:text-text-primary">Add the deadline to your calendar</a>
        </p>
        {status.kind === "saved" && (
          <div className={styles.receipt}>
            {shareId && !practice
              ? <ShareActions url={`https://f1lytics.com/lockin/c/${shareId}`} text={`My ${round.fullName} calls are in.`} />
              : <p>Next, try three strategy calls on <Link href="/lockin/daily">today’s Pit Wall</Link>.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
