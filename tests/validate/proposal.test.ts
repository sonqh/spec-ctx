// Covers: REQ-CHK-019, SCN-CHK-019-1
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateProposal } from "../../src/validate/proposal.ts";
import { loadGoldens } from "../archive/golden.ts";

const WARN = /^ {2}⚠ (.*)$/;

/** The proposal warnings of an archive output, without the delta warning that the change rules own. */
function proposalWarnings(output: string): string[] {
  const lines = output.split("\n");
  const at = lines.findIndex((l) => l.startsWith("Proposal warnings in proposal.md"));
  if (at === -1) return [];
  const out: string[] = [];
  for (const l of lines.slice(at + 1)) {
    const m = WARN.exec(l);
    if (!m) break;
    if (!m[1]!.startsWith("Change must have at least one delta")) out.push(m[1]!);
  }
  return out;
}

describe("proposal rules", () => {
  test("SCN-CHK-019-1 every fixture proposal gives the warnings of OpenSpec 2.2.0", () => {
    const goldens = loadGoldens();
    expect(goldens.length).toBeGreaterThan(25);
    for (const g of goldens) {
      const text = readFileSync(join(g.dir, "openspec/changes", g.change, "proposal.md"), "utf8");
      expect(validateProposal(text).map((i) => i.message), g.name).toEqual(proposalWarnings(g.output));
    }
  });

  test("SCN-CHK-019-1 a 50 character Why and a What Changes list give no issue", () => {
    const why = "x".repeat(50);
    expect(validateProposal(`## Why\n\n${why}\n\n## What Changes\n\n- One change.\n`)).toEqual([]);
    expect(validateProposal(`## Why\n\n${"x".repeat(49)}\n\n## What Changes\n\n- One.\n`).map((i) => i.message)).toEqual(["Why section must be at least 50 characters"]);
    expect(validateProposal(`## Why\n\n${"x".repeat(1001)}\n\n## What Changes\n\n- One.\n`).map((i) => i.message)).toEqual(["Why section should not exceed 1000 characters"]);
    expect(validateProposal(`## Why\n\n${why}\n\n## What Changes\n`)).toHaveLength(1);
  });

  test("a fenced header is text and a CRLF file reads the same", () => {
    const text = "## Why\r\n\r\n```\r\n## What Changes\r\n```\r\n\r\nA reason that is long enough to pass the fifty character rule.\r\n";
    expect(validateProposal(text).map((i) => i.message)[0]).toContain("Change must have a What Changes section");
  });
});
