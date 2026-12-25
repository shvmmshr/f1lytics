/** Original, simplified race-strategy puzzles. These are not real race outcomes. */
export interface StrategyCall {
  id: string;
  title: string;
  radio: string;
  facts: { label: string; value: string }[];
  options: [string, string, string];
  answer: number;
  explanation: string;
  /** The two times the answer compares, drawn once the call is made. */
  race: [{ label: string; seconds: number }, { label: string; seconds: number }];
}
export interface DailyChallenge { day: string; number: number; calls: StrategyCall[] }
const DAY = 86_400_000;
const EPOCH = Date.UTC(2026, 0, 1);

export function getDailyChallenge(now: number): DailyChallenge {
  const date = new Date(now);
  const day = date.toISOString().slice(0, 10);
  const index = Math.floor((Date.parse(`${day}T00:00:00Z`) - EPOCH) / DAY);
  const seed = ((index % 120) + 120) % 120;
  const pitLoss = 18 + seed % 5;
  const gap = pitLoss + (seed % 2 === 0 ? 3 : -2);
  const laps = 10 + seed % 8;
  const gain = seed % 3 + 1;
  const saving = laps * gain;
  const rivalGap = 2 + seed % 4;
  const undercutGain = rivalGap + (seed % 2 === 0 ? -1 : 1);
  const calls: StrategyCall[] = [
    {
      id: "pit-window", title: "Is the stop free?",
      radio: "You are P2. You need fresh tyres. Can you pit and still rejoin ahead of P3?",
      facts: [{ label: "Gap to P3", value: `${gap}s` }, { label: "Total pit loss", value: `${pitLoss}s` }, { label: "P3 strategy", value: "Staying out" }],
      options: ["Yes, still ahead", "No, behind P3", "Rejoin exactly level"],
      race: [{ label: "Gap to P3", seconds: gap }, { label: "Pit loss", seconds: pitLoss }],
      answer: gap > pitLoss ? 0 : 1,
      explanation: `Subtract the ${pitLoss}s stop from the ${gap}s gap. You rejoin ${Math.abs(gap - pitLoss)}s ${gap > pitLoss ? "ahead" : "behind"}. The pit-loss estimate includes entry, service and exit; both cars otherwise keep the same pace.`,
    },
    {
      id: "extra-stop", title: "One stop too many?",
      radio: "An extra stop buys a faster set of tyres. Which option has the lower total race time?",
      facts: [{ label: "Laps after stop", value: `${laps}` }, { label: "Fresh-tyre gain", value: `${gain}s / lap` }, { label: "Extra pit loss", value: `${pitLoss}s` }],
      options: ["Box for fresh tyres", "Stay out", "Both take the same time"],
      race: [{ label: "Time saved on fresh tyres", seconds: saving }, { label: "Pit loss", seconds: pitLoss }],
      answer: saving > pitLoss ? 0 : saving < pitLoss ? 1 : 2,
      explanation: `Fresh tyres save ${laps} × ${gain}s = ${saving}s. After the ${pitLoss}s stop, ${saving > pitLoss ? `pitting is ${saving - pitLoss}s faster` : saving < pitLoss ? `staying out is ${pitLoss - saving}s faster` : "both strategies take the same time"}. Assume a constant tyre advantage, a clear track and no further stops.`,
    },
    {
      id: "undercut", title: "Jump the rival?",
      radio: "You pit one lap before the car ahead. Will the undercut put you in front when they stop?",
      facts: [{ label: "Gap before stops", value: `${rivalGap}s` }, { label: "Time gained", value: `${undercutGain}s` }, { label: "Pit losses", value: "Equal" }],
      options: ["Yes, ahead", "No, still behind", "Exit side by side"],
      race: [{ label: "Time gained", seconds: undercutGain }, { label: "Gap to the car ahead", seconds: rivalGap }],
      answer: undercutGain > rivalGap ? 0 : 1,
      explanation: `The undercut gains ${undercutGain}s against a ${rivalGap}s deficit. You emerge ${Math.abs(undercutGain - rivalGap)}s ${undercutGain > rivalGap ? "ahead" : "behind"}. The stated gain already accounts for the out-lap; pit losses are equal and neither car meets traffic.`,
    },
  ];
  // Rotate both question and answer order so a fixed button pattern is not rewarded.
  const rotated = calls.map((call, i) => {
    const shift = (seed + i) % 3;
    return { ...call, options: [...call.options.slice(shift), ...call.options.slice(0, shift)] as StrategyCall["options"], answer: (call.answer - shift + 3) % 3 };
  });
  return { day, number: index + 1, calls: [...rotated.slice(seed % 3), ...rotated.slice(0, seed % 3)] };
}

export function dailyScore(challenge: DailyChallenge, choices: number[]): number {
  return challenge.calls.reduce((score, call, i) => score + (choices[i] === call.answer ? 1 : 0), 0);
}

/** Days with all three calls made. Untrusted storage; keeps about a year. */
export function readDailyDays(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? value.filter((day): day is string => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)).slice(-370) : [];
  } catch { return []; }
}

export interface DailyProgress { day: string; choices: number[] }
export function readDailyProgress(raw: string | null, day: string): DailyProgress {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (value && typeof value === "object" && "day" in value && value.day === day && "choices" in value && Array.isArray(value.choices) && value.choices.length <= 3 && value.choices.every((n) => Number.isInteger(n) && n >= 0 && n <= 2)) return { day, choices: value.choices };
  } catch { /* corrupted storage starts a new local game */ }
  return { day, choices: [] };
}

/** Consecutive completed UTC days, anchored to today or yesterday. Local, not ranked. */
export function dailyStreak(completedDays: string[], today: string): number {
  const completed = new Set(completedDays);
  let cursor = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(cursor)) return 0;
  if (!completed.has(today)) cursor -= DAY;
  let streak = 0;
  while (completed.has(new Date(cursor).toISOString().slice(0, 10))) { streak++; cursor -= DAY; }
  return streak;
}
