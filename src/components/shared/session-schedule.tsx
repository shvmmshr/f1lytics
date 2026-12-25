"use client";

import { useEffect, useMemo, useState } from "react";
import type { WeekendSchedule } from "@/lib/constants/sessions";
import { F1, Mono } from "@/components/shared/broadcast";

/**
 * Race-weekend session times (FP1 → Race) rendered in the viewer's timezone.
 *
 * Detects the local zone via Intl on mount (times show "--:--" server-side so
 * the HTML never disagrees with the client), and offers a picker over the full
 * IANA zone list. The chosen zone persists in localStorage and syncs across
 * every instance on the page via a custom window event.
 */

const TZ_STORAGE_KEY = "f1lytics-timezone";
const TZ_CHANGE_EVENT = "f1lytics:timezone-change";

/** Curated zones surfaced at the top of the picker; the full list follows. */
const POPULAR_ZONES = [
  "America/Los_Angeles",
  "America/New_York",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Madrid",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Kuala_Lumpur",
  "Asia/Singapore",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Australia/Melbourne",
];

function allTimezones(): string[] {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return POPULAR_ZONES;
  }
}

/** Browsers still report some legacy IANA names; show the modern city. */
const CITY_ALIASES: Record<string, string> = {
  Calcutta: "Kolkata",
  Saigon: "Ho Chi Minh",
  Katmandu: "Kathmandu",
};

/** "Asia/Kolkata" → "Kolkata, Asia" */
function zoneName(zone: string): string {
  const parts = zone.split("/");
  const rawCity = (parts[parts.length - 1] ?? zone).replaceAll("_", " ");
  const city = CITY_ALIASES[rawCity] ?? rawCity;
  const region = parts.length > 1 ? parts[0].replaceAll("_", " ") : "";
  return `${city}${region ? `, ${region}` : ""}`;
}

/** "Asia/Kolkata" → "Kolkata, Asia (GMT+5:30)". Builds a formatter, so never call it for the full zone list. */
function zoneLabel(zone: string, when: Date): string {
  let offset = "";
  try {
    offset =
      new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        timeZoneName: "shortOffset",
      })
        .formatToParts(when)
        .find((p) => p.type === "timeZoneName")?.value ?? "";
  } catch {
    /* unknown zone */
  }
  return `${zoneName(zone)}${offset ? ` (${offset})` : ""}`;
}

function useTimezone() {
  // null until mounted — the server can't know the visitor's zone.
  const [zone, setZone] = useState<string | null>(null);

  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    let preferred = detected;
    try {
      const stored = localStorage.getItem(TZ_STORAGE_KEY);
      if (stored) {
        new Intl.DateTimeFormat("en-US", { timeZone: stored });
        preferred = stored;
      }
    } catch { /* Storage may be blocked, or an old saved zone may be invalid. */ }
    const raf = requestAnimationFrame(() => setZone(preferred));

    const onChange = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      if (next) setZone(next);
    };
    window.addEventListener(TZ_CHANGE_EVENT, onChange);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener(TZ_CHANGE_EVENT, onChange);
    };
  }, []);

  const select = (next: string) => {
    if (next === "auto") {
      try { localStorage.removeItem(TZ_STORAGE_KEY); } catch { /* Use session-only preference. */ }
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      setZone(detected);
      window.dispatchEvent(new CustomEvent(TZ_CHANGE_EVENT, { detail: detected }));
    } else {
      try { localStorage.setItem(TZ_STORAGE_KEY, next); } catch { /* Use session-only preference. */ }
      setZone(next);
      window.dispatchEvent(new CustomEvent(TZ_CHANGE_EVENT, { detail: next }));
    }
  };

  return { zone, select };
}

const SESSION_ORDER: { key: keyof WeekendSchedule; label: string; short: string }[] = [
  { key: "fp1", label: "PRACTICE 1", short: "FP1" },
  { key: "fp2", label: "PRACTICE 2", short: "FP2" },
  { key: "fp3", label: "PRACTICE 3", short: "FP3" },
  { key: "sprintQualifying", label: "SPRINT QUALI", short: "SQ" },
  { key: "sprint", label: "SPRINT", short: "SPR" },
  { key: "qualifying", label: "QUALIFYING", short: "QUAL" },
  { key: "race", label: "RACE", short: "RACE" },
];

