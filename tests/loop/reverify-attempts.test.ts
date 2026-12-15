// Covers: REQ-LOOP-025
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanEnv, planFiles, Project } from "../helpers.ts";

let p: Project;
let side: string;
beforeEach(() => {
  delete process.env.SPECCTX_RERUN;
  side = mkdtempSync(join(tmpdir(), "specctx-reattempt-"));
});
afterEach(() => {
  p?.cleanup();
  rmSync(side, { recursive: true, force: true });
});

const DIR = "openspec/changes/002-ids";
const flag = (n: string): string => join(side, n);
/** A Verify that passes until the flag file exists. */
const failsOn = (n: string): string => `test ! -f ${flag(n)}`;
const fails = (): string[] => (existsSync(p.path(".ctx/evidence/002")) ? readdirSync(p.path(".ctx/evidence/002")).filter((n) => n.startsWith("reverify.fail-")).sort() : []);
const failFile = (n: number): any => JSON.parse(p.read(`.ctx/evidence/002/reverify.fail-${n}.json`));

/** Change 002-ids with the given commands, one task each, every task closed and recording `src/a.ts`. */
async function setup(commands: string[]): Promise<void> {
  p = new Project();
  planFiles(p, "002-ids");
  p.write("src/a.ts", "a1\n");
  const lines = commands.map((c, i) => `- [ ] 1.${i + 1} Work on \`src/a.ts\`. [REQ-AAA-001] Verify: \`${c}\`\n`);
  p.write(`${DIR}/tasks.md`, `# Tasks\n\n## 1. Work\n\n${lines.join("")}`);
  for (let i = 1; i <= commands.length; i++) {
    const r = await p.run("task", "done", `002/1.${i}`);
    expect(r.code, r.out + r.err).toBe(0);
  }
}

/** Change `src/a.ts`, so every task is stale, and run reverify. */
async function failOnce(content: string): Promise<{ code: number; out: string }> {
  p.write("src/a.ts", content);
  return p.run("task", "reverify", "002-ids");
}

