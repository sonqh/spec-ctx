// Covers: REQ-GOV-025, SCN-GOV-025-1, SCN-GOV-025-2, SCN-GOV-025-3, SCN-GOV-025-4
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const read = (rel: string): string => readFileSync(join(REPO, rel), "utf8");
const TEXT = read(".github/workflows/upstream.yml");

/** The text of each job under `jobs:`. A job starts at a key with two spaces of indent. No YAML parser is a dependency of this repository. */
function jobs(): Record<string, string> {
  const at = TEXT.indexOf("\njobs:\n");
  const out: Record<string, string> = {};
  let name = "";
  for (const line of TEXT.slice(at + 6).split("\n")) {
    const m = /^ {2}([a-z][\w-]*):\s*$/.exec(line);
    if (m) { name = m[1] as string; out[name] = ""; } else if (name) out[name] += `${line}\n`;
  }
  return out;
}
const J = jobs();

describe("upstream.yml", () => {
  test("SCN-GOV-025-1 the file is plain, well indented YAML with three jobs", () => {
    expect(TEXT).not.toContain("\t");
    for (const line of TEXT.split("\n")) if (line.trim() && !line.trim().startsWith("#")) expect(line.length - line.trimStart().length, line).toSatisfy((n: number) => n % 2 === 0);
    expect(Object.keys(J)).toEqual(["resolve", "check", "report"]);
  });

  test("SCN-GOV-025-1 triggers, matrix, time limit, and permissions", () => {
    expect(TEXT).toMatch(/schedule:\s*\n\s*- cron: "[^"]+"/);
    expect(TEXT).toContain("workflow_dispatch:");
    expect(TEXT).toContain('["2.2.0"');
    expect(J.check).toContain("fromJSON(needs.resolve.outputs.versions)");
    expect(TEXT.replace(/#[^\n]*/g, "")).not.toMatch(/version:\s*latest|"latest"/);
    for (const [n, body] of Object.entries(J)) {
      expect(body, n).toContain("timeout-minutes: 30");
      expect(body, n).toContain("contents: read");
      expect(body.includes("issues: write"), n).toBe(n === "report");
    }
    expect(TEXT.match(/issues: write/g)?.length).toBe(1);
    for (const m of TEXT.matchAll(/uses: ([^\s@]+)@(\S+)/g)) expect(m[2], m[0]).toMatch(/^v\d+$/);
  });

  test("SCN-GOV-025-2 the default path never runs it", () => {
    for (const f of [".github/workflows/ci.yml", "scripts/ci-local.sh", "package.json"]) {
      const t = read(f);
      for (const w of ["upstream.yml", "upstream-check", "--compare"]) expect(t, `${f} ${w}`).not.toContain(w);
    }
  });

  test("SCN-GOV-025-3 resolve reads latest, stops early on a cache key, and saves last", () => {
    expect(J.resolve).toContain("npm view @fission-ai/openspec version");
    expect(J.resolve).toContain("actions/cache/restore@v4");
    expect(J.resolve).toContain("lookup-only: true");
    expect(J.resolve).toContain("upstream-pass-");
    const steps = (J.check as string).split("\n      - ").filter(Boolean);
    const last = steps[steps.length - 1] as string;
    expect(last).toContain("actions/cache/save@v4");
    expect(last).toContain("if: success()");
    for (const f of ["validate", "archive", "planning", "replay"]) expect(J.check).toContain(`record-${f}-goldens.mjs --compare --version`);
    expect(J.check).toContain("scripts/upstream-check.mjs --version");
    expect(J.check).toContain('echo "$V" > upstream-pass.txt');
  });

  test("SCN-GOV-025-3 the registry value is checked and never sits inside a run line", () => {
    expect(J.resolve).toContain("grep -Eq '^[0-9]+\\.[0-9]+\\.[0-9]+(-[0-9A-Za-z.-]+)?$'");
    expect(J.resolve).toContain("exit 1");
    for (const [n, body] of Object.entries(J)) {
      for (const m of body.matchAll(/run: (?:\|\n((?: {10}[^\n]*\n?)+)|([^\n]*))/g)) expect(m[1] ?? m[2], n).not.toContain("${{");
    }
    expect(J.check).toContain("V: ${{ matrix.version }}");
    expect(J.check).toContain('--version "$V"');
  });

  test("SCN-GOV-025-4 report opens or updates one issue in this repository", () => {
    const r = J.report as string;
    expect(r).toContain("needs: [resolve, check]");
    expect(r).toContain("if: failure()");
    expect(r).toContain("actions/github-script@v7");
    expect(r).toContain("const label = \"upstream-drift\"");
    expect(r).toContain("createLabel");
    expect(r).toContain("listForRepo");
    expect(r).toContain("createComment");
    expect(r).toContain("issues.create(");
    expect(r).toContain("context.repo");
    expect(r).toContain("filter((i) => !i.pull_request)");
    expect(r).not.toMatch(/owner:\s*["'`]/);
    expect(r).not.toMatch(/repo:\s*["'`]/);
  });
});
