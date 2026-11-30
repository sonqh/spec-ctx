// Covers: REQ-SKL-008, SCN-SKL-008-1, SCN-SKL-008-2
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO } from "../helpers.ts";

const read = (rel: string): string => readFileSync(join(REPO, rel), "utf8");
const SKILL = read("skills/specctx-run/SKILL.md");

/** The plan bullet and the Planning artifacts section, as the skill writes them. */
function planText(): string {
  const bullet = SKILL.split("\n").find((l) => l.startsWith("- `plan`:"))!;
  const from = SKILL.indexOf("## Planning artifacts");
  const section = SKILL.slice(from, SKILL.indexOf("\n## ", from + 5));
  return `${bullet}\n${section}`;
}

describe("the planning steps of specctx-run", () => {
  test("SCN-SKL-008-1 the plan text gives the steps and names no OpenSpec command", () => {
    const text = planText();
    for (const s of ["new change", "specctx context", "proposal.md", "specs/<capability>/spec.md", "design.md", "tasks.md"]) expect(text, s).toContain(s);
    // the one allowed mention is the ban on `openspec show`. No other `openspec <word>` and no npx run of it.
    expect(/openspec (?!show\b)[a-z]/i.test(text.replace(/openspec-propose/g, ""))).toBe(false);
    expect(text).not.toContain("@fission-ai");
    expect(text).not.toContain("gate runs the OpenSpec validate");
  });

  test("SCN-SKL-008-2 the installed copies equal the skill", () => {
    for (const dir of [".claude", ".agents"]) expect(read(`${dir}/skills/specctx-run/SKILL.md`)).toBe(SKILL);
  });
});
