// Covers: REQ-JRN-011
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { cleanEnv, NO_ID_FIXTURE, REPO } from "../helpers.ts";

const CLI = join(REPO, "dist/cli.js");
let dir = "";
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = "";
});

test("SCN-JRN-011-4 a name carries a title, so no list holds it, and the counts keep it", () => {
  dir = mkdtempSync(join(tmpdir(), "specctx-names-"));
  cpSync(NO_ID_FIXTURE, dir, { recursive: true });
  const q = (...args: string[]): any => {
    const r = spawnSync("node", [CLI, ...args], { cwd: dir, encoding: "utf8", env: cleanEnv({ SPECCTX_JOURNAL: "1" }) });
    expect(r.status, r.stderr).toBe(0);
    return JSON.parse(readFileSync(join(dir, ".ctx/local/runs.jsonl"), "utf8").trim().split("\n").at(-1)!).q;
  };
  expect(q("context", "user-auth#session-timeout")).toEqual({ ask: [], n: { ask: 1, body: 2, omit: 0 }, omit: [] });
  expect(q("bundle", "user-auth#session-timeout")).toEqual({ ask: [], n: { ask: 1 } });
  expect(q("bundle", "user-auth#session-timeout", "--block")).toEqual({ ask: [], n: { ask: 1 } });
  // room for the task and the cards only, so the bodies drop
  const cut = q("context", "add-mfa/1.1", "--budget", "700");
  expect(cut.n.omit).toBeGreaterThan(0);
  expect([cut.ask, cut.omit]).toEqual([[], []]);
  const start = q("task", "start", "add-mfa/1.3");
  expect([start.ask, start.omit, start.n.ask]).toEqual([[], [], 1]);
  expect(readFileSync(join(dir, ".ctx/local/runs.jsonl"), "utf8")).not.toContain("user-auth");
});
