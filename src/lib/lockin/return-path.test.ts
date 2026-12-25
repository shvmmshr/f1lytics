import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./return-path";

describe("safeReturnPath", () => {
  it.each(["/lockin/leagues", "/lockin/l/ABCD2345?from=invite", "/lockin#pick-board"])("keeps the same-site path %s", (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each(["//evil.example", "/\\evil.example", "/\t/evil.example", "/.//evil.example", "/..//evil.example", "/%2e//evil.example", "/a/..//evil.example", "/./\\evil.example", "https://evil.example", "javascript:alert(1)", "", undefined])("sends %j home", (value) => {
    expect(safeReturnPath(value)).toBe("/lockin");
  });

  it("ignores a repeated parameter", () => {
    expect(safeReturnPath(["/a", "/b"])).toBe("/lockin");
  });
});
