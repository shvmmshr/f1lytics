"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Shape } from "@/lib/track/geometry";
import { createTrackRenderer, type TrackRenderer, type TrackRendererOptions } from "@/lib/track/renderer";

/** Long enough for a full grid and its spacing to read in the still frame. */
const STILL_FRAME_SECONDS = 9;

interface TrackCanvasScene extends TrackRendererOptions {
  /** Resolves the first circuit; called once, when the canvas nears the viewport. */
  load: () => Promise<Shape>;
  /** Runs before each frame, for scenes that change shape as they play. */
  beforeFrame?: (renderer: TrackRenderer) => void;
}

/**
 * Runs a track scene on a canvas: loads near the viewport, stops when it is
 * off screen or the tab is hidden, and draws a single still for people who
 * prefer reduced motion. Marks the canvas data-ready after the first frame.
 */
export function useTrackCanvas(canvasRef: RefObject<HTMLCanvasElement | null>, scene: TrackCanvasScene) {
  const sceneRef = useRef(scene);
  useEffect(() => { sceneRef.current = scene; });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: TrackRenderer | null = null;
    let frame = 0;
    let visible = false;
    let requested = false;
    let disposed = false;
    // Time only runs while the scene is on screen, so nobody misses the start.
    let elapsed = 0;
    let previous = 0;

    const drawFrame = (seconds: number) => {
      if (!renderer) return;
      sceneRef.current.beforeFrame?.(renderer);
      renderer.draw(seconds);
      canvas.dataset.ready = "true";
    };
    const tick = (now: number) => {
      elapsed += Math.min(0.1, (now - previous) / 1000);
      previous = now;
      drawFrame(elapsed);
      frame = requestAnimationFrame(tick);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      if (!renderer || !visible || document.hidden) return;
      if (reduced.matches) { drawFrame(STILL_FRAME_SECONDS); return; }
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const load = async () => {
      requested = true;
      const shape = await sceneRef.current.load();
      if (disposed) return;
      renderer = createTrackRenderer(canvas, sceneRef.current);
      renderer?.setShape(shape);
      renderer?.resize();
      update();
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !requested) load().catch((error) => console.warn("[f1lytics] track scene unavailable:", error));
      else update();
    }, { rootMargin: "120px" });
    observer.observe(canvas);
    const resizeObserver = new ResizeObserver(() => { renderer?.resize(); if (reduced.matches) update(); });
    resizeObserver.observe(canvas);
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      renderer?.setPointer(event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5);
    };
    // A still frame has no loop to pick up a scroll-driven shape change.
    const onScroll = () => { if (reduced.matches && visible) drawFrame(STILL_FRAME_SECONDS); };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", update);
    reduced.addEventListener("change", update);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener("change", update);
    };
  }, [canvasRef]);
}
