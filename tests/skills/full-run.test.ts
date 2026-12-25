// Covers: REQ-SKL-016, SCN-SKL-016-1, SCN-SKL-016-2
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const SKILL = readFileSync(join(REPO, "skills/specctx-run/SKILL.md"), "utf8");
const bullet = (name: string): string => SKILL.split("\n").find((l) => l.startsWith(`- \`${name}\``)) ?? "";

// The skill told agents to put the full run into the last task. Two changes at one time then took 11 full runs.
describe("one full test run for each change", () => {
  test("SCN-SKL-016-1 a Verify runs the tests of its task, and the last group holds only the docs", () => {
    const tasks = bullet("tasks.md");
    expect(tasks).toContain("Put the docs into one last group. A Verify runs the tests of its task, never the full tests of the project.");
    expect(tasks).not.toMatch(/changelog|full CI/i);
  });

  // `next` goes on to the archive as soon as the gate passed. So the tests come first, and a session that ends between the two runs them again.
  test("SCN-SKL-016-2 the gate bullet holds the one run before the gate, the exception, and the repair", () => {
    const gate = bullet("gate");
    let from = 0;
    for (const part of ["with `state: gate_due`, first run the full tests of the project once", "Only when `[loop] archive` is `auto`", "`operations.archive.guidance`", '`specctx task reopen <t> "<why>"`', "Then run `specctx gate --strict`"]) {
      const at = gate.indexOf(part, from);
      expect(at, part).toBeGreaterThanOrEqual(0);
      from = at + part.length;
    }
  });
});
