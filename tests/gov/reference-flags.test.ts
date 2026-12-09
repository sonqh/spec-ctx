// Covers: REQ-GOV-029, SCN-GOV-029-1
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { COMMAND_FLAGS, GLOBAL_FLAGS } from "../../src/cli/args.ts";
import { REPO } from "../helpers.ts";

/** The text of one `###` section of docs/reference.md. */
function section(title: string): string {
  const text = readFileSync(join(REPO, "docs/reference.md"), "utf8");
  const start = text.indexOf(`\n### ${title}\n`);
  expect(start, title).toBeGreaterThan(-1);
  const end = text.slice(start + 1).search(/\n#{2,3} /);
  return end === -1 ? text.slice(start) : text.slice(start, start + 1 + end);
}

describe("reference init flags", () => {
  test("SCN-GOV-029-1 each flag of Fresh project is one that init accepts", () => {
    const text = section("Fresh project");
    const accepted = new Set([...Object.keys(COMMAND_FLAGS.init!), ...Object.keys(GLOBAL_FLAGS)]);
    // the flags on lines that name init. Another command such as `gate --strict` has its own flags.
    const lines = text.split("\n").filter((l) => /\binit\b/.test(l));
    const named = lines.flatMap((l) => [...l.matchAll(/(?<![\w-])--([a-z][a-z-]*)/g)].map((m) => m[1]!));
    expect(named.length).toBeGreaterThan(0);
    for (const f of named) expect(accepted.has(f), `--${f}`).toBe(true);
    expect(text).not.toContain("--tools");
    expect(text).not.toContain("--no-animation");
  });
});
