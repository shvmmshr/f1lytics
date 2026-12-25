"use client";

import { useRef } from "react";
import { useTrackCanvas } from "@/hooks/use-track-canvas";
import type { VenueId } from "@/lib/constants/venues";
import { loadOutlines } from "@/lib/track/outlines";
import type { TrackCar } from "@/lib/track/renderer";

/** The circuit with the season's field lapping it. Decoration: the caller states that laps are animated. */
export function TrackStage({ venue, cars, className }: { venue: VenueId; cars: readonly TrackCar[]; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useTrackCanvas(canvas, {
    sceneKey: `${venue} ${cars.map((car) => car.code + car.color).join(" ")}`,
    cars,
    launchAt: 1.2,
    load: async () => (await loadOutlines())[venue],
  });
  return <canvas ref={canvas} className={className} aria-hidden />;
}
