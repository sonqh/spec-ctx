// Covers: REQ-SKL-014, REQ-SKL-015, REQ-SKL-001, SCN-SKL-014-1, SCN-SKL-014-2, SCN-SKL-015-1
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const SKILL = readFileSync(join(REPO, "skills/specctx-run/SKILL.md"), "utf8");
const line = (start: string): string => SKILL.split("\n").find((l) => l.startsWith(start)) ?? "";
const rules = SKILL.slice(SKILL.indexOf("\n## Rules\n"));

describe("the skills and the questions in specctx-run", () => {
  test("SCN-SKL-014-1 the skill bullet names the record, the missing skill, and the two repairs", () => {
    const b = line("- `skill`");
    for (const part of ['`specctx ran <name> "<result>" --change <c>`', "does not have the skill", "repair the plan files directly", "`specctx task reopen <t> \"<why>\"`", "Never claim a review that did not run"]) expect(b, part).toContain(part);
    expect(b.indexOf("Last, run `specctx ran")).toBeGreaterThan(b.indexOf("`specctx task done <t>`"));
  });

  test("SCN-SKL-014-2 the rules say how a user adds a skill", () => {
    expect(rules).toContain("add its name to `plan` or `review` under `[skills]` in `spec-ctx.toml`");
  });

  test("SCN-SKL-015-1 one approval with the proposal, early questions, and the list of the choices", () => {
    expect(line("- `plan`")).toContain("Ask for the approval with the proposal alone.");
    expect(line("- `plan`")).toContain("with no second stop");
    expect(line("- `proposal.md`")).toContain("with the options and your recommendation");
    const ask = line("- Ask early.");
    for (const part of ["before the edit", '`specctx handoff ask --task <t> "<question>"`', "run `specctx next` and go on"]) expect(ask, part).toContain(part);
    expect(line("- Make each choice that is easy to undo")).toContain("List these choices at the end");
    expect(SKILL.split("\n").length - 1).toBeLessThan(60);
    // the learn step is gone (ADR-017)
    expect(SKILL).not.toMatch(/\blearn\b/);
  });

  test("REQ-SKL-015 a proposal that waits for its approval stays out of the commit of another change", () => {
    // task done lists each untracked file, so it also lists the proposal of a change that waits while other work goes on
    const work = line("- `work`");
    expect(work).toContain("look for files of this task in the list. Name each of them in the task line.");
    expect(work).toContain("A file of another change stays out, such as a proposal that waits for its approval.");
  });
});
