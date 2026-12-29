// Covers: REQ-GOV-037, SCN-GOV-037-2, SCN-GOV-037-3, SCN-GOV-037-5
// The record holds the promise of docs/compatibility.md. An edit of the record is an edit of the promise.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { RULES } from "../../src/check/hints.ts";
import { COMMAND_FLAGS, COMMANDS } from "../../src/cli/args.ts";
import { findHelp } from "../../src/cli/help.ts";
import { parsePlan } from "../../src/lanes/plan.ts";
import { ACTIONS } from "../../src/loop/next.ts";
import { REPO } from "../helpers.ts";

interface Record_ {
  commands: Record<string, { exit: number[]; flags: Record<string, string>; json: Record<string, string> | null }>;
  left_out: string[];
  actions: string[];
  rules: { hard: string[]; advisory: string[] };
  after: { valid: Record<string, unknown[]>; invalid: string[] };
}
const RECORD = JSON.parse(readFileSync(join(REPO, "tests/fixtures/compatibility/record.json"), "utf8")) as Record_;

describe("compatibility record", () => {
  test("SCN-GOV-037-2 each command is in the promise or in the list that it leaves out", () => {
    expect([...Object.keys(RECORD.commands), ...RECORD.left_out].sort()).toEqual([...COMMANDS].sort());
  });

  for (const [name, r] of Object.entries(RECORD.commands)) {
    test(`SCN-GOV-037-2 the flags and exit codes of ${name}`, () => {
      expect(COMMAND_FLAGS[name]).toEqual(r.flags);
      expect(findHelp(name)!.exit.map(([code]) => Number(code))).toEqual(r.exit);
    });
  }

  test("SCN-GOV-037-3 the actions of next", () => {
    expect([...ACTIONS]).toEqual(RECORD.actions);
  });

  test("SCN-GOV-037-3 the rules of check", () => {
    const of = (level: string): string[] => Object.keys(RULES).filter((r) => RULES[r]!.level === level).sort();
    expect({ hard: of("hard"), advisory: of("advisory") }).toEqual(RECORD.rules);
  });

  const plan = (line: string): ReturnType<typeof parsePlan> => parsePlan(`## 1. A\n\n- [ ] 1.1 a\n\n## 2. B\n\n${line}\n\n- [ ] 2.1 b\n`);

  for (const [line, items] of Object.entries(RECORD.after.valid)) {
    test(`SCN-GOV-037-5 the line ${line}`, () => {
      const p = plan(line);
      expect(p.afterLines.map((l) => l.ok)).toEqual([true]);
      expect(p.lanes[1]!.after as unknown[]).toEqual(items);
    });
  }

  for (const line of RECORD.after.invalid) {
    test(`SCN-GOV-037-5 the invalid line ${line}`, () => {
      const p = plan(line);
      expect(p.afterLines.map((l) => l.ok)).toEqual([false]);
      expect(p.lanes[1]!.after).toBeNull();
    });
  }

  test("SCN-GOV-037-5 with no line, a group has no items and waits for all groups before it", () => {
    expect(plan("").lanes[1]!.after).toBeNull();
  });
});
