// Covers: REQ-LOOP-043, SCN-LOOP-043-1, SCN-LOOP-043-2, SCN-LOOP-043-3, SCN-LOOP-043-4, SCN-LOOP-043-5, SCN-LOOP-043-6, SCN-LOOP-043-7
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";
import { put, repo, type Repo } from "../git/repo.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

const task = (num: string, path: string | null, box = " "): string => `- [${box}] ${num} Edit ${path === null ? "it" : `\`${path}\``} [REQ-SEA-001] Verify: \`true\``;
const group = (n: number, after: string | null, ...tasks: string[]): string => [`## ${n}. Lane ${n}`, "", ...(after === null ? [] : [`After: ${after}`, ""]), ...tasks, ""].join("\n");

const HEAD = "Lanes that share a file do not run at the same time. The shared files and their tasks:";

interface Shop {
  r: Repo;
  /** write the plan of one change, with its approval */
  plan: (change: string, ...groups: string[]) => void;
  /** the first line of `lanes`, and what follows the lines of the lanes, their changes, and their scores */
  lanes: (...args: string[]) => Promise<{ first: string; list: string[]; out: string }>;
  /** the lines of `check --strict` on the overlap of two lanes */
  overlaps: () => Promise<string[]>;
}

function make(): Shop {
  const r = repo();
  const p = new Project(null);
  cleanups.push(r.cleanup, () => p.cleanup());
  put(r.top, "spec-ctx.toml", "");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, ".gitignore", ".ctx/index.json\n");
  return {
    r,
    plan: (change, ...groups) => {
      put(r.top, `openspec/changes/${change}/tasks.md`, groups.join("\n"));
      const n = Number(change.slice(0, 3));
      put(r.top, `.ctx/questions/${n}-abcdef.json`, JSON.stringify({ n, asked_at: "2026-01-01T00:00:00Z", task: change, text: "plan?", status: "resolved", stage: "plan", verdict: "approved" }));
    },
    lanes: async (...args) => {
      const res = await p.runIn(r.top, "lanes", ...args);
      expect(res).toMatchObject({ code: 0, err: "" });
      const lines = res.out.split("\n").slice(0, -1);
      const at = lines.findIndex((l) => l === HEAD || /^Lanes? \S/.test(l));
      return { first: lines[0]!, list: at < 0 ? [] : lines.slice(at), out: res.out };
    },
    overlaps: async () => (await p.runIn(r.top, "check", "--strict")).out.split("\n").filter((l) => l.includes("lane-overlap")),
  };
}

