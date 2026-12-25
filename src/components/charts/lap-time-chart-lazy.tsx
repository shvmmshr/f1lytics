"use client";

import type { LapChartModel } from "@/lib/analytics/lap-chart";
import { DeferredPanel } from "@/components/shared/deferred-panel";
import dynamic from "next/dynamic";

/** Recharts is ~100 KB gzipped; load it only when a race page with laps renders. */
const Chart = dynamic(() => import("./lap-time-chart").then((m) => ({ default: m.LapTimeChart })), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-80 items-center justify-center bg-bg-secondary text-sm text-text-secondary">Loading the lap chart</div>
  ),
});

export function LapTimeChart({ model }: { model: LapChartModel }) {
  return <DeferredPanel height={420} label="Lap-time comparison"><Chart model={model} /></DeferredPanel>;
}
