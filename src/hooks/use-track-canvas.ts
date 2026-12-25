"use client";

import { useEffect, useRef, type RefObject } from "react";
import { createFrameBudget } from "@/lib/track/frame-budget";
import type { Shape } from "@/lib/track/geometry";
import { createTrackRenderer, type TrackRenderer, type TrackRendererOptions } from "@/lib/track/renderer";

/** Long enough for a full grid and its spacing to read in the still frame. */
const STILL_FRAME_SECONDS = 9;
/** Longest step the scene's clock takes, so a stall does not make the cars jump. */
const MAX_STEP_SECONDS = 0.1;

/** Shared by every scene, so what the hero learns about the device also holds for the next canvas. */
const budget = createFrameBudget();

interface TrackCanvasScene extends TrackRendererOptions {
  /** Identifies what is drawn. A new key restarts the scene with the new circuit and cars. */
  sceneKey: string;
  /** Resolves the first circuit; called when the canvas nears the viewport, again if it failed. */
  load: () => Shape | Promise<Shape>;
  /** Runs before each frame, for scenes that change shape as they play. `still` means reduced motion. */
  beforeFrame?: (renderer: TrackRenderer, still: boolean) => void;
  /** The canvas or its circuit could not be set up, so no frame is coming. */
  onUnavailable?: () => void;
}

/**
 * Runs a track scene on a canvas: loads near the viewport, stops when it is
 * off screen or the tab is hidden, and draws a single still for people who
 * prefer reduced motion. Marks the canvas data-ready after the first frame.
 * Pass null when there is nothing to draw.
 */
export function useTrackCanvas(canvasRef: RefObject<HTMLCanvasElement | null>, scene: TrackCanvasScene | null) {
  const sceneRef = useRef(scene);
  useEffect(() => { sceneRef.current = scene; });
  const sceneKey = scene?.sceneKey ?? null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || sceneKey === null) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: TrackRenderer | null = null;
    let frame = 0;
    let refreshes = 0;
    let applied = budget.detail();
    let visible = false;
    let requested = false;
    let disposed = false;
    let width = 0;
    let height = 0;
    let viewWidth = window.innerWidth;
    let viewHeight = window.innerHeight;
    // Time only runs while the scene is on screen, so nobody misses the start.
    let elapsed = 0;
    let previous = 0;

    const drawFrame = (seconds: number, still: boolean) => {
      if (!renderer) return;
      sceneRef.current?.beforeFrame?.(renderer, still);
      renderer.draw(seconds);
      if (!canvas.dataset.ready) canvas.dataset.ready = "true";
    };
    const redraw = () => drawFrame(reduced.matches ? STILL_FRAME_SECONDS : elapsed, reduced.matches);
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // A frame's timestamp can predate the performance.now() taken when the loop started.
      const step = Math.max(0, now - previous);
      previous = now;
      budget.record(step);
      elapsed += Math.min(MAX_STEP_SECONDS, step / 1000);
      const detail = budget.detail();
      if (detail !== applied) {
        applied = detail;
        renderer?.setDetail(detail);
        // Changing resolution blanks the canvas, so this refresh has to draw.
        refreshes = 0;
      }
      if (refreshes++ % detail.refreshesPerFrame === 0) drawFrame(elapsed, false);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      if (!renderer || !visible || document.hidden) return;
      if (reduced.matches) { redraw(); return; }
      refreshes = 0;
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const load = async () => {
      const current = sceneRef.current;
      if (!current) return;
      requested = true;
      try {
        const shape = await current.load();
        if (disposed) return;
        renderer = createTrackRenderer(canvas, current);
        if (!renderer) current.onUnavailable?.();
        applied = budget.detail();
        renderer?.setDetail(applied);
        renderer?.setShape(shape);
        renderer?.resize(width, height);
        update();
      } catch (error) {
        // Left unrequested, so the next time it scrolls into view tries again.
        requested = false;
        console.warn("[f1lytics] track scene unavailable:", error);
        current.onUnavailable?.();
      }
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const box = entries[entries.length - 1].contentRect;
      if (box.width === width && box.height === height) return;
      width = box.width;
      height = box.height;
      renderer?.resize(width, height);
      // Resizing blanks the canvas; refill it before this frame is shown.
      if (visible) redraw();
    });
    resizeObserver.observe(canvas);
    const observer = new IntersectionObserver((entries) => {
      // A fast scroll can batch entering and leaving; only the last one is current.
      visible = entries[entries.length - 1].isIntersecting;
      if (visible && !requested) void load();
      else update();
    }, { rootMargin: "120px" });
    observer.observe(canvas);
    const onPointer = (event: PointerEvent) => {
      if (!visible || event.pointerType !== "mouse") return;
      renderer?.setPointer(event.clientX / viewWidth - 0.5, event.clientY / viewHeight - 0.5);
    };
    const onViewport = () => { viewWidth = window.innerWidth; viewHeight = window.innerHeight; };
    // A still frame has no loop to pick up a scroll-driven shape change.
    const onScroll = () => { if (reduced.matches && visible) redraw(); };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("resize", onViewport);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", update);
    reduced.addEventListener("change", update);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("resize", onViewport);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener("change", update);
      renderer?.dispose();
      delete canvas.dataset.ready;
    };
  }, [canvasRef, sceneKey]);
}