/** Shared timezone dropdown, used by both the full and compact layouts. */
function TimezoneSelect({
  zone,
  zones,
  onSelect,
  compact = false,
}: {
  zone: string | null;
  zones: { sample: Date; popular: string[]; rest: string[] };
  onSelect: (next: string) => void;
  compact?: boolean;
}) {
  // Labels depend on the weekend and selected zone, not the minute ticker.
  const labels = useMemo(() => ({
    selected: zone ? zoneLabel(zone, zones.sample) : "",
    popular: zones.popular.map((value) => ({ value, label: zoneLabel(value, zones.sample) })),
    rest: zones.rest.map((value) => ({ value, label: zoneName(value) })),
  }), [zone, zones]);
  return (
    <select
      aria-label="Timezone for session times"
      value={zone ?? ""}
      onChange={(e) => onSelect(e.target.value)}
      disabled={!zone}
      className="w-full @min-[480px]:w-auto font-mono rounded-none border border-line transition-colors hover:border-white/30"
      title={labels.selected || "Detecting your timezone"}
      style={{
        background: F1.bg2,
        color: F1.fg2,
        fontSize: compact ? 11 : 12,
        minHeight: 44,
        // Extra right padding leaves room for the native dropdown arrow so it
        // never overlaps the "(GMT+5:30)" text; minHeight preserves a 44px target.
        padding: compact ? "9px 24px 9px 8px" : "10px 28px 10px 10px",
        // min AND max width: before the timezone resolves the select shows a
        // short "Detecting…" option; without a floor it grows on mount and
        // nudges its flex siblings.
        minWidth: compact ? "min(150px, 100%)" : "min(180px, 100%)",
        width: compact ? 190 : undefined,
        maxWidth: "100%",
        cursor: "pointer",
      }}
    >
      {!zone ? (
        <option value="">Detecting…</option>
      ) : (
        <>
          <option value={zone}>{labels.selected.replace(/, [^(]+(?= \()/, "")}</option>
          <option value="auto">Reset to my local time</option>
          <optgroup label="Popular">
            {labels.popular.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </optgroup>
          <optgroup label="All timezones">
            {labels.rest.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </optgroup>
        </>
      )}
    </select>
  );
}

interface SessionScheduleProps {
  schedule: WeekendSchedule;
  title?: string;
  showTitle?: boolean;
  /** "full" = bordered row list with header (default). "compact" = small
   *  horizontal strip for the hero, below the countdown. */
  variant?: "full" | "compact";
}

export function SessionSchedule({
  schedule,
  title = "WEEKEND SCHEDULE",
  variant = "full",
  showTitle = true,
}: SessionScheduleProps) {
  const { zone, select } = useTimezone();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setNow(Date.now()));
    // Minute-level is plenty for dimming finished sessions.
    const interval = setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(interval);
    };
  }, []);

  const sessions = useMemo(
    () =>
      SESSION_ORDER.filter((s) => schedule[s.key]).map((s) => {
        const iso = schedule[s.key] as string;
        return { ...s, iso, ts: new Date(iso).getTime() };
      }),
    [schedule]
  );

  // The first session that hasn't started yet gets the accent.
  const SESSION_MS = 2 * 60 * 60 * 1000;
  const nextIdx = now === null ? -1 : sessions.findIndex((s) => s.ts + SESSION_MS > now);

  const zones = useMemo(() => {
    // Offsets in labels are computed for the weekend itself, so DST is right.
    const sample = sessions.length > 0 ? new Date(sessions[0].ts) : new Date(0);
    const popular = POPULAR_ZONES.filter((z) => z !== zone);
    const rest = zone
      ? allTimezones().filter((z) => z !== zone && !POPULAR_ZONES.includes(z))
      : [];
    return { sample, popular, rest };
  }, [zone, sessions]);

  const fmtDay = (ts: number) =>
    zone
      ? new Intl.DateTimeFormat("en-US", {
          timeZone: zone,
          weekday: "short",
          month: "short",
          day: "numeric",
        })
          .format(new Date(ts))
          .toUpperCase()
      : "---";

  const fmtTime = (ts: number) =>
    zone
      ? new Intl.DateTimeFormat("en-US", {
          timeZone: zone,
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date(ts))
      : "--:--";

  const fmtWeekday = (ts: number) =>
    zone
      ? new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short" })
          .format(new Date(ts))
          .toUpperCase()
      : "---";

  // ── Compact: a small horizontal strip for the hero, below the countdown ──
  if (variant === "compact") {
    return (
      <div>
        <div
          className="flex flex-wrap items-center justify-between gap-2 mb-2.5"
        >
          <Mono style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.22em", fontWeight: 700 }}>
            WEEKEND, YOUR TIME
          </Mono>
          <TimezoneSelect zone={zone} zones={zones} onSelect={select} compact />
        </div>
        <div className="flex" style={{ gap: 1, background: F1.line }}>
          {sessions.map((s, i) => {
            const isDone = now !== null && s.ts + SESSION_MS <= now;
            const isNext = i === nextIdx;
            const isRace = s.key === "race";
            const isSprintFamily = s.key === "sprint" || s.key === "sprintQualifying";
            const accent = isRace ? F1.red : isSprintFamily ? F1.amber : F1.fg3;
            return (
              <div
                key={s.key}
                className="text-center"
                style={{
                  flex: 1,
                  background: isNext ? "rgba(255,255,255,0.04)" : F1.bg,
                  padding: "7px 2px",
                }}
              >
                <Mono
                  style={{
                    fontSize: 10,
                    color: isDone ? F1.fg3 : accent,
                    letterSpacing: "0.1em",
                    fontWeight: 700,
                    display: "block",
                  }}
                >
                  {s.short}
                </Mono>
                <Mono
                  className="tabular-nums"
                  style={{
                    fontSize: 12,
                    color: isDone ? F1.fg3 : F1.fg,
                    fontWeight: isRace || isNext ? 700 : 500,
                    display: "block",
                    marginTop: 3,
                  }}
                >
                  {fmtTime(s.ts)}
                </Mono>
                <Mono
                  style={{
                    fontSize: 10,
                    color: F1.fg3,
                    letterSpacing: "0.12em",
                    display: "block",
                    marginTop: 2,
                  }}
                >
                  {fmtWeekday(s.ts)}
                </Mono>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="@container min-w-0" style={{ border: `1px solid ${F1.line}`, background: F1.bg }}>
      {/* Header: title + timezone picker */}
      <div
        className="flex items-center justify-between gap-3 flex-wrap"
        style={{ padding: "12px 16px", borderBottom: `1px solid ${F1.line}` }}
      >
        {showTitle && <Mono
          style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.22em", fontWeight: 700 }}
        >
          {title}
        </Mono>}
        <div className="flex w-full min-w-0 flex-col items-start gap-2 @min-[480px]:w-auto @min-[480px]:flex-row @min-[480px]:items-center">
          <Mono style={{ fontSize: 10, color: F1.fg2, letterSpacing: "0.18em" }}>
            TIMEZONE
          </Mono>
          <TimezoneSelect zone={zone} zones={zones} onSelect={select} />
        </div>
      </div>

      {/* Session rows */}
      <div>
        {sessions.map((s, i) => {
          const isDone = now !== null && s.ts + SESSION_MS <= now;
          const isNext = i === nextIdx;
          const isRace = s.key === "race";
          const isSprintFamily = s.key === "sprint" || s.key === "sprintQualifying";
          const labelColor = isDone
            ? F1.fg3
            : isRace
              ? F1.red
              : isSprintFamily
                ? F1.amber
                : F1.fg3;
          return (
            <div
              key={s.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
              style={{
                padding: "9px 16px",
                borderTop: i > 0 ? `1px solid ${F1.line}` : undefined,
                background: isNext ? "rgba(255,255,255,0.025)" : undefined,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {isNext && (
                  <span
                    aria-hidden
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: "50%",
                      background: F1.red,
                      flexShrink: 0,
                    }}
                  />
                )}
                <Mono
                  style={{
                    fontSize: 10,
                    color: labelColor,
                    letterSpacing: "0.18em",
                    fontWeight: isRace || isNext ? 700 : 500,
                  }}
                >
                  {s.label}
                </Mono>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1 whitespace-nowrap @min-[420px]:flex-row @min-[420px]:items-baseline @min-[420px]:gap-3">
                <Mono style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.1em" }}>
                  {fmtDay(s.ts)}
                </Mono>
                <Mono
                  className="tabular-nums"
                  style={{
                    fontSize: 13,
                    color: isDone ? F1.fg3 : F1.fg,
                    fontWeight: isRace || isNext ? 700 : 500,
                  }}
                >
                  {fmtTime(s.ts)}
                </Mono>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
