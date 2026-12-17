// Covers: REQ-GOV-031, SCN-GOV-031-1, SCN-GOV-031-2, SCN-GOV-031-3, SCN-GOV-031-4, SCN-GOV-031-5
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { cleanEnv, REPO } from "../helpers.ts";

const CASE = "change-unknown-key";
let tmp = "";
let fixtures = "";
let script = "";
let fake = "";

// The script reads the fixtures next to itself, so each test runs a temp copy of scripts/ and the validate fixtures.
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "compare-validate-known-"));
  cpSync(join(REPO, "scripts"), join(tmp, "scripts"), { recursive: true });
  fixtures = join(tmp, "tests", "fixtures", "validate");
  cpSync(join(REPO, "tests", "fixtures", "validate"), fixtures, { recursive: true });
  rmSync(join(fixtures, "known-diffs.json"), { force: true });
  script = join(tmp, "scripts", "record-validate-goldens.mjs");
  fake = join(tmp, "fake.mjs");
  // A fake upstream. It answers from the expected.json of its working directory. FAKE_CASE and FAKE_MODE change one case.
  writeFileSync(fake, `import { readFileSync } from "node:fs";
import { basename } from "node:path";
const { openspec, exit, ...out } = JSON.parse(readFileSync("expected.json", "utf8"));
const here = basename(process.cwd());
const mode = here === process.env.FAKE_CASE ? process.env.FAKE_MODE : here === process.env.FAKE_CASE2 ? "flip2" : "";
if (mode === "flip2") out.items[0].valid = !out.items[0].valid;
if (mode === "flip") out.items[1].valid = !out.items[1].valid;
if (mode === "message" || mode === "message2") out.items[1].issues[0].message = mode + " " + out.items[1].issues[0].message;
if (mode === "nojson") { console.log("no json here"); process.exit(1); }
if (mode === "badjson") { console.log("{ not json"); process.exit(1); }
if (mode === "empty") process.exit(1);
if (mode === "exitjson") { console.log(JSON.stringify({ exit, ...out })); process.exit(exit === 0 ? 1 : 0); }
if (mode === "strtype") out.items[1].valid = String(out.items[1].valid);
if (mode === "nullitem") out.items.push(null);
if (mode === "sigterm") { console.log(JSON.stringify(out)); process.kill(process.pid, "SIGTERM"); }
if (mode === "errfield") out.error = { code: 1 };
console.log(JSON.stringify(out));
process.exit(exit);
`);
});
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

function compare(env: Record<string, string> = {}) {
  return spawnSync("node", [script, "--compare", "--version", "9.9.9"], {
    encoding: "utf8",
    env: cleanEnv({ PATH: process.env.PATH ?? "", SPECCTX_UPSTREAM_CMD: `${process.execPath} ${fake}`, ...env }),
  });
}

const shaOf = (stdout: string): string => /sha256 ([0-9a-f]{64})/.exec(stdout)?.[1] ?? "";
const known = (sha: string, name = CASE): void =>
  writeFileSync(join(fixtures, "known-diffs.json"), JSON.stringify({ entries: [{ case: name, version: "1.0.0", sha256: sha, reason: "test" }] }));

describe("validate known differences", () => {
  test("SCN-GOV-031-1 an exact entry gives no line", () => {
    const env = { FAKE_CASE: CASE, FAKE_MODE: "message" };
    const first = compare(env);
    expect(first.status).toBe(1);
    const sha = shaOf(first.stdout);
    expect(sha, first.stdout).toMatch(/^[0-9a-f]{64}$/);
    known(sha);
    const r = compare(env);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toBe("");
  });

  test("SCN-GOV-031-2 a changed verdict fails although its sha256 is known", () => {
    const env = { FAKE_CASE: CASE, FAKE_MODE: "flip" };
    const sha = shaOf(compare(env).stdout);
    expect(sha).toMatch(/^[0-9a-f]{64}$/);
    known(sha);
    const r = compare(env);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain(`validate/${CASE}:`);
  });

  test("SCN-GOV-031-3 a changed message or another case gives a line with the new sha256", () => {
    const sha = shaOf(compare({ FAKE_CASE: CASE, FAKE_MODE: "message" }).stdout);
    known(sha);
    const changed = compare({ FAKE_CASE: CASE, FAKE_MODE: "message2" });
    expect(changed.status).toBe(1);
    const next = shaOf(changed.stdout);
    expect(next).toMatch(/^[0-9a-f]{64}$/);
    expect(next).not.toBe(sha);
    known(sha, "change-skip-specs");
    const other = compare({ FAKE_CASE: CASE, FAKE_MODE: "message" });
    expect(other.status).toBe(1);
    expect(other.stdout).toContain(`sha256 ${sha}`);
  });

  test.each(["nojson", "badjson", "empty", "exitjson", "strtype", "nullitem", "sigterm"])("SCN-GOV-031-4 a run error (%s) gives a line with no sha256, and the run goes on", (mode) => {
    known("0".repeat(64));
    const r = compare({ FAKE_CASE: CASE, FAKE_MODE: mode, FAKE_CASE2: "change-ok" });
    expect(r.status).toBe(1);
    const lines = r.stdout.trim().split("\n");
    expect(lines, r.stdout + r.stderr).toHaveLength(2);
    const mine = lines.find((l) => l.startsWith(`validate/${CASE}:`)) ?? "";
    expect(mine).not.toBe("");
    expect(mine).not.toContain("sha256");
    expect(lines.some((l) => l.startsWith("validate/change-ok:") && l.includes("sha256"))).toBe(true);
  });

  test("SCN-GOV-031-2 the process status wins over an exit field, and a string valid never matches", () => {
    for (const mode of ["exitjson", "strtype"]) {
      const r = compare({ FAKE_CASE: CASE, FAKE_MODE: mode });
      expect(r.status, mode).toBe(1);
      expect(r.stdout, mode).toContain(`validate/${CASE}:`);
    }
  });

  test("an error field from upstream is data: one line with a sha256, and the run goes on", () => {
    const r = compare({ FAKE_CASE: CASE, FAKE_MODE: "errfield", FAKE_CASE2: "change-ok" });
    expect(r.status).toBe(1);
    const lines = r.stdout.trim().split("\n");
    expect(lines).toHaveLength(2);
    expect(lines.every((l) => /sha256 [0-9a-f]{64}/.test(l))).toBe(true);
  });

  test.each([
    ["not JSON", "{ not json"],
    ["a null entry", '{"entries":[null]}'],
    ["a short sha256", '{"entries":[{"case":"x","sha256":"abc","reason":"r"}]}'],
    ["no reason", `{"entries":[{"case":"x","sha256":"${"0".repeat(64)}"}]}`],
  ])("a bad entry file (%s) gives one line and exit 1", (_label, body) => {
    writeFileSync(join(fixtures, "known-diffs.json"), body);
    const r = compare({ FAKE_CASE: CASE, FAKE_MODE: "message" });
    expect(r.status).toBe(1);
    expect(r.stdout.trim().split("\n")).toEqual([expect.stringContaining("validate/known-diffs.json:")]);
  });

  test("SCN-GOV-031-5 no entry file and equal output exit 0, and a stored openspec field is ignored", () => {
    const p = join(fixtures, CASE, "expected.json");
    const golden = JSON.parse(readFileSync(p, "utf8"));
    writeFileSync(p, JSON.stringify({ ...golden, openspec: "@fission-ai/openspec@0.0.1" }, null, 2) + "\n");
    const r = compare();
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toBe("");
  });
});
