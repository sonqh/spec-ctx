// Covers: REQ-JRN-001, REQ-JRN-009, REQ-JRN-012, REQ-JRN-015
import { afterEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BASE_FIXTURE, cleanEnv, OPENSPEC_STUB, REPO } from "../helpers.ts";

const CLI = join(REPO, "dist/cli.js");
const dirs: string[] = [];
function repo(): string {
  const d = mkdtempSync(join(tmpdir(), "specctx-qcli-"));
  dirs.push(d);
  const r = join(d, "repo");
  cpSync(BASE_FIXTURE, r, { recursive: true });
  return r;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
function cli(cwd: string, args: string[], journal = "1") {
  const env = cleanEnv({ SPECCTX_JOURNAL: journal, SPECCTX_OPENSPEC: OPENSPEC_STUB });
  delete env.SPECCTX_RERUN;
  return spawnSync("node", [CLI, ...args], { cwd, encoding: "utf8", env });
}
const journalOf = (d: string): Record<string, any>[] =>
  readFileSync(join(d, ".ctx/local/runs.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const last = (d: string) => journalOf(d).at(-1)!;

describe("query record through the CLI", () => {
  test("SCN-JRN-009-1 context gives ask, omit, and n, and no body list", () => {
    const d = repo();
    expect(cli(d, ["context", "REQ-AAA-001"]).status).toBe(0);
    const l = last(d);
    expect(l.q.ask).toEqual(["REQ-AAA-001"]);
    expect(Array.isArray(l.q.omit)).toBe(true);
    expect(l.q.n.ask).toBe(1);
    expect(typeof l.q.n.body).toBe("number");
    expect(typeof l.q.n.omit).toBe("number");
    expect(l.q.body).toBeUndefined();
    expect(l.v).toBe(1);
  });

  test("task start gets the same record as context", () => {
    const d = repo();
    expect(cli(d, ["task", "start", "001/1.2"]).status).toBe(0);
    const l = last(d);
    expect(l.cmd).toBe("task start");
    expect(l.q.n.ask).toBe(1);
    expect(l.q.ask).toEqual([]);
    expect(typeof l.q.n.body).toBe("number");
    expect(JSON.stringify(l)).not.toContain("001/");
  });

  test("SCN-JRN-011-3 a task of the change add-mfa leaves no change name in the line", () => {
    const d = repo();
    renameSync(join(d, "openspec/changes/001-x"), join(d, "openspec/changes/add-mfa"));
    expect(cli(d, ["task", "start", "add-mfa/1.2"]).status).toBe(0);
    const l = last(d);
    expect(l.cmd).toBe("task start");
    expect(l.q).toBeDefined();
    expect(JSON.stringify(l)).not.toContain("add-mfa");
  });

  test("SCN-JRN-009-3 an exit 2 run has no q", () => {
    const d = repo();
    expect(cli(d, ["context", "NOPE-001"]).status).toBe(2);
    expect(last(d).q).toBeUndefined();
    expect(cli(d, ["context", "REQ-AAA-001", "--budget", "-1"]).status).toBe(2);
    expect(last(d).q).toBeUndefined();
  });

  test("SCN-JRN-012-1 bundle with and without --block gives ask and n.ask only", () => {
    const d = repo();
    expect(cli(d, ["bundle", "REQ-AAA-001", "REQ-AAA-002"]).status).toBe(0);
    const a = last(d).q;
    expect(a).toEqual({ ask: ["REQ-AAA-001", "REQ-AAA-002"], n: { ask: 2 } });
    expect(cli(d, ["bundle", "REQ-AAA-001", "--block"]).status).toBe(0);
    expect(last(d).q).toEqual({ ask: ["REQ-AAA-001"], n: { ask: 1 } });
    expect(cli(d, ["bundle", "SCN-AAA-001-1", "--block"]).status).toBe(2);
    expect(last(d).q).toBeUndefined();
  });

  test("SCN-JRN-012-2 query, related, and status give no q", () => {
    const d = repo();
    for (const args of [["query", "alpha"], ["related", "REQ-AAA-001"], ["status"]]) {
      cli(d, args);
      expect(last(d).q).toBeUndefined();
    }
  });

  test("SCN-JRN-001-1 a status line keeps its sorted keys", () => {
    const d = repo();
    cli(d, ["status"]);
    expect(Object.keys(last(d))).toEqual(["at", "cmd", "exit", "ms", "signals", "v", "version"]);
    cli(d, ["context", "REQ-AAA-001"]);
    expect(Object.keys(last(d))).toEqual(["at", "cmd", "exit", "ms", "q", "signals", "v", "version"]);
  });

  test("SCN-JRN-015-1 stdout and stderr are equal with the switch on and off", () => {
    const d = repo();
    cli(d, ["status"], "0");
    for (const args of [["context", "REQ-AAA-001"], ["bundle", "REQ-AAA-001"], ["bundle", "REQ-AAA-001", "--block"]]) {
      const on = cli(d, args, "1");
      const off = cli(d, args, "0");
      expect(on.status).toBe(off.status);
      expect(on.stdout).toBe(off.stdout);
      expect(on.stderr).toBe(off.stderr);
    }
  });
});
