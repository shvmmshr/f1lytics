/** How much a track scene draws. Each step down is cheaper than the one before. */
export interface DetailLevel {
  maxPixelRatio: number;
  /** Segments in each car's light trail. */
  trailSteps: number;
  /** Screen refreshes per drawn frame. */
  refreshesPerFrame: number;
}

export const DETAIL_LEVELS: readonly DetailLevel[] = [
  { maxPixelRatio: 2, trailSteps: 14, refreshesPerFrame: 1 },
  { maxPixelRatio: 1.5, trailSteps: 8, refreshesPerFrame: 1 },
  { maxPixelRatio: 1, trailSteps: 6, refreshesPerFrame: 1 },
  { maxPixelRatio: 1, trailSteps: 5, refreshesPerFrame: 2 },
];

/** Below about 45 frames a second the motion stops looking smooth. */
const SLOW_FRAME_MS = 22;
/** Longer gaps are a hidden tab or a page still loading, not a slow canvas. */
const STALL_MS = 250;
const SAMPLE_FRAMES = 45;
/** Frames ignored at the start and after each step, while the page settles. */
const SETTLE_FRAMES = 20;

export interface FrameBudget {
  detail(): DetailLevel;
  /** Takes the time since the previous frame. */
  record(milliseconds: number): void;
}

/**
 * Steps the detail down when most frames in a sample run long. It never steps
 * back up: a device that struggled once would only swing between the two.
 */
export function createFrameBudget(): FrameBudget {
  let level = 0;
  let settling = SETTLE_FRAMES;
  let frames = 0;
  let slow = 0;
  return {
    detail: () => DETAIL_LEVELS[level],
    record(milliseconds) {
      if (level === DETAIL_LEVELS.length - 1 || milliseconds <= 0 || milliseconds > STALL_MS) return;
      if (settling > 0) { settling--; return; }
      frames++;
      if (milliseconds > SLOW_FRAME_MS) slow++;
      if (frames < SAMPLE_FRAMES) return;
      if (slow * 2 > frames) { level++; settling = SETTLE_FRAMES; }
      frames = 0;
      slow = 0;
    },
  };
}
