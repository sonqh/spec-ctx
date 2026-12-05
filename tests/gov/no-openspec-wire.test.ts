// Covers: REQ-GOV-015, REQ-GOV-004, SCN-GOV-015-1, SCN-GOV-015-3
// SCN-GOV-015-1 is proved by the run of ci:local itself (task 6.3). This file proves the wiring that the run needs.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const read = (rel: string): string => readFileSync(join(REPO, rel), "utf8");

// The four scripts that record the goldens of OpenSpec 2.2.0 pin it on purpose.
const RECORDERS = ["archive", "validate", "planning", "replay"].map((n) => `scripts/record-${n}-goldens.mjs`);
// REQ-GOV-015 the two scripts of change 084 start upstream on purpose. The workflow runs node scripts and npm view only.
const UPSTREAM_SCRIPTS = ["scripts/upstream-lib.mjs", "scripts/upstream-check.mjs"];
const SELF = ["tests/gov/no-openspec-wire.test.ts", "tests/gov/no-openspec.test.ts", "scripts/no-openspec.sh", ...UPSTREAM_SCRIPTS];

function files(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(join(REPO, dir)).sort()) {
    const rel = `${dir}/${n}`;
    if (rel === "tests/fixtures" || n === "node_modules") continue;
    if (statSync(join(REPO, rel)).isDirectory()) out.push(...files(rel));
    else if (/\.(sh|mjs|ts|yml)$/.test(n)) out.push(rel);
  }
  return out;
}

/** A line that runs the OpenSpec CLI: an npx call that names it, a call through a shell variable, or a bare `openspec <verb>`. */
const CALL = /(^|[;&|(]|\$\()\s*(npx\b[^\n]*(fission-ai|openspec)|\$openspec\b|openspec (validate|archive|init|new|status|instructions|show)\b)|spawn(Sync)?\(\s*["']npx["'][^\n]*(fission-ai|openspec)/;

describe("no OpenSpec CLI in CI", () => {
  test("SCN-GOV-015-3 ci-local.sh and ci.yml both set up and assert the shim", () => {
    for (const f of ["scripts/ci-local.sh", ".github/workflows/ci.yml"]) {
      const t = read(f);
      expect(t, f).toContain("bash scripts/no-openspec.sh setup");
      expect(t, f).toContain("bash scripts/no-openspec.sh assert");
      expect(t.indexOf("scripts/no-openspec.sh setup"), f).toBeLessThan(t.indexOf("bun run test"));
      expect(t.lastIndexOf("scripts/no-openspec.sh assert"), f).toBeGreaterThan(t.indexOf("bun run test"));
    }
  });

  test("SCN-GOV-015-3 no other test, script, or workflow runs the OpenSpec CLI", () => {
    const hits: string[] = [];
    for (const f of [...files("tests"), ...files("scripts"), ...files(".github")]) {
      if (RECORDERS.includes(f) || SELF.includes(f)) continue;
      read(f).split("\n").forEach((line, i) => {
        if (/^\s*(#|\/\/)/.test(line)) return;
        if (CALL.test(line)) hits.push(`${relative(".", f)}:${i + 1}: ${line.trim().slice(0, 100)}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
