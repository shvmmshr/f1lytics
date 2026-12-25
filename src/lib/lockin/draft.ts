import { MARGIN_MAX_MS } from "./limits";
import { POINTS, type Picks } from "./scoring";

export const PICK_SLOTS = [
  { key: "p1", label: "Winner", hint: "First across the line", points: POINTS.podiumExact },
  { key: "p2", label: "Second", hint: "Second in the Grand Prix", points: POINTS.podiumExact },
  { key: "p3", label: "Third", hint: "Third in the Grand Prix", points: POINTS.podiumExact },
  { key: "pole", label: "Pole", hint: "Fastest in Grand Prix qualifying", points: POINTS.pole },
  { key: "fastestLap", label: "Fastest lap", hint: "Fastest lap of the Grand Prix", points: POINTS.fastestLap },
  { key: "sprintWinner", label: "Sprint winner", hint: "First in the sprint race", points: POINTS.sprintWinner },
] as const;

export type SlotKey = (typeof PICK_SLOTS)[number]["key"];
export type Draft = Record<SlotKey, string | null> & { marginSeconds: string };
type Eligible = ReadonlySet<string>;

const PODIUM = ["p1", "p2", "p3"] as const;
const isPodium = (slot: SlotKey): slot is (typeof PODIUM)[number] => PODIUM.some((key) => key === slot);

export function slotsFor(isSprint: boolean) {
  return PICK_SLOTS.filter((slot) => slot.key !== "sprintWinner" || isSprint);
}

export function emptyDraft(): Draft {
  return { pole: null, p1: null, p2: null, p3: null, fastestLap: null, sprintWinner: null, marginSeconds: "" };
}

/** Saved picks may name a driver who has since left the entry list; those slots reopen. */
export function draftFromPicks(picks: Picks, eligible: Eligible): Draft {
  const draft = emptyDraft();
  for (const { key } of PICK_SLOTS) {
    const id = picks[key];
    if (id && eligible.has(id)) draft[key] = id;
  }
  draft.marginSeconds = (picks.marginMs / 1000).toFixed(3);
  return draft;
}

/** Storage is untrusted: recover valid calls, drop everything else. Null when nothing survived. */
export function decodeDraft(raw: string, isSprint: boolean, eligible: Eligible): Draft | null {
  if (raw.length > 4096) return null;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const saved = new Map<string, unknown>(Object.entries(value));
  let draft = emptyDraft();
  for (const { key } of slotsFor(isSprint)) {
    const id = saved.get(key);
    if (typeof id !== "string" || !eligible.has(id)) continue;
    if (isPodium(key) && PODIUM.some((step) => draft[step] === id)) continue;
    draft = { ...draft, [key]: id };
  }
  const margin = saved.get("marginSeconds");
  if (typeof margin === "string" && margin.length <= 12) draft.marginSeconds = margin;
  return draft.marginSeconds || PICK_SLOTS.some(({ key }) => draft[key]) ? draft : null;
}

/** A driver holds one podium step at most; moving them clears the step they left. */
export function assignDriver(draft: Draft, slot: SlotKey, driverId: string): Draft {
  const next = { ...draft, [slot]: driverId };
  if (isPodium(slot)) for (const step of PODIUM) if (step !== slot && next[step] === driverId) next[step] = null;
  return next;
}

/** Null until every call is made. An empty margin is unfinished, never a zero-second prediction. */
export function picksFromDraft(draft: Draft, isSprint: boolean, eligible: Eligible): Picks | null {
  if (!/^\d{1,3}(?:\.\d{1,3})?$/.test(draft.marginSeconds.trim())) return null;
  const marginMs = Math.round(Number(draft.marginSeconds) * 1000);
  const { pole, p1, p2, p3, fastestLap, sprintWinner } = draft;
  if (marginMs > MARGIN_MAX_MS || !pole || !p1 || !p2 || !p3 || !fastestLap) return null;
  if ([pole, p1, p2, p3, fastestLap].some((id) => !eligible.has(id)) || new Set([p1, p2, p3]).size !== 3) return null;
  if (!isSprint) return { pole, p1, p2, p3, fastestLap, marginMs, sprintWinner: null };
  return sprintWinner && eligible.has(sprintWinner) ? { pole, p1, p2, p3, fastestLap, marginMs, sprintWinner } : null;
}
