"use client";

import { useRef } from "react";
import { useCountdownTick } from "@/hooks/use-countdown-tick";

const pad = (n: number) => String(n).padStart(2, "0");

/** Time to the race start as one line of text, written straight to the DOM. */
export function LightsOut({ startsAtMs }: { startsAtMs: number }) {
  const line = useRef<HTMLSpanElement>(null);
  useCountdownTick(startsAtMs, ({ d, h, m, s, done }) => {
    if (line.current) line.current.textContent = done ? "The race is on." : `Lights out in ${d > 0 ? `${d}d ${h}h ${pad(m)}m` : `${pad(h)}:${pad(m)}:${pad(s)}`}.`;
  });
  return <span ref={line} className="font-mono text-[0.9em] tabular-nums text-text-primary" />;
}
