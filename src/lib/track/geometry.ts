/**
 * Circuit outlines as moving scenery: pure maths, no canvas and no DOM.
 * A shape is a closed loop, flat [x0, y0, x1, y1, ...], y pointing down,
 * normalised to about ±1000. Point 0 is the start line.
 */
export type Shape = ArrayLike<number>;

/** Distance along a lap for a given share of the lap time, so cars slow in corners. */
export interface Lap {
  shape: Shape;
  /** Share of the lap time (0 to 1) at which each point is reached; one extra entry closes the loop. */
  arrival: Float32Array;
}

const TOP_SPEED = 1;
const SLOWEST = 0.24;
/** Turning (radians) across the look-around window that already means minimum speed. */
const HAIRPIN = 1.5;
const WINDOW = 2;
/** Share of the speed difference that carries to the next point when braking or accelerating. */
const BRAKING = 0.42;
const TRACTION = 0.2;

const wrap = (index: number, count: number) => ((index % count) + count) % count;

export function pointCount(shape: Shape): number {
  return shape.length / 2;
}

/** Relative speed at each point, from how sharply the track turns there. */
export function speedProfile(shape: Shape): Float32Array {
  const n = pointCount(shape);
  const speed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = wrap(i - WINDOW, n) * 2;
    const b = i * 2;
    const c = wrap(i + WINDOW, n) * 2;
    const before = Math.atan2(shape[b + 1] - shape[a + 1], shape[b] - shape[a]);
    const after = Math.atan2(shape[c + 1] - shape[b + 1], shape[c] - shape[b]);
    const turn = Math.abs(Math.atan2(Math.sin(after - before), Math.cos(after - before)));
    speed[i] = TOP_SPEED - (TOP_SPEED - SLOWEST) * Math.min(1, turn / HAIRPIN) ** 0.6;
  }
  // Twice round so the limits carry across the start line.
  for (let i = 2 * n; i > 0; i--) {
    const here = wrap(i - 1, n);
    const next = speed[wrap(i, n)];
    speed[here] = Math.min(speed[here], next + (TOP_SPEED - next) * BRAKING);
  }
  for (let i = 0; i < 2 * n; i++) {
    const here = speed[wrap(i, n)];
    const next = wrap(i + 1, n);
    speed[next] = Math.min(speed[next], here + (TOP_SPEED - here) * TRACTION);
  }
  return speed;
}

export function buildLap(shape: Shape): Lap {
  const n = pointCount(shape);
  const speed = speedProfile(shape);
  const arrival = new Float32Array(n + 1);
  for (let i = 0; i < n; i++) {
    const j = wrap(i + 1, n);
    const length = Math.hypot(shape[j * 2] - shape[i * 2], shape[j * 2 + 1] - shape[i * 2 + 1]);
    arrival[i + 1] = arrival[i] + length / ((speed[i] + speed[j]) / 2);
  }
  const total = arrival[n] || 1;
  for (let i = 0; i <= n; i++) arrival[i] /= total;
  return { shape, arrival };
}

export interface Point { x: number; y: number }

/** Where a car is after `laps` laps (fractions allowed, negatives sit behind the line). Writes to `out`, so a frame of cars allocates nothing. */
export function placeAt(lap: Lap, laps: number, out: Point): void {
  const phase = laps - Math.floor(laps);
  const { arrival, shape } = lap;
  let low = 0;
  let high = arrival.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (arrival[middle] <= phase) low = middle;
    else high = middle;
  }
  const span = arrival[high] - arrival[low];
  const t = span > 0 ? (phase - arrival[low]) / span : 0;
  const a = low * 2;
  const b = wrap(high, pointCount(shape)) * 2;
  out.x = shape[a] + (shape[b] - shape[a]) * t;
  out.y = shape[a + 1] + (shape[b + 1] - shape[a + 1]) * t;
}

export function positionAt(lap: Lap, laps: number): [x: number, y: number] {
  const point: Point = { x: 0, y: 0 };
  placeAt(lap, laps, point);
  return [point.x, point.y];
}

/** The shape part-way from one circuit to another. Both must have the same number of points. */
export function morph(from: Shape, to: Shape, t: number): Float32Array {
  if (from.length !== to.length) throw new Error("Cannot morph outlines with different point counts");
  const out = new Float32Array(from.length);
  for (let i = 0; i < out.length; i++) out[i] = from[i] + (to[i] - from[i]) * t;
  return out;
}

/** Laps covered `seconds` after lights out: an eased launch, then a steady lap time. */
export function lapsAfterLaunch(seconds: number, lapSeconds: number, launchSeconds: number): number {
  if (seconds <= 0) return 0;
  const moving = seconds < launchSeconds ? (seconds * seconds) / (2 * launchSeconds) : seconds - launchSeconds / 2;
  return moving / lapSeconds;
}

export interface Bounds { minX: number; minY: number; maxX: number; maxY: number }

export function boundsOf(shape: Shape): Bounds {
  const bounds: Bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (let i = 0; i < shape.length; i += 2) {
    bounds.minX = Math.min(bounds.minX, shape[i]);
    bounds.maxX = Math.max(bounds.maxX, shape[i]);
    bounds.minY = Math.min(bounds.minY, shape[i + 1]);
    bounds.maxY = Math.max(bounds.maxY, shape[i + 1]);
  }
  return bounds;
}

/**
 * An SVG path for places that need the outline without a canvas. Relative steps
 * are about half the size of absolute points. `every` thins the points out for
 * small icons, where the full 200 cannot be seen.
 */
export function outlinePath(shape: Shape, every = 1): string {
  let x = Math.round(shape[0]);
  let y = Math.round(shape[1]);
  let path = `M${x} ${y}l`;
  for (let i = every * 2; i < shape.length; i += every * 2) {
    const nextX = Math.round(shape[i]);
    const nextY = Math.round(shape[i + 1]);
    path += `${i > every * 2 ? " " : ""}${nextX - x} ${nextY - y}`;
    x = nextX;
    y = nextY;
  }
  return `${path}z`;
}

/** The outline back from its own path, so a page sends each circuit once. Only reads what outlinePath writes. */
export function shapeFromPath(path: string): Float32Array {
  const numbers = path.match(/-?\d+/g)?.map(Number) ?? [];
  if (numbers.length < 6 || numbers.length % 2 !== 0) throw new Error("Not a circuit outline path");
  const shape = Float32Array.from(numbers);
  for (let i = 2; i < shape.length; i++) shape[i] += shape[i - 2];
  return shape;
}
