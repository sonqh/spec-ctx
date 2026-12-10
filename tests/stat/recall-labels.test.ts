// Covers: REQ-STAT-011, REQ-STAT-013, REQ-STAT-015, SCN-STAT-011-1, SCN-STAT-011-2, SCN-STAT-013-1, SCN-STAT-013-2, SCN-STAT-015-1
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, symlinkSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, REPO, TAG } from "../helpers.ts";

const SCRIPT = join(REPO, "scripts/recall.mjs");
const CLI = join(REPO, "dist/cli.js");
const FIXTURE = join(REPO, "tests/fixtures/recall-external");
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

function run(cmd: string, args: string[], cwd: string): { code: number; out: string; err: string } {
  const r = spawnSync(cmd, args, { cwd, env: cleanEnv(), encoding: "utf8", timeout: TEST_MS });
  return { code: r.status ?? -1, out: r.stdout ?? "", err: r.stderr ?? "" };
}

const git = (root: string, ...args: string[]) => run("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], root);
const node = (root: string, script: string, ...args: string[]) => run(process.execPath, [script, ...args], root);

/** The mod holds the label rule. A dynamic import keeps the .mjs file out of the type check. */
async function lib(): Promise<any> {
  return import(pathToFileURL(join(REPO, "scripts/recall-labels.mjs")).href);
}

/** A copy of the fixture with the scan table, adopted and indexed. */
async function adopted(): Promise<{ root: string; entries: any[]; ctx: any; mod: any }> {
  const mod = await lib();
  const root = temp("specctx-labels-");
  cpSync(FIXTURE, root, { recursive: true });
  const toml = ["[scan]", ...Object.entries(mod.SCAN as Record<string, string[]>).map(([k, v]) => `${k} = ${JSON.stringify(v)}`), ""].join("\n");
  writeFileSync(join(root, "spec-ctx.toml"), toml);
  const a = node(root, CLI, "adopt");
  expect(a.code, a.err + a.out).toBe(0);
  expect(node(root, CLI, "build").code).toBe(0);
  const entries = JSON.parse(readFileSync(join(root, ".ctx/index.json"), "utf8")).entries;
  const kindOf = (f: string) => (f.startsWith("tests/") ? "tests" : /\.ts$/.test(f) ? "code" : null);
  return { root, entries, ctx: mod.makeContext(root, entries, kindOf), mod };
}

const idOf = (entries: any[], root: string, title: string): string => {
  for (const e of entries) {
    if (e.kind !== "req" || e.change !== "main") continue;
    if (readFileSync(join(root, e.file), "utf8").split("\n")[e.line - 1]!.endsWith(title)) return e.id;
  }
  throw new Error(`no requirement ${title}`);
};

const task = (entries: any[], id: string) => entries.find((e) => e.kind === "task" && e.id === id);

describe("the label rule of an external repo", () => {
  test("SCN-STAT-011-1 labels come from the text and the delta, with a cross capability tie", async () => {
    const { root, entries, ctx, mod } = await adopted();
    const l = mod.labelsOf(ctx, task(entries, "add-alpha/1.1"));
    const adds = idOf(entries, root, "Alpha adds a thing");
    const changes = idOf(entries, root, "Alpha changes a thing");
    // ADDED and MODIFIED resolve by folded text, REMOVED gives nothing, the file that does not exist is dropped
    expect(l.reqs).toEqual([adds, changes].sort());
    expect(l.code).toEqual(["src/a.ts"]);
    expect(l.tests).toEqual([]);
    // "Beta only" sits in the delta of alpha and in the main spec of beta only
    expect(l.reqs).not.toContain(idOf(entries, root, "Beta only"));
    expect(l.dropped).toEqual({ headers: 1, paths: 1 });
    const t = mod.labelsOf(ctx, task(entries, "add-alpha/1.2"));
    expect(t.tests).toEqual(["tests/a.cases.ts"]);
    // RENAMED labels the new name
    const r = mod.labelsOf(ctx, task(entries, "rename-beta/1.1"));
    expect(r.reqs).toEqual([idOf(entries, root, "Beta renamed new")]);
    // a task with no delta and a path that is no code or test file has no label
    expect(mod.hasLabels(mod.labelsOf(ctx, task(entries, "docs-only/1.1")))).toBe(false);
    expect(mod.fold("REQ-AB-001 Ünï  `Code` Name")).toBe(mod.fold("ünï code NAME"));
  }, TEST_MS);

  test("SCN-STAT-011-2 a tag and an evidence file make no label", async () => {
    const { root, entries, ctx, mod } = await adopted();
    const unnamed = idOf(entries, root, "Alpha unnamed");
    mkdirSync(join(root, "src"), { recursive: true });
    writeFileSync(join(root, "src/u.ts"), `${TAG}${unnamed.slice(4)}\nexport const u = 1;\n`);
    mkdirSync(join(root, ".ctx/evidence"), { recursive: true });
    writeFileSync(join(root, ".ctx/evidence/add-alpha-1.1.json"), JSON.stringify({ task: "add-alpha/1.1", files: ["src/u.ts"], reqs: [unnamed] }));
    expect(node(root, CLI, "build").code).toBe(0);
    const fresh = JSON.parse(readFileSync(join(root, ".ctx/index.json"), "utf8")).entries;
    const l = mod.labelsOf(mod.makeContext(root, fresh, ctx.kindOf), task(fresh, "add-alpha/1.1"));
    expect(l.reqs).not.toContain(unnamed);
    expect(l.code).not.toContain("src/u.ts");
  }, TEST_MS);
});

/** The adopted fixture as a git project with one commit. */
async function project(): Promise<{ root: string; head: string; candidates: string[] }> {
  const { root } = await adopted();
  writeFileSync(join(root, ".gitignore"), ".ctx/\n");
  git(root, "init", "-q");
  git(root, "add", "-A");
  expect(git(root, "commit", "-q", "-m", "pin").code).toBe(0);
  const head = git(root, "rev-parse", "HEAD").out.trim();
  return { root, head, candidates: ["add-alpha/1.1", "add-alpha/1.2", "rename-beta/1.1"] };
}

describe("scripts/recall.mjs archived-text", () => {
  test("SCN-STAT-013-1 only labelled tasks are candidates, and a shallow clone works", async () => {
    const { root, candidates } = await project();
    const shallow = join(temp("specctx-shallow-"), "clone");
    const c = run("git", ["clone", "--quiet", "--depth", "1", "file://" + root, shallow], tmpdir());
    expect(c.code, c.err).toBe(0);
    const r = node(REPO, SCRIPT, "--root", shallow, "--sample", "10", "--seed", "3", "--candidates", "archived-text");
    expect(r.code, r.err).toBe(0);
    expect(r.out.split("\n").filter(Boolean)).toEqual(candidates);
    // the default mode still refuses a shallow clone
    const d = node(REPO, SCRIPT, "--root", shallow, "--sample", "2", "--seed", "3");
    expect(d.code).toBe(2);
    expect(d.err).toContain("shallow clone");
  }, TEST_MS);

  test("SCN-STAT-013-2 a label file with archived-text and no commit exits 2", () => {
    const dir = temp("specctx-schema-");
    const task = { task: "a/1.1", reqs: [], code: [], tests: [], note: "n" };
    const file = join(dir, "l.json");
    writeFileSync(file, JSON.stringify({ repo: "x", budget: 8000, seed: 1, sample: 1, candidates: "archived-text", tasks: [task] }));
    const r = node(REPO, SCRIPT, "--labels", file, "--check-schema");
    expect(r.code).toBe(2);
    expect(r.err).toContain("commit");
    writeFileSync(file, JSON.stringify({ repo: "x", commit: "a".repeat(40), budget: 8000, seed: 1, sample: 1, candidates: "archived-text", tasks: [task] }));
    expect(node(REPO, SCRIPT, "--labels", file, "--check-schema").code).toBe(0);
  });

  test("the default 054 mode is unchanged and the two existing label files pass", async () => {
    const { root } = await project();
    const none = node(REPO, SCRIPT, "--root", root, "--sample", "10", "--seed", "3");
    const archived = node(REPO, SCRIPT, "--root", root, "--sample", "10", "--seed", "3", "--candidates", "archived");
    expect(none.code, none.err).toBe(0);
    expect(none.out).toBe(archived.out);
    // the commit filter of 054/D5 keeps the task whose delta has no label, which archived-text drops
    expect(none.out).toContain("docs-only/1.1");
    const both = node(REPO, SCRIPT, "--labels", join(REPO, "bench/recall/spec-ctx.json"), "--labels", join(REPO, "bench/recall/openspec-fixture.json"), "--check-schema");
    expect(both.code, both.err).toBe(0);
    expect(both.out).toContain("schema ok: spec-ctx.json");
    expect(both.out).toContain("schema ok: openspec-fixture.json");
    const bad = node(REPO, SCRIPT, "--root", root, "--sample", "2", "--seed", "7", "--candidates", "all");
    expect(bad.err).toContain("archived or open");
  }, TEST_MS);

  test("SCN-STAT-015-1 the report gives median labels, the gap, and the archived note", async () => {
    const { root, head, candidates } = await project();
    const mod = await lib();
    const entries = JSON.parse(readFileSync(join(root, ".ctx/index.json"), "utf8")).entries;
    const ctx = mod.makeContext(root, entries, (f: string) => (f.startsWith("tests/") ? "tests" : /\.ts$/.test(f) ? "code" : null));
    const tasks = candidates.map((id) => {
      const l = mod.labelsOf(ctx, task(entries, id));
      return { task: id, reqs: l.reqs, code: l.code, tests: l.tests, note: "from the text and the delta" };
    });
    const file = join(root, "ext.json");
    writeFileSync(file, JSON.stringify({ repo: "toy", commit: head, budget: 8000, seed: 3, sample: 3, candidates: "archived-text", target: 0.9, tasks }, null, 2));
    const out = temp("specctx-out-");
    const r = node(REPO, SCRIPT, "--labels", file, "--root", root, "--out", out, "--date", "2026-01-04", "--runs", "1");
    expect(r.code, r.err).toBe(0);
    const files = readdirSync(out);
    const j = JSON.parse(readFileSync(join(out, files.find((f) => f.endsWith(".json"))!), "utf8")).repos[0];
    const md = readFileSync(join(out, files.find((f) => f.endsWith(".md"))!), "utf8");
    // the median is the middle count of labels per task
    expect(j.median_labels).toBe([...tasks.map((t) => t.reqs.length + t.code.length + t.tests.length)].sort((a, b) => a - b)[1]);
    expect(j.archived_only).toBe(true);
    // archived deltas hold no ID. Since 087 the delta fallback prints their requirements, so the recall meets the target. Without the delta cards it stays below.
    expect(j.recall_by_kind.reqs).toBeGreaterThanOrEqual(0.9);
    expect(j.recall_without_delta_by_kind.reqs).toBeLessThan(0.9);
    expect(j.headline.reqs.met).toBe(true);
    const gap = (0.9 - j.recall_by_kind.reqs).toFixed(2);
    expect(j.headline.reqs.gap).toBe(Math.round((0.9 - j.recall_by_kind.reqs) * 1e4) / 1e4);
    expect(md).toContain("Median labels per task");
    expect(md).toContain("archived tasks only");
    expect(md).toContain(`Requirements ${j.recall_by_kind.reqs.toFixed(2)} (gap ${gap}).`);
  }, TEST_MS);
});

describe("paths that leave the repo", () => {
  test("SCN-STAT-011-1 a path with a dot dot segment, a leading slash, or a symlink makes no file label", async () => {
    const mod = await lib();
    const base = temp("specctx-paths-");
    const root = join(base, "root");
    mkdirSync(root);
    writeFileSync(join(base, "outside.ts"), "export {};\n");
    writeFileSync(join(root, "inside.ts"), "export {};\n");
    symlinkSync(join(base, "outside.ts"), join(root, "link.ts"));
    writeFileSync(join(root, "tasks.md"), `- [x] 1.1 Edit \`../outside.ts\`, \`${join(base, "outside.ts")}\`, \`link.ts\`, and \`inside.ts\`\n`);
    const ctx = mod.makeContext(root, [], () => "code");
    const l = mod.labelsOf(ctx, { kind: "task", file: "tasks.md", line: 1, id: "x/1.1" });
    expect(l.code).toEqual(["inside.ts"]);
    expect(l.dropped.paths).toBe(3);
  });
});
