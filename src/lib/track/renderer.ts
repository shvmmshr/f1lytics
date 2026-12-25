import { DETAIL_LEVELS, type DetailLevel } from "./frame-budget";
import { boundsOf, buildLap, lapsAfterLaunch, placeAt, type Bounds, type Lap, type Point, type Shape } from "./geometry";

export interface TrackCar { code: string; color: string }

export interface TrackRendererOptions {
  cars: readonly TrackCar[];
  /** Blank share of the canvas kept around the circuit, per side. */
  inset?: { top: number; right: number; bottom: number; left: number };
  /** Seconds a drawn lap takes. */
  lapSeconds?: number;
  /** Seconds before the cars leave the grid; the outline draws itself meanwhile. */
  launchAt?: number;
  /** Track width as a share of the drawn circuit's size. */
  trackWidth?: number;
}

export interface TrackRenderer {
  setShape(shape: Shape): void;
  /** Sizes the canvas in CSS pixels; the caller measures, so drawing never reads layout. */
  resize(width: number, height: number): void;
  setDetail(detail: DetailLevel): void;
  /** Draws one frame. `seconds` counts from the renderer's own start. */
  draw(seconds: number): void;
  setPointer(x: number, y: number): void;
  /** Gives the pixel memory back now. Safari otherwise keeps it long after the canvas has gone. */
  dispose(): void;
}

const NO_INSET = { top: 0.08, right: 0.08, bottom: 0.08, left: 0.08 };
/** Ground plane tilt: the circuit reads as a surface seen from a grandstand. */
const TILT = 0.8;
const DEPTH = 0.028;
const TRAIL_SECONDS = 0.62;
const GRID_GAP = 0.0052;
const LAUNCH_SECONDS = 2.4;
const DRAW_IN_SECONDS = 1.7;
/** About a full laptop hero at 1.7x; past this, more pixels cost time nobody can see. */
const MAX_PIXELS = 3_200_000;

const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;
/** Share of the outline drawn. It still has speed when it closes: an ease that stops at the join reads as a stall. */
function drawnShare(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 0.4 * clamped + 0.6 * (1 - (1 - clamped) ** 3);
}

/** Track units to the canvas: x' = ax + cy + e, y' = bx + dy + f. */
interface Plane { a: number; b: number; c: number; d: number; e: number; f: number }

/** The outline on that plane, or the first `share` of it while it draws itself in. */
function trace(shape: Shape, plane: Plane, share: number): Path2D {
  const { a, b, c, d, e, f } = plane;
  const outline = new Path2D();
  const points = shape.length / 2;
  // The loop has as many segments as points; the last one runs back to the start.
  const reach = Math.min(1, Math.max(0, share)) * points;
  const whole = Math.min(points - 1, Math.floor(reach));
  for (let i = 0; i <= whole * 2; i += 2) {
    const x = a * shape[i] + c * shape[i + 1] + e;
    const y = b * shape[i] + d * shape[i + 1] + f;
    if (i === 0) outline.moveTo(x, y);
    else outline.lineTo(x, y);
  }
  if (share >= 1) { outline.closePath(); return outline; }
  // The tip sits part-way along the next segment, so it moves every frame instead of hopping point to point.
  const part = reach - whole;
  const from = whole * 2;
  const to = ((whole + 1) % points) * 2;
  const tipX = shape[from] + (shape[to] - shape[from]) * part;
  const tipY = shape[from + 1] + (shape[to + 1] - shape[from + 1]) * part;
  outline.lineTo(a * tipX + c * tipY + e, b * tipX + d * tipY + f);
  return outline;
}

/** Which way the track runs over the start line, on the canvas. */
function headingAt(shape: Shape, { a, b, c, d }: Plane): number {
  const x = shape[2] - shape[0];
  const y = shape[3] - shape[1];
  return Math.atan2(b * x + d * y, a * x + c * y);
}

