// Covers: REQ-SKL-011, SCN-SKL-011-1, SCN-SKL-011-2, SCN-SKL-011-3, SCN-SKL-011-4
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const text = readFileSync(join(REPO, "skills/specctx-run/SKILL.md"), "utf8");
const bullet = (name: string): string => text.split("\n").find((l) => l.startsWith(`- \`${name}\`:`)) ?? "";
const rules = text.slice(text.indexOf("\n## Rules"));

describe("skills and lessons in specctx-run", () => {
  test("SCN-SKL-011-1 the two bullets and the rules hold the commands", () => {
    const skill = bullet("skill");
    expect(skill).toContain('specctx ran <name> "<result>" --change <c>');
    expect(skill).toContain("does not have the skill");
    expect(skill).toContain("true result");

    const learn = bullet("learn");
    expect(learn).toContain('specctx learn none "<why>" --change <c>');
    expect(learn).toContain('specctx learn test <file> "<fault>" --run "<command>" --change <c>');
    expect(learn).toContain('specctx learn propose "<fix>" --change <c>');

    expect(rules).toMatch(/corrects you, run `specctx learn note "<what was wrong>"` at once/);
    expect(rules).toContain("No lesson edits a test, a Verify, a skill, or a gate");
  });

  test("SCN-SKL-011-2 the plan files take a direct repair, code goes through the task, and ran is last", () => {
    const skill = bullet("skill");
    const order = ["`skill_plan`", "repair the plan files directly", "`skill_review`", "specctx task reopen <t>", "specctx task done <t>", "specctx ran <name>"];
    const at = order.map((s) => skill.indexOf(s));
    for (const [i, s] of order.entries()) expect(at[i], s).toBeGreaterThan(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(skill).toMatch(/last, run `specctx ran /i);
  });

  test("SCN-SKL-011-3 the plan bullet takes a proposal after a request of the user, and drops an unwanted one", () => {
    const plan = bullet("plan");
    expect(plan).toContain("`proposal_open`");
    expect(plan).toContain("A request of the user comes first");
    expect(plan).toContain('specctx learn drop <key> "<why>"');
    expect(plan).toContain("remove the change folder");
  });

  test("SCN-SKL-011-4 a skill for each plan or review goes to the config", () => {
    expect(rules).toMatch(/skill at each plan or review, add its name to .*`\[skills\]` in `spec-ctx.toml`/);
  });
});