describe("files that keep lanes apart", () => {
  test("SCN-LOOP-043-1 two changes with one file", async () => {
    const { plan, lanes } = make();
    plan("001-shop", group(1, null, task("1.1", "src/page.ts"), task("1.2", "src/cart.ts")), group(2, null, task("2.1", "src/cart.ts")));
    plan("002-pay", group(1, null, task("1.1", "src/cart.ts"), task("1.2", "src/pay.ts")));
    const { first, list } = await lanes();
    expect(first).toBe("1 lane can start now.");
    expect(list).toEqual([HEAD, "  src/cart.ts  001/1.2, 001/2.1, 002/1.1"]);
  });

  test("SCN-LOOP-043-2 the shared task moves into a later group", async () => {
    const { plan, lanes } = make();
    plan("001-shop", group(1, null, task("1.1", "src/page.ts"), task("1.2", "src/cart.ts")), group(2, null, task("2.1", "src/cart.ts")));
    // group 2 waits for the first lane of 001 only, so the second one can still meet it
    plan("002-pay", group(1, null, task("1.1", "src/pay.ts")), group(2, "001/1", task("2.1", "src/cart.ts")));
    expect(await lanes()).toMatchObject({ first: "2 lanes can start now.", list: [HEAD, "  src/cart.ts  001/2.1, 002/2.1"] });
    plan("002-pay", group(1, null, task("1.1", "src/pay.ts")), group(2, "001/2", task("2.1", "src/cart.ts")));
    expect(await lanes()).toMatchObject({ first: "2 lanes can start now.", list: [] });
    // the first change can also wait for the second one
    plan("001-shop", group(1, "002/1", task("1.1", "src/cart.ts")));
    plan("002-pay", group(1, null, task("1.1", "src/cart.ts")));
    expect(await lanes()).toMatchObject({ first: "1 lane can start now.", list: [] });
  });

  test("SCN-LOOP-043-3 a folder, and the whole project", async () => {
    const { plan, lanes } = make();
    plan("001-shop", group(1, null, task("1.1", "src/a.ts")));
    plan("002-pay", group(1, null, task("1.1", "src/b.ts")));
    plan("003-docs", group(1, null, task("1.1", "src/**")));
    // 001 and 002 can run at the same time, so the line must not say that they meet
    expect(await lanes()).toMatchObject({ first: "2 lanes can start now.", list: [HEAD, "  src  003/1.1 with 001/1.1, 002/1.1"] });
    plan("004-more", group(1, null, task("1.1", "src/"), task("1.2", "*.md")));
    expect((await lanes()).list).toEqual([
      HEAD,
      "  the whole project  004/1.2 with 001/1.1, 002/1.1, 003/1.1",
      "  src  003/1.1, 004/1.1 with 001/1.1, 002/1.1",
    ]);
  });

  test("SCN-LOOP-043-4 a lane that names no path", async () => {
    const { plan, lanes } = make();
    plan("001-shop", group(1, null, task("1.1", "src/a.ts")));
    plan("002-pay", group(1, null, task("1.1", null)));
    expect(await lanes()).toMatchObject({ first: "1 lane can start now.", list: ["Lane 002/1 names no file, so it runs alone."] });
    plan("003-docs", group(1, null, task("1.1", null)));
    plan("004-more", group(1, null, task("1.1", "src/a.ts")));
    expect((await lanes()).list).toEqual([HEAD, "  src/a.ts  001/1.1, 004/1.1", "Lanes 002/1, 003/1 name no file, so each one runs alone."]);
  });

  test("SCN-LOOP-043-5 a closed lane, an order through a third lane, a branch, and JSON", async () => {
    const { r, plan, lanes } = make();
    const A = [group(1, null, task("1.1", "src/a.ts"))];
    plan("001-shop", ...A);
    r.commit();
    r.branch("other", { "openspec/changes/009-old/tasks.md": group(1, null, task("1.1", "src/a.ts")) });
    const branch = await lanes();
    expect(branch.out).toContain("009-old  only in branch other  1 lane\n");
    expect(branch.list).toEqual([]);

    plan("002-pay", ...A);
    expect((await lanes()).list).toEqual([HEAD, "  src/a.ts  001/1.1, 002/1.1"]);
    expect((await lanes("--json")).out).not.toContain("at the same time");
    plan("002-pay", group(1, null, task("1.1", "src/a.ts", "x")));
    expect((await lanes()).list).toEqual([]);

    plan("002-pay", group(1, "003/1", task("1.1", "src/a.ts")));
    plan("003-docs", group(1, "001", task("1.1", "src/c.ts")));
    expect((await lanes()).list).toEqual([]);
  });

  test("SCN-LOOP-043-6 one change", async () => {
    const { plan, lanes } = make();
    plan("001-shop", group(1, null, task("1.1", "src/a.ts")));
    plan("002-pay", group(1, null, task("1.1", "src/a.ts")));
    plan("003-docs", group(1, "none", task("1.1", "src/c.ts")), group(2, "none", task("2.1", "src/c.ts")));
    expect((await lanes("--change", "003")).list).toEqual([HEAD, "  src/c.ts  003/1.1, 003/2.1"]);
    expect((await lanes("--change", "002-pay")).list).toEqual([HEAD, "  src/a.ts  001/1.1, 002/1.1"]);
    expect((await lanes()).list).toEqual([HEAD, "  src/a.ts  001/1.1, 002/1.1", "  src/c.ts  003/1.1, 003/2.1"]);
  });

  test("SCN-LOOP-043-7 a closed lane puts no two lanes in order", async () => {
    const { plan, lanes, overlaps } = make();
    // lane 3 waited for lane 2, and lane 2 waited for lane 1. Lane 2 is closed, and a task of lane 1 is open again.
    const shop = (two: string): void => plan("001-shop", group(1, null, task("1.1", "src/a.ts")), group(2, "1", task("2.1", "src/b.ts", two)), group(3, "2", task("3.1", "src/a.ts")));
    shop(" ");
    expect(await lanes()).toMatchObject({ first: "1 lane can start now.", list: [] });
    shop("x");
    const { first, list, out } = await lanes();
    expect(first).toBe("1 lane can start now.");
    expect(out.match(/^001\/\d  ready /gm)).toHaveLength(2);
    expect(list).toEqual([HEAD, "  src/a.ts  001/1.1, 001/3.1"]);
    // the plan still has its order, so `check` reports nothing
    expect(await overlaps()).toEqual([]);
  });

  test("an entry of the changes folder that nobody can read hides no list", async () => {
    const { r, plan, lanes } = make();
    plan("001-shop", group(1, null, task("1.1", "src/a.ts")));
    plan("002-pay", group(1, null, task("1.1", "src/a.ts")));
    symlinkSync("nowhere", join(r.top, "openspec/changes/broken"));
    expect((await lanes()).list).toEqual([HEAD, "  src/a.ts  001/1.1, 002/1.1"]);
  });

  test("a closed task of an open lane counts, as in the rule that holds a lane back", async () => {
    const { plan, lanes } = make();
    plan("001-shop", group(1, null, task("1.1", "src/a.ts", "x"), task("1.2", "src/b.ts")));
    plan("002-pay", group(1, null, task("1.1", "src/a.ts")));
    expect(await lanes()).toMatchObject({ first: "1 lane can start now.", list: [HEAD, "  src/a.ts  001/1.1, 002/1.1"] });
  });
});
