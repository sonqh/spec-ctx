// Covers: REQ-SKL-012, SCN-SKL-012-1, SCN-SKL-012-2, SCN-SKL-012-3
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parsePlan, waitsFor } from "../../src/lanes/plan.ts";
import { REPO } from "../helpers.ts";

const read = (rel: string): string => readFileSync(join(REPO, rel), "utf8");
const SKILL = read("skills/specctx-run/SKILL.md");
const bullet = (name: string): string => SKILL.split("\n").find((l) => l.startsWith(`- \`${name}\``)) ?? "";

/** The four questions of REQ-SKL-012, in their order. */
const QUESTIONS = ["What must finish first?", "Which groups are independent?", "Who owns a file that two groups need?", "Is one group enough?"];

function inOrder(text: string, parts: string[]): void {
  let from = 0;
  for (const p of parts) {
    const at = text.indexOf(p, from);
    expect(at, `${p} after ${text.slice(Math.max(0, from - 40), from)}`).toBeGreaterThanOrEqual(0);
    from = at + p.length;
  }
}

describe("the division of a plan in specctx-run", () => {
  test("SCN-SKL-012-1 the plan bullet runs lanes before the proposal", () => {
    inOrder(bullet("plan"), ["`specctx lanes`", "Write each artifact"]);
  });

  test("SCN-SKL-012-1 the design.md bullet has the section and the four questions", () => {
    inOrder(bullet("design.md"), ["`## Lanes`", ...QUESTIONS]);
  });

  test("SCN-SKL-012-1 the tasks.md bullet has the last group, the second run of lanes, and the limit", () => {
    const tasks = bullet("tasks.md");
    const last = tasks.split(". ").find((l) => l.includes("one last group")) ?? "";
    expect(last).toContain("docs");
    inOrder(tasks, ["After you write `tasks.md`, and after each new split, run `specctx lanes`", "two thirds", "split again", "`## Lanes`"]);
    // a plan with an order that cannot work has no score
    expect(tasks).toContain("`bad-after`");
  });

  test("SCN-SKL-012-1 the ask bullet shows the lanes with the plan question", () => {
    inOrder(bullet("ask"), ["plan question", "`specctx lanes`", "plan changed after the question", "reject"]);
  });

  test("SCN-SKL-012-1 the skill stays under 60 lines", () => {
    expect(SKILL.split("\n").length - 1).toBeLessThan(60);
  });

  test("SCN-SKL-012-3 the tasks.md bullet says what to do with a file of another change", () => {
    const tasks = bullet("tasks.md");
    inOrder(tasks, ["Name each file that a task changes in a code span", "any other file without a code span"]);
    inOrder(tasks, ["`specctx lanes` also lists the files", "another change", "later group", "`After: 1, 005/2`", "own earlier groups", "folder", "`with`"]);
    // the line replaces the default order, so the example names a group here and a lane of another change
    const plan = parsePlan("## 1. A\n- [ ] 1.1 a\n## 2. B\nAfter: 1, 005/2\n- [ ] 2.1 b");
    expect(waitsFor(plan, plan.lanes[1]!)).toEqual([{ kind: "group", group: "1" }, { kind: "lane", change: "005", group: "2" }]);
  });

  test("SCN-SKL-012-2 the design template has the section with the four questions", () => {
    const template = read("schemas/spec-driven-ids/templates/design.md");
    const from = template.indexOf("\n## Lanes\n");
    expect(from).toBeGreaterThan(0);
    inOrder(template.slice(from + 1, template.indexOf("\n## ", from + 5)), QUESTIONS);
  });
});
