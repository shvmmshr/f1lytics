"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/gsap";
import { isHistoryNavigation } from "@/lib/navigation-state";

/** Rows past the first screen arrive with the last animated one. */
const MAX_ROWS = 14;

/** Drops [data-row] elements in from the top of the order, then thumps any [data-stamp] on. */
export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (isHistoryNavigation()) return;
    const find = gsap.utils.selector(root);
    const rows = find("[data-row]").slice(0, MAX_ROWS);
    const stamps = find("[data-stamp]");
    const timeline = gsap.timeline();
    if (rows.length > 0) timeline.from(rows, { opacity: 0, x: -28, duration: 0.42, stagger: 0.04, ease: "power3.out", clearProps: "opacity,transform" });
    if (stamps.length > 0) timeline.from(stamps, { opacity: 0, scale: 1.9, duration: 0.26, stagger: 0.09, ease: "power3.in", clearProps: "opacity,transform" }, rows.length > 0 ? "-=0.1" : 0);
  }, { scope: root });
  return <div ref={root} className={className}>{children}</div>;
}
