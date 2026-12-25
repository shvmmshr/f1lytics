"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCountdownTick } from "@/hooks/use-countdown-tick";
import { trackGameEvent } from "@/lib/analytics/events";
import type { BoardDriver } from "@/lib/lockin/board-data";
import { requestLockIn } from "@/lib/lockin/client-request";
import { assignDriver, decodeDraft, describeChoice, draftFromPicks, emptyDraft, isMarginInvalid, MARGIN_FORMAT, picksFromDraft, PICK_SLOTS, slotsFor, type Draft, type SlotKey } from "@/lib/lockin/draft";
import { createDraftStorage } from "@/lib/lockin/draft-storage";
import type { RoundSummary } from "@/lib/lockin/rounds";
import { maxPoints, POINTS, type Picks } from "@/lib/lockin/scoring";
import { Grid } from "@/components/shared/broadcast";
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
/** The timing-screen code of each slot. */
const SLOT_CODE: Record<SlotKey, string> = { p1: "P1", p2: "P2", p3: "P3", pole: "Pole", fastestLap: "FL", sprintWinner: "Sprint" };
const BOARD_STATE = { open: "Open for calls", practice: "Practice card, not entered", saved: "Locked in", closed: "Calls closed" } as const;
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A different round, line-up or player starts a fresh editing session. The saved card is left out
 * on purpose: saving refreshes the page, and a remount then would drop keyboard focus.
 */
