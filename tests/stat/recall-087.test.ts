// Covers: REQ-STAT-015, REQ-STAT-016, REQ-STAT-017, SCN-STAT-015-1, SCN-STAT-016-1, SCN-STAT-016-2, SCN-STAT-017-1, SCN-STAT-017-2
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { BASE_FIXTURE, cleanEnv, REPO } from "../helpers.ts";
// @ts-expect-error a plain .mjs module with no types
import { isDeltaReason } from "../../scripts/recall-labels.mjs";

const SCRIPT = join(REPO, "scripts/recall.mjs");
const TEST_MS = 60_000;
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(d);
  return d;
}

function git(root: string, ...args: string[]): void {
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd: root, env: cleanEnv(), encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
}

/**
 * Change 001 is archived and edits code. Task 1.3 cites no requirement, so its card for REQ-BBB-001 comes from the delta of the change.
 * Tasks 1.1 and 1.2 cite their requirements, so those cards say `ref from`.
 */
function project(): string {
  const root = temp("specctx-recall087-");
  cpSync(BASE_FIXTURE, root, { recursive: true });
  rmSync(join(root, ".ctx"), { recursive: true, force: true });
  const arch = join(root, "openspec/changes/archive");
  mkdirSync(arch, { recursive: true });
  renameSync(join(root, "openspec/changes/001-x"), join(arch, "2026-01-01-001-x"));
  const tasks = join(arch, "2026-01-01-001-x/tasks.md");
  const text = readFileSync(tasks, "utf8").replace("- [ ] 1.2", "- [x] 1.2");
  writeFileSync(tasks, text + "- [x] 1.3 Do gamma thing for the beta feature. Verify: a test.\n");
  git(root, "init", "-q");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "001");
  return root;
}

interface Label {
  task: string;
  reqs: string[];
  code: string[];
  tests: string[];
  note: string;
}

const T11: Label = { task: "001/1.1", reqs: ["REQ-AAA-001"], code: [], tests: [], note: "cited" };
const T12: Label = { task: "001/1.2", reqs: ["REQ-AAA-002"], code: [], tests: [], note: "cited" };
const T13: Label = { task: "001/1.3", reqs: ["REQ-BBB-001"], code: [], tests: [], note: "only the delta shows it" };

function labels(root: string, tasks: Label[], extra: Record<string, unknown> = {}): string {
  const file = join(root, "labels.json");
  writeFileSync(file, JSON.stringify({ repo: "toy", budget: 8000, seed: 1, sample: tasks.length, changes: ["001"], tasks, ...extra }, null, 2));
  return file;
}

function run(root: string, tasks: Label[], extra: Record<string, unknown> = {}): { repo: any; md: string; err: string } {
  const out = temp("specctx-recall087-out-");
  const r = spawnSync(process.execPath, [SCRIPT, "--labels", labels(root, tasks, extra), "--root", root, "--out", out, "--date", "2026-01-04", "--runs", "1"], { cwd: REPO, env: cleanEnv(), encoding: "utf8", timeout: TEST_MS });
  expect(r.status, r.stderr).toBe(0);
  const files = readdirSync(out);
  const json = files.find((f) => f.endsWith(".json"))!;
  const md = files.find((f) => f.endsWith(".md"))!;
  return { repo: JSON.parse(readFileSync(join(out, json), "utf8")).repos[0], md: readFileSync(join(out, md), "utf8"), err: r.stderr };
}

describe("scripts/recall.mjs delta share and query time", () => {
  test("SCN-STAT-015-1 a headline figure below the target prints not met, and one at the target prints none", () => {
    const root = project();
    // the second requirement is not on the card list of task 1.1, so the requirement recall is 2/3, below 0.9
    const miss = run(root, [{ ...T11, reqs: ["REQ-AAA-002"] }, T12, T13], { target: 0.9 });
    expect(miss.repo.headline.reqs.met).toBe(false);
    expect(miss.md).toContain("Requirements 0.67 (gap 0.23, not met).");
    const ok = run(root, [T11, T12, T13], { target: 0.9 });
    expect(ok.repo.headline.reqs.met).toBe(true);
    expect(ok.md).toContain("Requirements 1.00 (gap -0.10).");
    expect(ok.md).not.toContain("Requirements 1.00 (gap -0.10, not met)");
  }, TEST_MS);

  test("isDeltaReason is true for delta reasons only", () => {
    expect(isDeltaReason("delta of x")).toBe(true);
    expect(isDeltaReason("delta in y")).toBe(true);
    expect(isDeltaReason("delta in change of 001/1.3")).toBe(true);
    expect(isDeltaReason("ref from z")).toBe(false);
    expect(isDeltaReason("named by t")).toBe(false);
  });

  test("SCN-STAT-016-1 recall counts a delta card, recall_without_delta does not, a ref from card counts in both", () => {
    const root = project();
    const { repo } = run(root, [T11, T12, T13]);
    expect(repo.labels).toEqual({ total: 3, reqs: 3, code: 0, tests: 0 });
    expect(repo.matched).toEqual({ total: 3, reqs: 3, code: 0, tests: 0 });
    expect(repo.recall).toBe(1);
    expect(repo.matched_without_delta).toEqual({ total: 2, reqs: 2, code: 0, tests: 0 });
    expect(repo.recall_without_delta).toBeCloseTo(2 / 3, 4);
  }, TEST_MS);

  test("SCN-STAT-016-2 the JSON holds the fields for each kind and the two delta counts, and the text names the share", () => {
    const root = project();
    const { repo, md } = run(root, [T11, T12, T13]);
    expect(Object.keys(repo.recall_without_delta_by_kind).sort()).toEqual(["code", "reqs", "tests"]);
    expect(repo.recall_without_delta_by_kind.reqs).toBeCloseTo(2 / 3, 4);
    expect(repo.recall_without_delta_by_kind.code).toBeNull();
    expect(repo.delta_matches).toEqual({ delta_of: 0, delta_in: 1 });
    expect(repo.delta_share).toBeCloseTo(1 / 3, 4);
    expect(md).toContain("depend on a delta");
    expect(md).toContain("delta of");
    expect(md).toContain("delta in");
  }, TEST_MS);

  test("SCN-STAT-017-1 query_p95_ms is a number in the JSON and in the table", () => {
    const root = project();
    const { repo, md } = run(root, [T11, T12, T13]);
    expect(typeof repo.query_p95_ms).toBe("number");
    expect(md).toContain("query p95 ms");
    expect(md).toContain(`| ${repo.query_p95_ms} |`);
    expect(repo.query_words["001/1.3"]).toEqual(["gamma", "thing", "feature", "Verify"]);
    expect(repo.query_words["001/1.1"]).toEqual(["alpha", "Verify"]);
  }, TEST_MS);

  test("SCN-STAT-017-2 query_recall_at_10 is a share from the same words, and null with no requirement label", () => {
    const root = project();
    const { repo } = run(root, [T11, T12, T13]);
    expect(typeof repo.query_recall_at_10).toBe("number");
    expect(repo.query_recall_at_10).toBeGreaterThanOrEqual(0);
    expect(repo.query_recall_at_10).toBeLessThanOrEqual(1);
    const none = run(root, [
      { ...T11, reqs: [], code: ["src/a.ts"] },
      { ...T12, reqs: [], code: ["src/a.ts"] },
      { ...T13, reqs: [], code: ["src/a.ts"] },
    ]);
    expect(none.repo.query_recall_at_10).toBeNull();
    expect(typeof none.repo.query_p95_ms).toBe("number");
  }, TEST_MS);
});
