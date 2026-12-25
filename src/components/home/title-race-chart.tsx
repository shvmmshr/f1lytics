"use client";

import { useId, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { isHistoryNavigation } from "@/lib/navigation-state";
import styles from "./home.module.css";

export interface TitleRaceLine { name: string; points: number[] }

interface TitleRaceChartProps {
  /** Highest total first; the first line is the champion. */
  lines: TitleRaceLine[];
  /** Race names by round, in order. */
  rounds: string[];
  championColor: string;
}

const WIDTH = 1000;
const HEIGHT = 380;
const RIGHT = 150;
const BOTTOM = 28;
const LABEL_GAP = 21;

/** Cumulative points by round: the champion in team colour, everyone else as context. */
export function TitleRaceChart({ lines, rounds, championColor }: TitleRaceChartProps) {
  const clipId = useId();
  const root = useRef<HTMLDivElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  const reveal = useRef<SVGRectElement>(null);
  const [round, setRound] = useState<number | null>(null);
  const top = Math.ceil(Math.max(...lines.flatMap((line) => line.points)) / 100) * 100;
  const x = (index: number) => (index / rounds.length) * (WIDTH - RIGHT);
  const y = (points: number) => HEIGHT - BOTTOM - (points / top) * (HEIGHT - BOTTOM - 10);

  // Final totals can sit a few points apart; push the names down until they clear each other.
  const labels = lines.reduce<number[]>((placed, line) => {
    const own = y(line.points[line.points.length - 1]);
    return [...placed, Math.max(own, (placed.at(-1) ?? -Infinity) + LABEL_GAP)];
  }, []);

  // The lines draw themselves once, when the chart scrolls in. A native animation
  // keeps GSAP off the homepage; until this effect runs the lines are simply visible.
  useLayoutEffect(() => {
    const clip = reveal.current;
    const chart = root.current;
    if (!clip || !chart || isHistoryNavigation() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const wipe = clip.animate({ transform: ["scaleX(0)", "scaleX(1)"] }, { duration: 2200, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
    wipe.pause();
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      wipe.play();
    }, { rootMargin: "0px 0px -30% 0px" });
    seen.observe(chart);
    return () => { seen.disconnect(); wipe.cancel(); };
  }, []);

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    // The drawing is wider than its box on phones, so measure the drawing.
    const box = drawing.current?.getBoundingClientRect();
    if (!box) return;
    const share = ((event.clientX - box.left) / box.width) * WIDTH / (WIDTH - RIGHT);
    setRound(Math.min(rounds.length, Math.max(1, Math.round(share * rounds.length))));
  };

  return (
    <div ref={root} className={styles.chart} onPointerMove={onMove} onPointerLeave={() => setRound(null)}>
      <svg ref={drawing} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`Points by round. Final totals: ${lines.map((line) => `${line.name} ${line.points[line.points.length - 1]}`).join(", ")}.`}>
        {Array.from({ length: top / 100 + 1 }, (_, i) => i * 100).map((value) => (
          <g key={value}>
            <line x1={0} x2={WIDTH - RIGHT} y1={y(value)} y2={y(value)} stroke="#27272A" vectorEffect="non-scaling-stroke" />
            {value > 0 && <text x={0} y={y(value) - 6} fill="#84848F" fontSize={12} className={styles.chartAxis}>{value}</text>}
          </g>
        ))}
        <text x={0} y={HEIGHT - 6} fill="#84848F" fontSize={12} className={styles.chartAxis}>Round 1</text>
        <text x={WIDTH - RIGHT} y={HEIGHT - 6} fill="#84848F" fontSize={12} textAnchor="end" className={styles.chartAxis}>Round {rounds.length}</text>
        <clipPath id={clipId}><rect ref={reveal} x={0} y={-10} width={WIDTH} height={HEIGHT + 20} /></clipPath>
        <g clipPath={`url(#${clipId})`}>
        {[...lines].reverse().map((line, reversed) => {
          const champion = reversed === lines.length - 1;
          const path = `M0 ${y(0)}${line.points.map((points, i) => `L${x(i + 1).toFixed(1)} ${y(points).toFixed(1)}`).join("")}`;
          return <path key={line.name} d={path} className={styles.chartLine} stroke={champion ? championColor : "#6E6E79"} strokeWidth={champion ? 4 : 2} />;
        })}
        </g>
        {round !== null && (
          <g>
            <line x1={x(round)} x2={x(round)} y1={10} y2={y(0)} stroke="#B4B4BD" vectorEffect="non-scaling-stroke" />
            {lines.map((line, i) => <circle key={line.name} cx={x(round)} cy={y(line.points[round - 1])} r={5} fill={i === 0 ? championColor : "#B4B4BD"} stroke="#141418" strokeWidth={2} />)}
          </g>
        )}
        {lines.map((line, i) => (
          <text key={line.name} x={WIDTH - RIGHT + 12} y={labels[i] + 5} fontSize={17} fill={i === 0 ? "#F4F4F5" : "#B4B4BD"} fontWeight={i === 0 ? 700 : 400}>{line.name} {line.points[line.points.length - 1]}</text>
        ))}
      </svg>
      {round !== null && (
        <div className={styles.chartTip} style={round > rounds.length / 2 ? { right: `${100 - (x(round) / WIDTH) * 100 + 2}%` } : { left: `${(x(round) / WIDTH) * 100 + 2}%` }}>
          After round {round}, {rounds[round - 1]}
          <dl>
            {[...lines].sort((a, b) => b.points[round - 1] - a.points[round - 1]).map((line) => (
              <div key={line.name} className="contents"><dt>{line.name}</dt><dd>{line.points[round - 1]}</dd></div>
            ))}
          </dl>
        </div>
      )}
      <ol className={styles.chartKey} aria-hidden>
        {lines.map((line, i) => (
          <li key={line.name} style={i === 0 ? { color: "#F4F4F5", fontWeight: 700, borderColor: championColor } : undefined}>{line.name} {line.points[line.points.length - 1]}</li>
        ))}
      </ol>
    </div>
  );
}
