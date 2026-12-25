import { useRef } from "react";
import { useCountdownTick, type CountdownRemaining } from "@/hooks/use-countdown-tick";

const pad = (value: number) => String(value).padStart(2, "0");

/** The headline's clock: days and minutes until race day, then down to the second. */
export const headlineClock = ({ d, h, m, s }: CountdownRemaining) => (d > 0 ? `${d}D ${pad(h)}:${pad(m)}` : `${pad(h)}:${pad(m)}:${pad(s)}`);
export const fullClock = ({ d, h, m, s }: CountdownRemaining) => `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s`;

/** Writes the time left straight to the page once a second, so nothing around it re-renders. */
export function Countdown({ target, format, placeholder }: { target: number | null; format: (left: CountdownRemaining) => string; placeholder: string }) {
  const text = useRef<HTMLSpanElement>(null);
  useCountdownTick(target, (left) => {
    const next = format(left);
    if (text.current && text.current.textContent !== next) text.current.textContent = next;
  });
  return <span ref={text}>{placeholder}</span>;
}