/** Slab, kerb light, asphalt, racing line and start line. The only wide strokes in the scene. */
function paintTrack(ctx: CanvasRenderingContext2D, shape: Shape, plane: Plane, share: number, line: number, depth: number) {
  const { a, b, c, d, e, f } = plane;
  const outline = trace(shape, plane, share);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.save();
  ctx.translate(0, depth);
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = line * 1.5;
  ctx.stroke(outline);
  ctx.strokeStyle = "rgba(255,24,1,0.13)";
  ctx.lineWidth = line * 0.9;
  ctx.stroke(outline);
  ctx.restore();
  ctx.strokeStyle = "rgba(244,244,245,0.42)";
  ctx.lineWidth = line + 2.5;
  ctx.stroke(outline);
  ctx.strokeStyle = "#17171c";
  ctx.lineWidth = line;
  ctx.stroke(outline);
  ctx.strokeStyle = "rgba(244,244,245,0.07)";
  ctx.lineWidth = 1;
  ctx.stroke(outline);

  ctx.save();
  ctx.translate(a * shape[0] + c * shape[1] + e, b * shape[0] + d * shape[1] + f);
  ctx.rotate(headingAt(shape, plane));
  ctx.fillStyle = "#F4F4F5";
  ctx.fillRect(-1.5, -line * 0.95, 3, line * 1.9);
  ctx.restore();
}

/**
 * Draws a circuit and its cars on a 2D canvas. Holds no simulation state:
 * every frame is a function of the time passed in, so pausing, resuming and
 * swapping the circuit under moving cars all come for free.
 *
 * The ground plane is an affine map, so a circuit at rest is painted once on a
 * spare canvas and that picture is swayed; only the cars are drawn each frame.
 */
