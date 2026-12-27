// Covers: REQ-LOOP-029, REQ-LOOP-030, SCN-LOOP-029-1, SCN-LOOP-029-2, SCN-LOOP-029-3, SCN-LOOP-029-4, SCN-LOOP-029-5, SCN-LOOP-030-1, SCN-LOOP-030-2, SCN-LOOP-030-3, SCN-LOOP-030-4
import { describe, expect, test } from "vitest";
import { afterItem, overlapOf, parsePlan, waitsFor, type Plan } from "../../src/lanes/plan.ts";

const task = (num: string, text = "work", box = " "): string => `- [${box}] ${num} ${text}`;
const group = (n: number, after: string | null, ...tasks: string[]): string =>
  [`## ${n}. Group ${n}`, "", ...(after === null ? [] : [`After: ${after}`, ""]), ...tasks, ""].join("\n");
const plan = (...groups: string[]): Plan => parsePlan(groups.join("\n"));
const waits = (p: Plan): Record<string, string[]> =>
  Object.fromEntries(p.lanes.map((l) => [l.group, waitsFor(p, l).map((i) => (i.kind === "group" ? i.group : i.kind === "lane" ? `${i.change}/${i.group}` : i.change))]));
const files = (...tasks: string[]): string[] => plan(group(1, null, ...tasks)).lanes[0]!.files;
const lane = (...paths: string[]): string[] => files(task("1.1", paths.map((p) => `\`${p}\``).join(" ")));

describe("order of the lanes", () => {
  test("SCN-LOOP-029-1 no label: each group waits for all earlier groups", () => {
    const p = plan(group(1, null, task("1.1")), group(2, null, task("2.1")), group(3, null, task("3.1")));
    expect(waits(p)).toEqual({ "1": [], "2": ["1"], "3": ["1", "2"] });
  });

  test("SCN-LOOP-029-2 two free lanes", () => {
    const p = plan(group(1, null, task("1.1")), group(2, "1", task("2.1")), group(3, "1", task("3.1")), group(4, null, task("4.1")));
    expect(waits(p)).toEqual({ "1": [], "2": ["1"], "3": ["1"], "4": ["1", "2", "3"] });
  });

  test("SCN-LOOP-029-3 none, another lane, and a change key", () => {
    const p = plan(group(1, null, task("1.1")), group(2, "none", task("2.1")), group(3, "1, 007/2, 006", task("3.1")));
    expect(waits(p)).toEqual({ "1": [], "2": [], "3": ["1", "007/2", "006"] });
  });

  test("SCN-LOOP-029-4 After: in a task line changes nothing", () => {
    const p = plan(group(1, null, task("1.1")), group(2, null, task("2.1", "keep the text `After: none` and After: none")));
    expect(waits(p)).toEqual({ "1": [], "2": ["1"] });
    expect(p.afterLines).toEqual([]);
  });

  test("SCN-LOOP-029-5 no heading", () => {
    const p = parsePlan([task("1.1"), task("2.1")].join("\n"));
    expect(p.lanes.map((l) => l.group)).toEqual(["1", "2"]);
    expect(waits(p)).toEqual({ "1": [], "2": ["1"] });
  });

  test("tasks keep their number, box, line, and requirements, and a fence is a sample", () => {
    const p = parsePlan(["## 1. A", task("1.1", "x [REQ-AAA-001] [REQ-AAA-002, REQ-AAA-003]", "x"), "```", task("1.9"), "After: none", "```", task("1.2")].join("\n"));
    expect(p.lanes[0]!.title).toBe("A");
    expect(p.lanes[0]!.tasks.map((t) => [t.num, t.done, t.line, t.reqs])).toEqual([
      ["1.1", true, 2, ["REQ-AAA-001", "REQ-AAA-002", "REQ-AAA-003"]],
      ["1.2", false, 7, []],
    ]);
    expect(p.afterLines).toEqual([]);
  });

  test("a line in another form is reported and does not change the order", () => {
    const text = ["## 1. A", task("1.1"), "## 2. B", "after: none", task("2.1"), "After: none", "## 3. C", "After: 1 2", task("3.1"), "## 4. D", "After: 1", "After: 2", task("4.1")].join("\n");
    const p = parsePlan(text);
    expect(p.afterLines.map((a) => [a.line, a.ok])).toEqual([[4, false], [6, false], [8, false], [11, true], [12, false]]);
    expect(waits(p)).toEqual({ "1": [], "2": ["1"], "3": ["1", "2"], "4": ["1"] });
  });

  test("an item is a group, a lane, or a change", () => {
    expect(afterItem("7")).toEqual({ kind: "group", group: "7" });
    expect(afterItem("002")).toEqual({ kind: "change", change: "002" });
    expect(afterItem("add-x")).toEqual({ kind: "change", change: "add-x" });
    expect(afterItem("002/3")).toEqual({ kind: "lane", change: "002", group: "3" });
    for (const bad of ["", "a b", "a/b", "1/2/3", "none"]) expect(afterItem(bad)).toBeNull();
  });
});

describe("files of a lane", () => {
  test("SCN-LOOP-030-1 equal path and folder", () => {
    const a = lane("src/a.ts");
    const b = lane("src/**");
    const c = lane("docs/a.md");
    expect(overlapOf(a, b)).toEqual(["src/a.ts"]);
    expect(overlapOf(a, c)).toBeNull();
    expect(overlapOf(b, c)).toBeNull();
  });

  test("SCN-LOOP-030-2 similar names do not overlap", () => {
    expect(overlapOf(lane("src/git"), lane("src/github.ts"))).toBeNull();
    expect(overlapOf(lane("src/git/"), lane("./src/git/refs.ts"))).toEqual(["src/git/refs.ts"]);
  });

  test("SCN-LOOP-030-3 a lane with no path overlaps with every lane", () => {
    const verifyOnly = files(task("1.1", "do it Verify: `bun test tests/a.test.ts` `src/b.ts`"));
    const version = lane("0.8.0", "v1.2.3", "next --change", "REQ-AAA-001", "task");
    expect(verifyOnly).toEqual([]);
    expect(version).toEqual([]);
    expect(overlapOf(verifyOnly, lane("src/a.ts"))).toEqual([]);
    expect(overlapOf(lane("src/a.ts"), version)).toEqual([]);
  });

  test("SCN-LOOP-030-4 a glob with no folder is the whole project", () => {
    for (const glob of ["*.md", "**/x.ts"]) {
      expect(lane(glob)).toEqual(["."]);
      expect(overlapOf(lane(glob), lane("src/a.ts"))).toEqual(["src/a.ts"]);
    }
  });

  test("REQ-LOOP-030 a task pattern with groups of its own keeps the files and the requirements of a task", () => {
    const text = group(1, null, task("1.1.1", "Edit `src/a.ts` [REQ-AAA-001] Verify: `true`"));
    for (const pattern of ["\\d+(\\.\\d+)+", "(\\d+)\\.(\\d+)\\.(\\d+)", "\\d+(?:\\.\\d+)+"]) {
      const t = parsePlan(text, pattern).lanes[0]!.tasks[0]!;
      expect([t.num, t.files, t.reqs], pattern).toEqual(["1.1.1", ["src/a.ts"], ["REQ-AAA-001"]]);
    }
  });

  test("the files of all tasks of a lane, sorted, with no Verify command", () => {
    expect(files(task("1.1", "`src/b.ts` and `docs/x*.md` Verify: `bun test tests/c.test.ts`"), task("1.2", "`src/a.ts`, `src/b.ts`"))).toEqual(["docs", "src/a.ts", "src/b.ts"]);
  });
});