describe("reverify attempts", () => {
  test("SCN-LOOP-025-1 one batch of 13 tasks is one attempt", async () => {
    await setup(Array.from({ length: 13 }, () => failsOn("x")));
    writeFileSync(flag("x"), "");
    const r = await failOnce("a2\n");
    expect(r.code).toBe(1);
    expect(fails()).toEqual(["reverify.fail-1.json"]);
    const f = failFile(1);
    expect(f).toMatchObject({ attempt: 1, kind: "reverify", reason: "group-failed" });
    expect(f.tasks).toHaveLength(13);
    expect(f.groups).toHaveLength(1);
    expect(Object.keys(f)).toEqual(["at", "attempt", "groups", "kind", "reason", "stderr_tail", "tasks"]);
    expect(p.read(".ctx/evidence/.gitignore")).toContain("*.fail-*.json");
    execFileSync("git", ["init", "-q"], { cwd: p.root, env: cleanEnv() });
    expect(execFileSync("git", ["check-ignore", ".ctx/evidence/002/reverify.fail-1.json"], { cwd: p.root, env: cleanEnv(), encoding: "utf8" }).trim()).toBe(".ctx/evidence/002/reverify.fail-1.json");
    expect(existsSync(p.path(".ctx/questions.json")) ? p.read(".ctx/questions.json") : "").not.toContain("reverify");
    expect(r.out).not.toContain("blocked:");
  });

  test("SCN-LOOP-025-2 three failed groups are one attempt", async () => {
    await setup([failsOn("x"), `${failsOn("x")} && true`, `true && ${failsOn("x")}`]);
    writeFileSync(flag("x"), "");
    expect((await failOnce("a2\n")).code).toBe(1);
    expect(fails()).toEqual(["reverify.fail-1.json"]);
    expect(failFile(1)).toMatchObject({ attempt: 1 });
    expect(failFile(1).groups).toHaveLength(3);
  });

  test("SCN-LOOP-025-3 the third failure asks a human, a verify-mutated run counts", async () => {
    // the Verify appends to the recorded file once the flag `m` exists, so the run fails as verify-mutated
    await setup([`${failsOn("x")} && (test ! -f ${flag("m")} || echo m >> src/a.ts)`]);
    writeFileSync(flag("x"), "");
    expect((await failOnce("a2\n")).code).toBe(1);
    expect((await failOnce("a3\n")).code).toBe(1);
    rmSync(flag("x"));
    writeFileSync(flag("m"), "");
    const r = await failOnce("a4\n");
    expect(r.code).toBe(1);
    expect(r.out).toContain("verify-mutated src/a.ts");
    expect(failFile(3)).toMatchObject({ attempt: 3, reason: "verify-mutated src/a.ts" });
    expect(r.out.trimEnd().split("\n").at(-1)).toMatch(/^blocked: question \d+ written\./);
    const q = JSON.parse(p.read(".ctx/questions.json"));
    const open = (Array.isArray(q) ? q : q.questions).filter((x: any) => x.status === "open");
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ task: "002-ids", stage: "reverify" });
    const next = JSON.parse((await p.run("next", "--json", "--change", "002-ids")).out);
    expect(next).toMatchObject({ action: "ask", change: "002-ids", state: "question_open" });
  });

  test("an integrity stop writes no fail file", async () => {
    await setup([failsOn("x"), failsOn("x")]);
    p.write(".ctx/evidence/002/1.2.json", "{}\n");
    expect((await failOnce("a2\n")).code).toBe(1);
    expect(fails()).toEqual([]);
  });

  test("SCN-LOOP-025-4 fail files of task done, another change, and a resolved cap question do not count", async () => {
    await setup([failsOn("x")]);
    writeFileSync(flag("x"), "");
    const now = new Date(Date.now() + 1000).toISOString();
    p.write(".ctx/evidence/002/1.1.fail-1.json", JSON.stringify({ at: now, attempt: 1, stderr_tail: "", task: "002/1.1", verify: { command: "x", exit: 1 } }));
    p.write(".ctx/evidence/003/reverify.fail-1.json", JSON.stringify({ at: now, attempt: 1, groups: [], kind: "reverify", reason: "group-failed", stderr_tail: "", tasks: [] }));
    expect((await failOnce("a2\n")).code).toBe(1);
    expect(failFile(1).attempt).toBe(1);
    expect((await failOnce("a3\n")).code).toBe(1);
    const third = await failOnce("a4\n");
    expect(failFile(3).attempt).toBe(3);
    const n = /question (\d+)/.exec(third.out)![1]!;
    expect((await p.run("handoff", "resolve", n, "try again")).code).toBe(0);
    await new Promise((res) => setTimeout(res, 5));
    expect((await failOnce("a5\n")).code).toBe(1);
    expect(failFile(4).attempt).toBe(1);
  });

  test("a pass opens a new window", async () => {
    await setup([failsOn("x")]);
    writeFileSync(flag("x"), "");
    expect((await failOnce("a2\n")).code).toBe(1);
    expect((await failOnce("a3\n")).code).toBe(1);
    rmSync(flag("x"));
    await new Promise((res) => setTimeout(res, 5));
    expect((await failOnce("a4\n")).code).toBe(0);
    writeFileSync(flag("x"), "");
    await new Promise((res) => setTimeout(res, 5));
    expect((await failOnce("a5\n")).code).toBe(1);
    expect(failFile(3).attempt).toBe(1);
  });
  test("an input that stays unreadable reaches the cap", async () => {
    await setup([failsOn("x")]);
    for (let i = 1; i <= 3; i++) {
      p.write("src/a.ts", `a${i + 1}\n`);
      rmSync(p.path("src/a.ts"));
      mkdirSync(p.path("src/a.ts"));
      const r = await p.run("task", "reverify", "002-ids");
      expect(r.code).toBe(1);
      expect(r.out).toContain("input-unreadable src/a.ts");
      expect(failFile(i)).toMatchObject({ attempt: i, reason: "input-unreadable src/a.ts" });
      rmSync(p.path("src/a.ts"), { recursive: true });
    }
    const open = (JSON.parse(p.read(".ctx/questions.json")) as any[]).filter((x) => x.status === "open");
    expect(open).toMatchObject([{ task: "002-ids", stage: "reverify" }]);
    expect(JSON.parse((await p.run("next", "--json", "--change", "002-ids")).out)).toMatchObject({ action: "ask", human: true });
  });
});