export function createTrackRenderer(canvas: HTMLCanvasElement, options: TrackRendererOptions): TrackRenderer | null {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const ctx = context;
  const { cars, inset = NO_INSET, lapSeconds = 17, launchAt = 0, trackWidth = 0.021 } = options;
  let detail = DETAIL_LEVELS[0];
  let lap: Lap | null = null;
  let bounds: Bounds | null = null;
  let picture: HTMLCanvasElement | null = null;
  let pictureStale = true;
  /** False on the first frame of a new shape: a morph brings one every frame, and caching those is waste. */
  let shapeAtRest = false;
  let width = 0;
  let height = 0;
  let ratio = 1;
  let pointerX = 0;
  let pointerY = 0;
  let swayX = 0;
  let swayY = 0;
  const point: Point = { x: 0, y: 0 };
  const plane: Plane = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

  function applySize() {
    const affordable = Math.sqrt(MAX_PIXELS / Math.max(1, width * height));
    ratio = Math.min(window.devicePixelRatio || 1, detail.maxPixelRatio, affordable);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    pictureStale = true;
  }

  function releasePicture() {
    if (picture) { picture.width = 0; picture.height = 0; }
    picture = null;
    pictureStale = true;
  }

  function draw(seconds: number) {
    if (width === 0 || height === 0) return;
    ctx.clearRect(0, 0, width, height);
    if (!lap || !bounds) return;
    const track = lap;
    const { shape } = track;
    const roomX = width * (1 - inset.left - inset.right);
    const roomY = height * (1 - inset.top - inset.bottom);
    const scale = Math.min(roomX / (bounds.maxX - bounds.minX), roomY / ((bounds.maxY - bounds.minY) * TILT));
    const centreX = width * inset.left + roomX / 2;
    const centreY = height * inset.top + roomY / 2;
    const middleX = (bounds.minX + bounds.maxX) / 2;
    const middleY = (bounds.minY + bounds.maxY) / 2;
    swayX += (pointerX - swayX) * 0.05;
    swayY += (pointerY - swayY) * 0.05;
    const angle = Math.sin(seconds * 0.16) * 0.022 + swayX * 0.05;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const tilt = TILT + swayY * 0.04;
    const size = scale * 2000;
    const depth = size * DEPTH;
    const line = Math.max(6, size * trackWidth);

    const a = scale * cos;
    const b = scale * sin * tilt;
    const c = -scale * sin;
    const d = scale * cos * tilt;
    const e = centreX - a * middleX - c * middleY;
    const f = centreY - b * middleX - d * middleY;
    plane.a = a;
    plane.b = b;
    plane.c = c;
    plane.d = d;
    plane.e = e;
    plane.f = f;
    const heading = headingAt(shape, plane);

    const drawn = launchAt > 0 ? drawnShare(seconds / DRAW_IN_SECONDS) : 1;
    // Painted as soon as the shape holds still, while the outline is still drawing in,
    // so the frame that closes the circuit has no canvas to allocate.
    if (shapeAtRest) {
      if (pictureStale) {
        // The circuit level and untilted by the pointer, at the canvas's own resolution.
        picture ??= document.createElement("canvas");
        picture.width = canvas.width;
        picture.height = canvas.height;
        const paint = picture.getContext("2d");
        paint?.setTransform(ratio, 0, 0, ratio, 0, 0);
        const flat = scale * TILT;
        const level: Plane = { a: scale, b: 0, c: 0, d: flat, e: centreX - scale * middleX, f: centreY - flat * middleY };
        if (paint) paintTrack(paint, shape, level, 1, line, depth);
        pictureStale = false;
      }
    }
    if (drawn >= 1 && shapeAtRest) {
      if (picture) {
        // From the level picture to this frame's sway and tilt, about the circuit's centre.
        const turnB = sin * tilt;
        const turnC = -sin / TILT;
        const turnD = (cos * tilt) / TILT;
        ctx.save();
        ctx.transform(cos, turnB, turnC, turnD, centreX - cos * centreX - turnC * centreY, centreY - turnB * centreX - turnD * centreY);
        ctx.drawImage(picture, 0, 0, width, height);
        ctx.restore();
      }
    } else {
      paintTrack(ctx, shape, plane, drawn, line, depth);
    }
    shapeAtRest = true;

    const sinceLaunch = seconds - launchAt;
    const carsVisible = launchAt > 0 ? easeOut((seconds - DRAW_IN_SECONDS * 0.7) / 0.6) : 1;
    if (carsVisible <= 0) return;
    const { trailSteps } = detail;
    const radius = Math.max(2.1, line * 0.24);
    // Cars start in two columns, then share the racing line.
    const spread = 1 - Math.min(1, Math.max(0, sinceLaunch / 3));
    const lane = line * (0.24 * spread + 0.1) * spread;
    const laneX = -Math.sin(heading) * lane;
    const laneY = Math.cos(heading) * lane;
    ctx.save();
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    for (let i = cars.length - 1; i >= 0; i--) {
      const side = i % 2 === 0 ? -1 : 1;
      // A small, slow drift per car makes the order change without inventing a result.
      const drift = Math.sin(seconds * 0.11 + i * 2.4) * 0.011 * Math.min(1, Math.max(0, sinceLaunch / 12));
      const offset = drift - (i + 1) * GRID_GAP;
      ctx.strokeStyle = cars[i].color;
      ctx.fillStyle = cars[i].color;
      let carX = 0;
      let carY = 0;
      let fromX = 0;
      let fromY = 0;
      const steps = sinceLaunch > 0 ? trailSteps : 0;
      for (let step = 0; step <= steps; step++) {
        const time = sinceLaunch - (step / trailSteps) * TRAIL_SECONDS - i * 0.05;
        placeAt(track, lapsAfterLaunch(time, lapSeconds, LAUNCH_SECONDS) + offset, point);
        const x = a * point.x + c * point.y + e + laneX * side;
        const y = b * point.x + d * point.y + f + laneY * side;
        if (step === 0) {
          carX = x;
          carY = y;
        } else {
          const strength = 1 - step / (trailSteps + 1);
          ctx.globalAlpha = carsVisible * 0.5 * strength * strength;
          ctx.lineWidth = radius * 1.9 * strength;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        fromX = x;
        fromY = y;
      }
      ctx.globalAlpha = carsVisible * 0.2;
      ctx.beginPath();
      ctx.arc(carX, carY, radius * 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = carsVisible;
      ctx.beginPath();
      ctx.arc(carX, carY, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    setShape(shape) {
      lap = buildLap(shape);
      bounds = boundsOf(shape);
      shapeAtRest = false;
      pictureStale = true;
    },
    resize(nextWidth, nextHeight) {
      // Setting a canvas size clears it, even to the size it already has.
      if (nextWidth === width && nextHeight === height) return;
      width = nextWidth;
      height = nextHeight;
      applySize();
    },
    setDetail(next) {
      if (next === detail) return;
      detail = next;
      applySize();
    },
    draw,
    setPointer(x, y) { pointerX = x; pointerY = y; },
    dispose() {
      releasePicture();
      lap = null;
      width = 0;
      height = 0;
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
