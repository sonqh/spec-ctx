// Covers: REQ-SKL-010, SCN-SKL-010-1, SCN-SKL-010-2
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parsePlan } from "../../src/lanes/plan.ts";
import { REPO } from "../helpers.ts";

const text = readFileSync(join(REPO, "skills/specctx-run/SKILL.md"), "utf8");
const bullet = (name: string): string => text.split("\n").find((l) => l.startsWith(`- \`${name}\``))!;

describe("lanes in specctx-run", () => {
  test("SCN-SKL-010-1 the start, stop, and tasks.md parts name the lanes", () => {
    expect(bullet("start")).toContain("exits 1");
    expect(bullet("start")).toContain("run `specctx next` again");
    expect(bullet("start")).toMatch(/Only a human uses `--here`/);
    expect(bullet("stop")).toContain("`lanes_busy`");
    expect(bullet("stop")).toContain("no failure");
    expect(bullet("tasks.md")).toContain("`After: 1`");
    // group numbers only, and one lane of another change for a shared file (REQ-SKL-012). The reference holds the other forms.
    expect(bullet("tasks.md")).not.toMatch(/After: \d*\/|After: none/);
  });

  test("SCN-SKL-010-2 the stop bullet names merge_first and leaves the next run to the user", () => {
    expect(bullet("stop")).toContain("`merge_first`");
    expect(bullet("stop")).toMatch(/Never run `specctx next` again by yourself/);
  });

  test("the template shows an After line that the engine reads", () => {
    const template = readFileSync(join(REPO, "schemas/spec-driven-ids/templates/tasks.md"), "utf8");
    const plan = parsePlan(template);
    expect(plan.afterLines.map((l) => [l.group, l.ok])).toEqual([["2", true]]);
  });
});
