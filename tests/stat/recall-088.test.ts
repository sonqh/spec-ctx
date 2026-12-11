// Covers: REQ-STAT-018, REQ-STAT-019, SCN-STAT-018-1, SCN-STAT-018-2, SCN-STAT-019-1, SCN-STAT-019-2
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { BASE_FIXTURE, cleanEnv, REPO } from "../helpers.ts";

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

/** Change 001 is archived, as in the 087 test. Task 1.3 cites no requirement, so its card for REQ-BBB-001 is a delta card. */
function project(): string {
  const root = temp("specctx-recall088-");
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

function run(root: string, tasks: Label[], budget: number): { repo: any; md: string } {
  const file = join(root, "labels.json");
  writeFileSync(file, JSON.stringify({ repo: "toy", budget, seed: 1, sample: tasks.length, changes: ["001"], tasks }, null, 2));
  const out = temp("specctx-recall088-out-");
  const r = spawnSync(process.execPath, [SCRIPT, "--labels", file, "--root", root, "--out", out, "--date", "2026-01-04", "--runs", "1"], { cwd: REPO, env: cleanEnv(), encoding: "utf8", timeout: TEST_MS });
  expect(r.status, r.stderr).toBe(0);
  const files = readdirSync(out);
  return {
    repo: JSON.parse(readFileSync(join(out, files.find((f) => f.endsWith(".json"))!), "utf8")).repos[0],
    md: readFileSync(join(out, files.find((f) => f.endsWith(".md"))!), "utf8"),
  };
}

describe("scripts/recall.mjs labelled body loss", () => {
  test("SCN-STAT-018-1 a card that ends with the marker counts, a printed body and a label with no header do not", () => {
    const root = project();
    const { repo } = run(root, [T11, T12, T13], 500);
    expect(repo.per_task.map((t: any) => t.labelled_body_lost)).toEqual([1, 1, 0]);
    expect(repo.labelled_body_lost).toBe(2);
    // at 300 the label of task 1.3 has no header, and it adds nothing
    const none = run(root, [T11, T12, T13], 300);
    expect(none.repo.per_task.map((t: any) => t.labelled_body_lost)).toEqual([1, 1, 0]);
    expect(none.repo.per_task[2].matched).toBe(0);
    // with the full budget no card lost its body
    const full = run(root, [T11, T12, T13], 8000);
    expect(full.repo.labelled_body_lost).toBe(0);
    expect(full.repo.labelled_body_lost_mean).toBe(0);
  }, TEST_MS);

  test("SCN-STAT-018-2 the mean is the count over the tasks", () => {
    const root = project();
    const { repo, md } = run(root, [T11, T12, T13], 500);
    expect(repo.labelled_body_lost_mean).toBeCloseTo(2 / 3, 4);
    const three = run(root, [T11, T12, T13], 400);
    expect(three.repo.labelled_body_lost).toBe(3);
    expect(three.repo.labelled_body_lost_mean).toBe(1);
    expect(md).toContain("labelled_body_lost_mean 0.6667");
  }, TEST_MS);

  test("SCN-STAT-019-1 the three classes count printed and lost bodies", () => {
    const root = project();
    const { repo } = run(root, [T11, T12, T13], 400);
    expect(Object.keys(repo.bodies_by_reason).sort()).toEqual(["delta", "other", "ref"]);
    expect(repo.bodies_by_reason.ref).toEqual({ printed: 0, lost: 2 });
    expect(repo.bodies_by_reason.delta).toEqual({ printed: 0, lost: 1 });
    expect(repo.bodies_by_reason.other.lost).toBe(0);
    expect(repo.bodies_by_reason.other.printed).toBeGreaterThan(0);
    const full = run(root, [T11, T12, T13], 8000).repo.bodies_by_reason;
    expect(full.ref).toEqual({ printed: 3, lost: 0 });
    expect(full.delta).toEqual({ printed: 2, lost: 0 });
  }, TEST_MS);

  test("SCN-STAT-019-2 the Markdown prints the classes next to labelled_body_lost", () => {
    const root = project();
    const { md } = run(root, [T11, T12, T13], 400);
    expect(md).toContain("labelled_body_lost 3. labelled_body_lost_mean 1.");
    expect(md).toContain("bodies_by_reason: ref 0 printed and 2 lost, delta 0 printed and 1 lost, other ");
  }, TEST_MS);
});