export function PickBoard(props: PickBoardProps) {
  return <PickBoardSession key={`${props.round.raceDate}:${props.drivers.map((d) => d.id).join(",")}:${props.signedIn}`} {...props} />;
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
  const [choice, setChoice] = useState("");
  const [status, setStatus] = useState<Status>({ kind: initialPicks ? "saved" : "idle" });
  const countdown = useRef<HTMLElement>(null);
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
  const marginInvalid = isMarginInvalid(draft.marginSeconds);
  const activeSlot = PICK_SLOTS.find(({ key }) => key === active) ?? PICK_SLOTS[0];

  const choose = (driverId: string) => {
    if (busy) return;
    if (filled === 0) trackGameEvent("picks_started", practice ? "practice" : "race");
    const next = assignDriver(draft, active, driverId);
    setDraft(next);
    setStatus({ kind: "idle" });
    const driver = byId.get(driverId);
    if (driver) setChoice(describeChoice(draft, next, active, `${driver.firstName} ${driver.lastName}`, round.isSprint));
    const following = slots.find(({ key }) => !next[key]);
    if (following) setActive(following.key);
    else if (!next.marginSeconds || isMarginInvalid(next.marginSeconds)) margin.current?.focus();
  };

  const submit = async () => {
    if (!picks || busy || status.kind === "saved" || submitting.current) return;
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
    // The name starts with the words on the button, in the order shown, so voice control can use them.
    const chosen = driver?.lastName ?? "Choose";
    const name = key === "p1" || key === "p2" || key === "p3" ? `P${STEP_NUMBER[key]} ${chosen}, ${slot.points} pts. ${slot.label}` : `${slot.label} ${chosen}, ${slot.points} pts`;
    return { slot, driver, props: {
      type: "button" as const,
      onClick: () => setActive(key),
      disabled: busy,
      "aria-current": active === key,
      "aria-label": `${name}. ${slot.hint}`,
      style: { "--team": driver?.color ?? "#3f3f46" } as React.CSSProperties,
    } };
  };

  /** Where each driver already sits on the card, shown in the chooser. */
  const calledAs = new Map<string, string[]>();
  for (const { key } of slots) {
    const id = draft[key];
    if (id) calledAs.set(id, [...(calledAs.get(id) ?? []), SLOT_CODE[key]]);
  }
  const tone = locked ? "closed" : practice ? "practice" : status.kind === "saved" ? "saved" : "open";

  const help = status.kind === "error" ? status.message
    : locked ? "Calls are closed. Only cards saved before the deadline count."
    : status.kind === "saved" ? practice ? "Card kept on this device. Practice cards are not entered or scored." : "Saved. You can change it until the deadline."
    : marginInvalid ? MARGIN_FORMAT
    : filled < slots.length ? `${slots.length - filled} ${slots.length - filled === 1 ? "call" : "calls"} to go.`
    : picks ? "Your card is complete." : "Add the winning margin in seconds, for example 5.25.";
  const announcement = locked || status.kind === "error" || status.kind === "saved" ? help
    : status.kind === "saving" ? "Saving" : `${choice} ${marginInvalid ? MARGIN_FORMAT : ""}`.trim();
  const action = locked ? "Calls closed" : status.kind === "saving" ? "Saving" : status.kind === "saved" ? "Locked in" : practice ? "Lock in practice card" : signedIn ? "Lock in my calls" : "Sign in to lock in";

  return (
    <div id="pick-board" className={styles.board} data-locked={status.kind === "saved"}>
      <div className={styles.bar}>
        <span className={styles.barState} data-tone={tone}>{BOARD_STATE[tone]}</span>
        <span aria-hidden>Card <b>{filled}/{slots.length}</b></span>
        <span>Deadline <b ref={countdown}>--</b></span>
      </div>
      <section className={styles.stage} aria-label="Your calls">
        <Grid opacity={0.35} />
        <div className={styles.podium}>
          {PODIUM_ORDER.map((key) => {
            const { slot, driver, props } = slotButton(key);
            return (
              <button key={key} {...props} className={styles.step} data-step={key}>
                <span className={styles.figure}>
                  {driver && <Image key={driver.id} src={driver.image} alt="" width={300} height={862} sizes="(min-width: 1024px) 220px, 32vw" />}
                </span>
                <span className={styles.block}>
                  <b>{SLOT_CODE[key]}</b>
                  <span className={styles.slotName} data-empty={!driver}>{driver?.lastName ?? "Choose"}</span>
                  <em className={styles.chip}>{slot.points} pts</em>
                </span>
              </button>
            );
          })}
        </div>
        <div className={styles.extras}>
          {slots.filter(({ key }) => !(key in STEP_NUMBER)).map(({ key, label, points }) => {
            const { driver, props } = slotButton(key);
            return (
              <button key={key} {...props} className={styles.extra} data-slot={key}>
                <span className={styles.slotLabel}>{label}</span>
                <strong key={driver?.id} data-empty={!driver}>{driver?.lastName ?? "Choose"}</strong>
                <em className={styles.chip}>{points} pts</em>
              </button>
            );
          })}
          <label className={styles.margin} data-invalid={marginInvalid}>
            <span className={styles.slotLabel}><span className="sr-only">Winning </span>Margin</span>
            <em className={styles.chip} aria-hidden>Tie break</em>
            <span className={styles.marginField}>
              <input ref={margin} type="text" inputMode="decimal" autoComplete="off" maxLength={7} placeholder="0.000" disabled={busy} value={draft.marginSeconds} onChange={(event) => { setDraft({ ...draft, marginSeconds: event.target.value }); setChoice(""); setStatus({ kind: "idle" }); }} aria-invalid={marginInvalid} aria-describedby="margin-format" />
              sec
            </span>
          </label>
          <p id="margin-format" className="sr-only">{MARGIN_FORMAT}</p>
        </div>
      </section>

      <section className={styles.picker} aria-label="Choose a driver">
        <div className={styles.pickerHead}>
          <h2 id="slot-heading">{activeSlot.label}</h2>
          <p>{activeSlot.hint}. {activeSlot.points} points.</p>
        </div>
        <div className={styles.pickerBody}>
          {lineupChanged && <p className={styles.notice} role="status">The entry list changed, so some of your calls were cleared. Your saved card stays as it was until you lock in again.</p>}
          <div className={styles.drivers} role="group" aria-labelledby="slot-heading">
            {drivers.map((driver) => {
              const called = calledAs.get(driver.id);
              return (
                <button key={driver.id} type="button" className={styles.driver} style={{ "--team": driver.color } as React.CSSProperties} disabled={busy} aria-pressed={draft[active] === driver.id} aria-label={`${driver.number} ${driver.lastName}, ${driver.teamName}`} onClick={() => choose(driver.id)}>
                  <small>{driver.number}</small>
                  <span className={styles.driverName}>{driver.lastName}</span>
                  <span className={styles.driverMeta} data-called={called !== undefined}>{called ? called.join(" · ") : driver.teamName}</span>
                </button>
              );
            })}
          </div>
          <div className={styles.finish}>
            <span className={styles.lights} aria-hidden>{[0, 1, 2, 3, 4].map((i) => <i key={i} data-on={status.kind !== "saved" && filled / slots.length >= (i + 1) / 5} />)}</span>
            <button type="button" className={styles.primary} onClick={submit} disabled={!picks} aria-disabled={busy || status.kind === "saved"}>{action}</button>
            <p className={styles.help}>{help}</p>
            <p className="sr-only" role="status">{announcement}</p>
          </div>
          <p className={styles.small}>
            Calls close when {round.isSprint ? "sprint qualifying" : "qualifying"} starts. {maxPoints(round.isSprint)} points available, including {POINTS.podiumPerfect} for a perfect podium. The margin only breaks ties.{" "}
            <a href={`/api/lockin/calendar?round=${round.raceDate}`} className="underline underline-offset-4 hover:text-text-primary">Add the deadline to your calendar</a>
          </p>
          {status.kind === "saved" && (
            <div className={styles.receipt}>
              {shareId && !practice
                ? <ShareActions url={`https://f1lytics.com/lockin/c/${shareId}`} text={`My ${round.fullName} calls are in.`} />
                : <p>Next, try three strategy calls on <Link href="/lockin/daily">today’s Pit Wall</Link>.</p>}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
