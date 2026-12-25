import { boundsOf, buildLap, lapsAfterLaunch, positionAt, type Lap, type Shape } from "./geometry";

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
  resize(): void;
  /** Draws one frame. `seconds` counts from the renderer's own start. */
  draw(seconds: number): void;
  setPointer(x: number, y: number): void;
}

const NO_INSET = { top: 0.08, right: 0.08, bottom: 0.08, left: 0.08 };
/** Ground plane tilt: the circuit reads as a surface seen from a grandstand. */
const TILT = 0.8;
const DEPTH = 0.028;
const TRAIL_STEPS = 14;
const TRAIL_SECONDS = 0.62;
const GRID_GAP = 0.0052;
const LAUNCH_SECONDS = 2.4;
const DRAW_IN_SECONDS = 1.7;
const MAX_PIXEL_RATIO = 2;

const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;

/**
 * Draws a circuit and its cars on a 2D canvas. Holds no simulation state:
 * every frame is a function of the time passed in, so pausing, resuming and
 * swapping the circuit under moving cars all come for free.
 */
export function createTrackRenderer(canvas: HTMLCanvasElement, options: TrackRendererOptions): TrackRenderer | null {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const ctx = context;
  const { cars, inset = NO_INSET, lapSeconds = 17, launchAt = 0, trackWidth = 0.021 } = options;
  let lap: Lap | null = null;
  let width = 0;
  let height = 0;
  let pointerX = 0;
  let pointerY = 0;
  let swayX = 0;
  let swayY = 0;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function draw(seconds: number) {
    ctx.clearRect(0, 0, width, height);
    if (!lap || width === 0) return;
    const { shape } = lap;
    const bounds = boundsOf(shape);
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

    const project = (x: number, y: number): [number, number] => {
      const dx = (x - middleX) * scale;
      const dy = (y - middleY) * scale;
      return [centreX + dx * cos - dy * sin, centreY + (dx * sin + dy * cos) * tilt];
    };

    const points = shape.length / 2;
    const drawn = launchAt > 0 ? easeOut(seconds / DRAW_IN_SECONDS) : 1;
    const last = Math.max(2, Math.ceil(points * drawn));
    const outline = new Path2D();
    for (let i = 0; i < last; i++) {
      const [x, y] = project(shape[i * 2], shape[i * 2 + 1]);
      if (i === 0) outline.moveTo(x, y);
      else outline.lineTo(x, y);
    }
    if (drawn >= 1) outline.closePath();

    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const line = Math.max(6, size * trackWidth);

    // The slab under the track, then kerb light, asphalt and the racing line.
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

    // Start line, square to the track.
    const [startX, startY] = project(shape[0], shape[1]);
    const [aheadX, aheadY] = project(shape[2], shape[3]);
    const heading = Math.atan2(aheadY - startY, aheadX - startX);
    ctx.save();
    ctx.translate(startX, startY);
    ctx.rotate(heading);
    ctx.fillStyle = "#F4F4F5";
    ctx.fillRect(-1.5, -line * 0.95, 3, line * 1.9);
    ctx.restore();

    const sinceLaunch = seconds - launchAt;
    const carsVisible = launchAt > 0 ? easeOut((seconds - DRAW_IN_SECONDS * 0.7) / 0.6) : 1;
    if (carsVisible <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const radius = Math.max(2.1, line * 0.24);
    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i];
      // A small, slow drift per car makes the order change without inventing a result.
      const drift = Math.sin(seconds * 0.11 + i * 2.4) * 0.011 * Math.min(1, Math.max(0, sinceLaunch / 12));
      const lapsAt = (time: number) =>
        lapsAfterLaunch(time - i * 0.05, lapSeconds, LAUNCH_SECONDS) - (i + 1) * GRID_GAP + drift;
      let [x, y] = place(lapsAt(sinceLaunch), i);
      ctx.strokeStyle = car.color;
      for (let step = 1; step <= TRAIL_STEPS && sinceLaunch > 0; step++) {
        const [tailX, tailY] = place(lapsAt(sinceLaunch - (step / TRAIL_STEPS) * TRAIL_SECONDS), i);
        const strength = 1 - step / (TRAIL_STEPS + 1);
        ctx.globalAlpha = carsVisible * 0.5 * strength * strength;
        ctx.lineWidth = radius * 1.9 * strength;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
        x = tailX;
        y = tailY;
      }
      const [carX, carY] = place(lapsAt(sinceLaunch), i);
      ctx.fillStyle = car.color;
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

    /** Cars start in two columns, then share the racing line. */
    function place(laps: number, index: number): [number, number] {
      if (!lap) return [0, 0];
      const [x, y] = project(...positionAt(lap, laps));
      const spread = 1 - Math.min(1, Math.max(0, sinceLaunch / 3));
      const side = (index % 2 === 0 ? -1 : 1) * line * (0.24 * spread + 0.1);
      return [x - Math.sin(heading) * side * spread, y + Math.cos(heading) * side * spread];
    }
  }

  return {
    setShape(shape) { lap = buildLap(shape); },
    resize,
    draw,
    setPointer(x, y) { pointerX = x; pointerY = y; },
  };
}
