// Covers: REQ-STAT-012, REQ-STAT-014, SCN-STAT-012-1, SCN-STAT-012-2, SCN-STAT-014-1
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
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
});
