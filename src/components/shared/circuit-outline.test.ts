import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import outlines from "@/lib/data/circuit-outlines.json";
import { CircuitOutline, simplifyLoop } from "./circuit-outline";

function distanceToLoop(x: number, y: number, loop: number[]): number {
  let best = Infinity;
  for (let i = 0; i < loop.length; i += 2) {
    const j = (i + 2) % loop.length;
    const dx = loop[j] - loop[i], dy = loop[j + 1] - loop[i + 1];
    const t = Math.min(1, Math.max(0, ((x - loop[i]) * dx + (y - loop[i + 1]) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - loop[i] - t * dx, y - loop[i + 1] - t * dy));
  }
  return best;
}

describe("circuit thumbnails", () => {
  it("drops points without moving any circuit visibly", () => {
    for (const [venue, shape] of Object.entries(outlines)) {
      const simple = simplifyLoop(shape);
      expect(simple.length, venue).toBeLessThan(shape.length / 2);
      for (let i = 0; i < shape.length; i += 2) expect(distanceToLoop(shape[i], shape[i + 1], simple), venue).toBeLessThan(25);
    }
  });

  it("sends each shape once and keeps the hover lap", () => {
    const html = renderToStaticMarkup(createElement(CircuitOutline, { venue: "spa" }));
    expect(html.match(/points=/g)).toHaveLength(1);
    expect(html).toContain('href="#outline-spa" data-lap=""');
    expect(html.length).toBeLessThan(900);
  });
});
