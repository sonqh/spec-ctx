// Covers: REQ-JRN-002, REQ-JRN-003, REQ-JRN-005, SCN-JRN-002-4, SCN-JRN-005-3
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { laneSignal } from "../../src/journal/note.ts";
import { loopSeen } from "../../src/journal/waiting.ts";
import { cleanEnv, Project, REPO } from "../helpers.ts";

const FILE = ".ctx/local/runs.jsonl";
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});
function project(...lines: string[]): Project {
  const p = new Project(null);
  cleanups.push(() => p.cleanup());
  if (lines.length) p.write(FILE, lines.map((l) => l + "\n").join(""));
  return p;
}
const run = (cmd: string, at: string, signals: string[] = [], exit = 0): string => JSON.stringify({ at, cmd, exit, ms: 1, signals, v: 1, version: "0" });

describe("the lane signals", () => {
  test("SCN-JRN-002-4 the signal of each decision", () => {
    expect(laneSignal("lanes_busy", true)).toBe("no-free-lane");
    expect(laneSignal("lanes_busy", false)).toBeUndefined();
    expect(laneSignal("merge_first", true)).toBe("merge-first");
    expect(laneSignal("merge_first", false)).toBe("merge-first");
    expect(laneSignal("task_open", true)).toBeUndefined();
  });

  test("SCN-JRN-002-4 a next with work writes no lane signal", () => {
    const p = project();
    p.write("openspec/config.yaml", "schema: spec-driven\n");
    const r = spawnSync("node", [join(REPO, "dist/cli.js"), "next"], { cwd: p.root, encoding: "utf8", env: cleanEnv({ SPECCTX_JOURNAL: "1" }) });
    expect(r.status, r.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(p.root, FILE), "utf8"))).toMatchObject({ cmd: "next", exit: 0, signals: [] });
  });
});

describe("what next reads", () => {
  test("SCN-JRN-005-3 the last next decides who waits", () => {
    const busy = run("next", "T1", ["no-free-lane"]);
    expect(loopSeen(project().root)).toBeNull();
    expect(loopSeen(project(busy, run("bundle", "T2")).root)).toEqual({ waitsSince: "T1", stopped: false });
    expect(loopSeen(project(busy, run("next", "T2", ["no-free-lane"])).root)!.waitsSince).toBe("T2");
    expect(loopSeen(project(busy, run("next", "T2")).root)!.waitsSince).toBeNull();
    // only a start that passed ends the wait
    expect(loopSeen(project(busy, run("task start", "T2")).root)!.waitsSince).toBeNull();
    expect(loopSeen(project(busy, run("task start", "T2", [], 1)).root)!.waitsSince).toBe("T1");
  });

  test("SCN-JRN-005-3 a stop holds until a start passes", () => {
    const stop = run("next", "T1", ["merge-first"]);
    expect(loopSeen(project(stop, run("next", "T2"), run("task start", "T3", [], 1), run("next", "T4")).root)!.stopped).toBe(true);
    expect(loopSeen(project(stop, run("next", "T2"), run("task start", "T3")).root)!.stopped).toBe(false);
  });

  test("SCN-JRN-005-3 a damaged line counts for nothing, and the read writes nothing", () => {
    const p = project(run("next", "T1", ["no-free-lane"]), "{ not json", "null", "7", '{"cmd":"next","exit":0,"signals":"no-free-lane"', "");
    const before = readFileSync(join(p.root, FILE), "utf8");
    expect(loopSeen(p.root)!.waitsSince).toBe("T1");
    expect(readFileSync(join(p.root, FILE), "utf8")).toBe(before);
    expect(readdirSync(join(p.root, ".ctx/local"))).toEqual(["runs.jsonl"]);
    expect(loopSeen(project('{"cmd":"next","exit":0,"signals":"no-free-lane"}').root)).toEqual({ waitsSince: null, stopped: false });
  });

  test("SCN-JRN-005-3 a long journal gives its end", () => {
    const old = Array.from({ length: 2000 }, () => run("bundle", "T0"));
    expect(loopSeen(project(run("next", "T1", ["no-free-lane"]), ...old).root)!.waitsSince).toBeNull();
    expect(loopSeen(project(...old, run("next", "T1", ["no-free-lane"])).root)!.waitsSince).toBe("T1");
  });
});
