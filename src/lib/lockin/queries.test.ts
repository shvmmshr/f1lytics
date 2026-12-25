import { drizzle } from "drizzle-orm/pg-proxy";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Records the SQL each query produces and answers with canned rows. No database. */
const statements: { sql: string; params: unknown[] }[] = [];
const answers: unknown[][][] = [];
vi.mock("@/lib/db/client", () => {
  const db = drizzle(async (sql, params) => {
    statements.push({ sql, params });
    return { rows: answers.shift() ?? [] };
  });
  return { getDb: () => db };
});

const { getSeasonLeaderboard, getUserSeason } = await import("./queries");
const row = (id: string, points: number, exact: number, joined: string) => [id, id, "free", points, exact, 2, joined];

describe("season standings queries", () => {
  beforeEach(() => { statements.length = 0; answers.length = 0; });

  it("counts settled races only and orders before it limits", async () => {
    answers.push([row("a", 20, 3, "2027-01-01 00:00:00+00"), row("b", 20, 3, "2027-01-01 00:00:00+00"), row("c", 5, 1, "2027-01-02 00:00:00+00")]);
    const table = await getSeasonLeaderboard(100);
    expect(statements[0].sql).toMatch(/"race_settled_at" is not null.*group by.*order by .*desc.*desc.*asc limit/);
    expect(statements[0].params).toEqual(["2027-01-01", "2027-12-31", 100]);
    expect(table.map((r) => r.rank)).toEqual([1, 1, 3]);
  });

  it("ranks a player by how many are ahead, not by scanning the table", async () => {
    answers.push([row("me", 4, 0, "2027-02-01 00:00:00+00")], [[6200]]);
    expect(await getUserSeason("me")).toMatchObject({ userId: "me", points: 4, rank: 6201 });
    expect(statements).toHaveLength(2);
    expect(statements[0].params).toContain("me");
    expect(statements[1].sql).not.toContain("limit");
  });

  it("returns null before a player's first settled round", async () => {
    expect(await getUserSeason("me")).toBeNull();
    expect(statements).toHaveLength(1);
  });
});
