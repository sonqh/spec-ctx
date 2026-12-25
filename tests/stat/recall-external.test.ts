// Covers: REQ-STAT-012, REQ-STAT-014, REQ-STAT-021, SCN-STAT-012-1, SCN-STAT-012-2, SCN-STAT-014-1, SCN-STAT-021-1, SCN-STAT-021-2
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, REPO } from "../helpers.ts";

const SCRIPT = join(REPO, "scripts/recall-external.mjs");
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
const ext = (...args: string[]) => run(process.execPath, [SCRIPT, ...args], REPO);

/** A git project from the fixture, one commit, prepared with the scan table and adopted. */
function project(): { root: string; head: string } {
  const root = temp("specctx-ext-");
  cpSync(FIXTURE, root, { recursive: true });
  expect(git(root, "init", "-q").code).toBe(0);
  git(root, "add", "-A");
  expect(git(root, "commit", "-q", "-m", "pin").code).toBe(0);
  const head = git(root, "rev-parse", "HEAD").out.trim();
  const p = ext("--prepare", "--root", root);
  expect(p.code, p.err).toBe(0);
  return { root, head };
}

function generate(root: string, out: string, ...more: string[]) {
  return ext("--generate", "--root", root, "--repo", "toy", "--url", "https://example.invalid/toy", "--license", "MIT", "--seed", "1", "--sample", "3", "--out", out, ...more);
}

/** Every file under a dir with its bytes, so two trees compare in one expect. */
function tree(dir: string, base = dir, out: Record<string, string> = {}): Record<string, string> {
  for (const f of readdirSync(dir).sort()) {
    const p = join(dir, f);
    if (f === ".git" || f === ".ctx") continue;
    if (statSync(p).isDirectory()) tree(p, base, out);
    else out[p.slice(base.length)] = readFileSync(p, "utf8");
  }
  return out;
}

