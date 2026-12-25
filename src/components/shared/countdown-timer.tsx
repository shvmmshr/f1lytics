"use client";

import { useEffect, useState } from "react";
import {
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
} from "date-fns";
import { F1 } from "@/components/shared/broadcast";

interface CountdownTimerProps {
  targetDate: Date;
  label?: string;
}

export function CountdownTimer({ targetDate, label }: CountdownTimerProps) {
  // Render nothing time-sensitive until mounted so server HTML and the first client
  // render match (no zero-flash / hydration mismatch).
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setNow(new Date()));
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(interval);
    };
  }, []);

  // diff > 0 means the event is still in the future
  const diff = now ? targetDate.getTime() - now.getTime() : null;
  const isPast = diff !== null && diff <= 0;

  const days = now ? Math.max(0, differenceInDays(targetDate, now)) : null;
  const hours = now ? Math.max(0, differenceInHours(targetDate, now) % 24) : null;
  const minutes = now ? Math.max(0, differenceInMinutes(targetDate, now) % 60) : null;
  const seconds = now ? Math.max(0, differenceInSeconds(targetDate, now) % 60) : null;

  const renderLabel = label && (
    <p className="mb-3 text-sm text-text-secondary">{label}</p>
  );

  // Once the event has started, never show negative/zero counters — show a live state.
  if (isPast) {
    return (
      <div>
        {renderLabel}
        <p className="font-semibold" style={{ color: F1.red }}>Session in progress</p>
      </div>
    );
  }

  // `null` values (pre-mount) render as "--" placeholders to preserve layout.
  const blocks = [
    { value: days, label: "days" },
    { value: hours, label: "hours" },
    { value: minutes, label: "min" },
    { value: seconds, label: "sec" },
  ];

  return (
    <div>
      {renderLabel}
      <div className="flex" style={{ gap: 1, background: F1.line }}>
        {blocks.map((block) => (
          <div
            key={block.label}
            className="text-center flex-1"
            style={{ background: F1.bg, padding: "10px 14px" }}
          >
            <div
              className="font-display tabular-nums"
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: F1.fg,
                letterSpacing: "-0.02em",
                lineHeight: 1,
              }}
            >
              {block.value === null ? "--" : String(block.value).padStart(2, "0")}
            </div>
            <span className="mt-1.5 block text-xs text-text-secondary">{block.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
