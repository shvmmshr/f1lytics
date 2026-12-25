import { describe, expect, it } from "vitest";
import { constructorLabel } from "./constructor-map";

describe("constructorLabel", () => {
  it("uses the site's name for a team the results feed names differently", () => {
    expect(constructorLabel({ constructorId: "rb", name: "RB F1 Team" }, 2026)).toBe("Racing Bulls");
  });
  it("keeps the published name when the team is not ours", () => {
    expect(constructorLabel({ constructorId: "brabham", name: "Brabham" }, 2026)).toBe("Brabham");
  });
});