describe("scripts/recall-external.mjs", () => {
  test("SCN-STAT-012-1 two generates give byte equal files with the dropped counts", () => {
    const { root, head } = project();
    const out = temp("specctx-ext-out-");
    const a = join(out, "a.json");
    const b = join(out, "b.json");
    expect(generate(root, a).code).toBe(0);
    expect(generate(root, b).code).toBe(0);
    expect(readFileSync(a, "utf8")).toBe(readFileSync(b, "utf8"));
    const d = JSON.parse(readFileSync(a, "utf8"));
    expect(d.commit).toBe(head);
    expect(d.candidates).toBe("archived-text");
    expect(d.dropped).toEqual({ headers: 2, paths: 1 });
    expect(d.tasks.map((t: any) => t.task)).toEqual(["add-alpha/1.1", "add-alpha/1.2", "rename-beta/1.1"]);
    // more tasks than candidates is bad input
    const few = ext("--generate", "--root", root, "--repo", "toy", "--url", "u", "--seed", "1", "--sample", "9");
    expect(few.code).toBe(2);
    expect(few.err).toContain("fewer than the sample");
  }, TEST_MS);

  test("SCN-STAT-012-2 check passes on its own file and exits 2 on an edit or another commit, and it ignores tool", () => {
    const { root, head } = project();
    const out = temp("specctx-ext-out-");
    const file = join(out, "toy.json");
    expect(generate(root, file).code).toBe(0);
    const ok = ext("--check", "--labels", file, "--root", root);
    expect(ok.code, ok.err).toBe(0);
    expect(ok.out).toContain("check ok: toy.json");
    const d = JSON.parse(readFileSync(file, "utf8"));
    // tool is out of the compare
    writeFileSync(join(out, "tool.json"), JSON.stringify({ ...d, tool: "0.0.0-other" }, null, 2));
    expect(ext("--check", "--labels", join(out, "tool.json"), "--root", root).code).toBe(0);
    // a label that someone edits by hand
    const edited = { ...d, tasks: d.tasks.map((t: any, i: number) => (i === 0 ? { ...t, reqs: t.reqs.slice(1) } : t)) };
    writeFileSync(join(out, "edited.json"), JSON.stringify(edited, null, 2));
    const e = ext("--check", "--labels", join(out, "edited.json"), "--root", root);
    expect(e.code).toBe(2);
    expect(e.err).toContain("add-alpha/1.1");
    // another task in the pick
    const swapped = { ...d, tasks: d.tasks.slice(1) };
    writeFileSync(join(out, "swapped.json"), JSON.stringify(swapped, null, 2));
    expect(ext("--check", "--labels", join(out, "swapped.json"), "--root", root).code).toBe(2);
    // another commit
    writeFileSync(join(out, "other.json"), JSON.stringify({ ...d, commit: "0".repeat(40) }, null, 2));
    const o = ext("--check", "--labels", join(out, "other.json"), "--root", root);
    expect(o.code).toBe(2);
    expect(o.err).toContain(head);
  }, TEST_MS);

  test("SCN-STAT-014-1 prepare on two copies in two temp dirs gives equal trees and IDs", () => {
    const one = project();
    const two = project();
    expect(one.root).not.toBe(two.root);
    expect(tree(one.root)).toEqual(tree(two.root));
    const toml = readFileSync(join(one.root, "spec-ctx.toml"), "utf8");
    expect(toml).toContain("[scan]");
    expect(toml).toContain('code = ["**/*.ts"');
    expect(readFileSync(join(one.root, "openspec/specs/alpha/spec.md"), "utf8")).toMatch(/### Requirement: REQ-[A-Z]+-001 Alpha adds a thing/);
  }, TEST_MS);

  test("the runner has valid shell syntax", () => {
    expect(run("bash", ["-n", join(REPO, "scripts/recall-external.sh")], REPO).code).toBe(0);
  });

  test("REQ-STAT-021 the runner refuses an unknown name before it clones", () => {
    const r = run("bash", [join(REPO, "scripts/recall-external.sh"), "--only", "nothing"], REPO);
    expect(r.code).toBe(2);
    expect(r.err).toContain("bench/recall/external-nothing.json");
  });
});

describe("recall-external.mjs --names", () => {
  /** The prepared project, a clone of its commit that no command touched, and the label file. */
  function pair(): { root: string; raw: string; labels: string } {
    const { root } = project();
    const dir = temp("specctx-ext-raw-");
    const raw = join(dir, "raw");
    expect(git(dir, "clone", "-q", root, raw).code).toBe(0);
    const labels = join(dir, "toy.json");
    expect(generate(root, labels).code).toBe(0);
    return { root, raw, labels };
  }
  const names = (p: { root: string; raw: string; labels: string }) => ext("--names", "--labels", p.labels, "--root", p.root, "--raw", p.raw);
  function relabel(file: string, change: (d: any) => void): void {
    const d = JSON.parse(readFileSync(file, "utf8"));
    change(d);
    writeFileSync(file, JSON.stringify(d, null, 2));
  }

  test("SCN-STAT-021-1 a clone with no config and no IDs: the count, exit 0, and a clean tree", () => {
    const p = pair();
    const before = tree(p.raw);
    const r = names(p);
    expect(r.code, r.out + r.err).toBe(0);
    expect(r.out).toBe("toy: 5 of 5 labelled requirements have a card with no adopt\n");
    expect(git(p.raw, "status", "--porcelain").out).toBe("");
    expect(tree(p.raw)).toEqual(before);
  }, TEST_MS);

  test("SCN-STAT-021-2 under the target it exits 1 and names the task and the requirement", () => {
    const p = pair();
    const unnamed = /### Requirement: (REQ-[A-Z]+-\d+) Alpha unnamed/.exec(readFileSync(join(p.root, "openspec/specs/alpha/spec.md"), "utf8"))![1]!;
    relabel(p.labels, (d) => d.tasks.find((t: any) => t.task === "rename-beta/1.1").reqs.push(unnamed));
    const r = names(p);
    expect(r.code).toBe(1);
    expect(r.out).toBe(`toy: 5 of 6 labelled requirements have a card with no adopt\nno card: rename-beta/1.1 ${unnamed}\n`);
  }, TEST_MS);

  test("REQ-STAT-021 a run that changes a tracked file exits 1 and names it, and a clone with changes is bad input", () => {
    const p = pair();
    // a project that commits its index gets a new one from the first command
    mkdirSync(join(p.raw, ".ctx"));
    writeFileSync(join(p.raw, ".ctx/index.json"), "{}\n");
    expect(names(p).code).toBe(2);
    git(p.raw, "add", "-A");
    expect(git(p.raw, "commit", "-q", "-m", "index").code).toBe(0);
    relabel(p.labels, (d) => (d.commit = git(p.raw, "rev-parse", "HEAD").out.trim()));
    const r = names(p);
    expect(r.code).toBe(1);
    expect(r.out).toContain("changed: M .ctx/index.json");
  }, TEST_MS);
});
