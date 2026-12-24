// Covers: REQ-SKL-012, SCN-SKL-012-1, SCN-SKL-012-2
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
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
    for (const part of ["changelog", "docs", "full CI run"]) expect(last, part).toContain(part);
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

  test("SCN-SKL-012-2 the design template has the section with the four questions", () => {
    const template = read("schemas/spec-driven-ids/templates/design.md");
    const from = template.indexOf("\n## Lanes\n");
    expect(from).toBeGreaterThan(0);
    inOrder(template.slice(from + 1, template.indexOf("\n## ", from + 5)), QUESTIONS);
  });
});
