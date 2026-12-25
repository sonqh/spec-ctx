// Covers: REQ-SKL-016, SCN-SKL-016-1, SCN-SKL-016-2
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const SKILL = readFileSync(join(REPO, "skills/specctx-run/SKILL.md"), "utf8");
const bullet = (name: string): string => SKILL.split("\n").find((l) => l.startsWith(`- \`${name}\``)) ?? "";

// The skill told agents to put the full run into the last task. Two changes at one time then took 11 full runs.
describe("one full test run for each change", () => {
  test("SCN-SKL-016-1 a Verify runs the tests of its task, and no group holds the full run or the changelog", () => {
    const tasks = bullet("tasks.md");
    expect(tasks).toContain("A Verify runs the tests of its task, never the full tests of the project.");
    expect(tasks).not.toMatch(/changelog|full CI/i);
  });

  test("SCN-SKL-016-2 the gate bullet holds the one run, the exception, and the repair", () => {
    const gate = bullet("gate");
    const from = gate.indexOf("Then run the full tests of the project once");
    expect(from).toBeGreaterThan(gate.indexOf("until it exits 0"));
    const rest = gate.slice(from);
    expect(rest).toContain("unless a step under `operations.archive.guidance` runs them");
    expect(rest).toContain('`specctx task reopen <t> "<why>"`');
  });
});
