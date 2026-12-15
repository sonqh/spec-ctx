// Covers: REQ-TASK-004, REQ-TASK-020, REQ-TASK-021
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Project, cleanEnv } from "../helpers.ts";
import { sha256 } from "../../src/util/hash.ts";

let p: Project;
let side: string;
beforeEach(() => {
  side = mkdtempSync(join(tmpdir(), "specctx-reverify-"));
});
afterEach(() => {
  p?.cleanup();
  rmSync(side, { recursive: true, force: true });
});

const DIR = "openspec/changes/002-ids";
const TASKS = `${DIR}/tasks.md`;
const ev = (t: string): any => JSON.parse(p.read(`.ctx/evidence/002/${t}.json`));
const runs = (name: string): number => (existsSync(join(side, name)) ? readFileSync(join(side, name), "utf8").split("\n").filter(Boolean).length : 0);
/** A Verify that counts its runs in a file outside the project, so the count is no input of any task. */
const counted = (name: string, extra = ""): string => `echo run >> ${join(side, name)}${extra}`;

/** Change 002-ids with the given task lines. Each task is closed with `task done`. */
async function setup(lines: string[]): Promise<void> {
  p = new Project();
  p.write("src/a.ts", "a1\n");
  p.write("src/b.ts", "b1\n");
  p.write("src/c.ts", "c1\n");
  p.write(TASKS, `# Tasks\n\n## 1. Work\n\n${lines.map((l) => `${l}\n`).join("")}`);
  for (const l of lines) {
    const id = /^- \[ \] (\S+)/.exec(l)![1];
    const r = await p.run("task", "done", `002/${id}`);
    expect(r.code, r.out + r.err).toBe(0);
  }
  for (const f of readdirSync(side)) rmSync(join(side, f));
}

function git(...args: string[]): string {
  const r = spawnSync("git", args, { cwd: p.root, env: { ...cleanEnv(), GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" }, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}
function commitAll(): void {
  git("init", "-q");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
}

const line = (id: string, file: string, cmd: string): string => `- [ ] ${id} Work on \`${file}\`. [REQ-AAA-001] Verify: \`${cmd}\``;

describe("task reverify", () => {
  test("SCN-TASK-020-1 one group runs once for three tasks and leaves tasks.md as it was", async () => {
    await setup([line("1.1", "src/a.ts", counted("g")), line("1.2", "src/a.ts", counted("g")), line("1.3", "src/a.ts", counted("g"))]);
    const tasksBefore = p.read(TASKS);
    p.write("src/a.ts", "a2\n");
    commitAll();
    const head = git("rev-parse", "HEAD");
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code, r.out + r.err).toBe(0);
    expect(runs("g")).toBe(1);
    expect(r.out).toContain("reverify: 1 run(s), evidence written for 3 task(s)");
    for (const t of ["1.1", "1.2", "1.3"]) expect(ev(t).files["src/a.ts"]).toBe(sha256(Buffer.from("a2\n")));
    expect(p.read(TASKS)).toBe(tasksBefore);
    expect(git("rev-parse", "HEAD")).toBe(head);
    const changed = git("status", "--porcelain", "--untracked-files=all").split("\n").filter(Boolean).map((l) => l.slice(3)).filter((f) => !f.startsWith(".ctx/local/") && f !== ".ctx/index.json");
    expect(changed.sort()).toEqual([".ctx/evidence/002/1.1.json", ".ctx/evidence/002/1.2.json", ".ctx/evidence/002/1.3.json"]);
    expect((await p.run("check", "--strict")).out).not.toContain("stale-evidence 002");
  });

  test("SCN-TASK-020-2 only changed tasks run", async () => {
    await setup([line("1.1", "src/a.ts", counted("x")), line("1.2", "src/b.ts", counted("y")), line("1.3", "src/c.ts", counted("z"))]);
    p.write("src/a.ts", "a2\n");
    p.write("src/b.ts", "b2\n");
    const r = await p.run("task", "reverify", "002");
    expect(r.code, r.out).toBe(0);
    expect([runs("x"), runs("y"), runs("z")]).toEqual([1, 1, 0]);
  });

  test("SCN-TASK-020-3 integrity runs first", async () => {
    await setup([line("1.1", "src/a.ts", counted("g")), line("1.2", "src/b.ts", counted("g"))]);
    p.write(".ctx/evidence/002/1.2.json", "{}\n");
    p.write("src/a.ts", "a2\n");
    const before = p.read(".ctx/evidence/002/1.1.json");
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code).toBe(1);
    expect(r.out).toContain("evidence-invalid 002/1.2");
    expect(runs("g")).toBe(0);
    expect(p.read(".ctx/evidence/002/1.1.json")).toBe(before);
  });

  test("a changed Verify stops the run as verify-drift", async () => {
    await setup([line("1.1", "src/a.ts", counted("g"))]);
    p.write(TASKS, p.read(TASKS).replace(counted("g"), "true"));
    p.write("src/a.ts", "a2\n");
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code).toBe(1);
    expect(r.out).toContain("verify-drift 002/1.1");
    expect(runs("g")).toBe(0);
  });

  test("SCN-TASK-020-4 manual evidence is not run", async () => {
    p = new Project();
    p.write("src/a.ts", "a1\n");
    p.write(TASKS, "# Tasks\n\n- [ ] 1.1 Look at `src/a.ts`. [REQ-AAA-001] Verify: read it\n");
    expect((await p.run("task", "done", "002/1.1", "--manual", "read it")).code).toBe(0);
    p.write("src/a.ts", "a2\n");
    const before = p.read(".ctx/evidence/002/1.1.json");
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code).toBe(0);
    expect(r.out).toBe("reverify: nothing to run\n");
    expect(p.read(".ctx/evidence/002/1.1.json")).toBe(before);
  });

  test("SCN-TASK-020-5 --json prints one summary", async () => {
    await setup([line("1.1", "src/a.ts", counted("g")), line("1.2", "src/a.ts", counted("g")), line("1.3", "src/a.ts", counted("g"))]);
    p.write("src/a.ts", "a2\n");
    const r = await p.run("task", "reverify", "002-ids", "--json");
    expect(r.code).toBe(0);
    const j = JSON.parse(r.out);
    expect(Object.keys(j)).toEqual(expect.arrayContaining(["duration_ms", "executions", "failed", "groups", "passed", "selected"]));
    expect(j).toMatchObject({ selected: 3, executions: 1, failed: 0, passed: 1, outcome: "ok" });
  });

  test("an unknown change exits 2", async () => {
    await setup([line("1.1", "src/a.ts", "true")]);
    const r = await p.run("task", "reverify", "999");
    expect(r.code).toBe(2);
    expect(r.err).toContain("no active change 999");
  });
});

describe("reverify snapshot", () => {
  test("SCN-TASK-021-1 one group changes the input of another", async () => {
    await setup([line("1.1", "src/a.ts", counted("a")), line("1.2", "src/b.ts", counted("b", " && echo x >> src/a.ts"))]);
    p.write("src/a.ts", "a2\n");
    p.write("src/b.ts", "b2\n");
    const before = [p.read(".ctx/evidence/002/1.1.json"), p.read(".ctx/evidence/002/1.2.json")];
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code).toBe(1);
    expect(r.out).toContain("verify-mutated src/a.ts");
    expect([p.read(".ctx/evidence/002/1.1.json"), p.read(".ctx/evidence/002/1.2.json")]).toEqual(before);
  });

  test("SCN-TASK-021-2 a fresh task input changes", async () => {
    await setup([line("1.1", "src/a.ts", counted("a", " && echo x >> src/c.ts")), line("1.3", "src/c.ts", counted("c"))]);
    p.write("src/a.ts", "a2\n");
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code).toBe(1);
    expect(r.out).toContain("verify-mutated src/c.ts");
    expect(runs("c")).toBe(0);
  });

  test("SCN-TASK-021-3 a recorded deletion maps to null", async () => {
    await setup([line("1.1", "src/old.ts", counted("g"))]);
    p.write("src/old.ts", "o\n");
    // the file did not exist at the close, so the evidence maps it to null. Record a digest, then delete it.
    const e = ev("1.1");
    e.files["src/old.ts"] = sha256(Buffer.from("o\n"));
    p.write(".ctx/evidence/002/1.1.json", JSON.stringify(e));
    rmSync(p.path("src/old.ts"));
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code, r.out).toBe(0);
    expect(ev("1.1").files["src/old.ts"]).toBeNull();
  });

  test("SCN-TASK-021-4 an unreadable input stops the run", async () => {
    await setup([line("1.1", "src/a.ts", counted("g")), line("1.2", "src/b.ts", counted("g"))]);
    p.write("src/a.ts", "a2\n");
    rmSync(p.path("src/b.ts"));
    mkdirSync(p.path("src/b.ts"));
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code).toBe(1);
    expect(r.out).toContain("input-unreadable src/b.ts");
    expect(runs("g")).toBe(0);
  });

  test("SCN-TASK-021-5 one failed group writes no evidence", async () => {
    await setup([line("1.1", "src/a.ts", counted("a")), line("1.2", "src/b.ts", counted("b")), line("1.3", "src/c.ts", `${counted("c")} && test ! -f ${join(side, "fail")}`)]);
    writeFileSync(join(side, "fail"), "");
    p.write("src/a.ts", "a2\n");
    p.write("src/b.ts", "b2\n");
    p.write("src/c.ts", "c2\n");
    const before = ["1.1", "1.2", "1.3"].map((t) => p.read(`.ctx/evidence/002/${t}.json`));
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code).toBe(1);
    expect([runs("a"), runs("b"), runs("c")]).toEqual([1, 1, 1]);
    expect(r.out).toContain("fail ");
    expect(["1.1", "1.2", "1.3"].map((t) => p.read(`.ctx/evidence/002/${t}.json`))).toEqual(before);
  });

  test("SCN-TASK-021-6 a new named file is recorded from the first read", async () => {
    await setup([line("1.1", "src/a.ts", counted("g"))]);
    p.write(TASKS, p.read(TASKS).replace("Work on `src/a.ts`.", "Work on `src/a.ts` and `src/b.ts`."));
    p.write("src/a.ts", "a2\n");
    const r = await p.run("task", "reverify", "002-ids");
    expect(r.code, r.out).toBe(0);
    expect(ev("1.1").files["src/b.ts"]).toBe(sha256(Buffer.from("b1\n")));
  });

  test("SCN-TASK-021-7 and SCN-TASK-004-3 history stays and verified_at is new", async () => {
    await setup([line("1.1", "src/a.ts", counted("g"))]);
    const e0 = ev("1.1");
    e0.reopens = [{ at: e0.at, reason: "earlier" }];
    p.write(".ctx/evidence/002/1.1.json", JSON.stringify(e0));
    p.write("src/a.ts", "a2\n");
    await new Promise((r) => setTimeout(r, 5));
    expect((await p.run("task", "reverify", "002-ids")).code).toBe(0);
    const e1 = ev("1.1");
    expect(e1.at).toBe(e0.at);
    expect(e1.diff).toEqual(e0.diff);
    expect(e1.reopens).toEqual(e0.reopens);
    expect(e1.verified_at > e1.at).toBe(true);
    expect(Object.keys(e1.verify).sort()).toEqual(["command", "exit", "stderr_tail", "stdout_sha256"]);
    expect(e1.verify.exit).toBe(0);
    expect(Object.keys(e1)).toEqual([...Object.keys(e1)].sort());
  });

  test("SCN-TASK-021-8 a run resumes after a partial write", async () => {
    await setup([line("1.1", "src/a.ts", counted("x")), line("1.2", "src/a.ts", counted("y"))]);
    p.write("src/a.ts", "a2\n");
    const e1 = ev("1.1");
    e1.files["src/a.ts"] = sha256(Buffer.from("a2\n"));
    p.write(".ctx/evidence/002/1.1.json", JSON.stringify(e1));
    const r = await p.run("task", "reverify", "002-ids", "--json");
    expect(JSON.parse(r.out).tasks).toEqual(["002/1.2"]);
    expect([runs("x"), runs("y")]).toEqual([0, 1]);
  });

  test("SCN-TASK-021-9 a second run changes nothing", async () => {
    await setup([line("1.1", "src/a.ts", counted("g")), line("1.2", "src/a.ts", counted("g"))]);
    p.write("src/a.ts", "a2\n");
    expect((await p.run("task", "reverify", "002-ids")).code).toBe(0);
    const snap = p.snapshot();
    const r = await p.run("task", "reverify", "002-ids", "--json");
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toMatchObject({ selected: 0, executions: 0, outcome: "nothing" });
    expect(runs("g")).toBe(1);
    const after = p.snapshot();
    for (const [k, v] of snap) if (!k.startsWith(".ctx/local/") && k !== ".ctx/index.json") expect(after.get(k), k).toBe(v);
  });

  test("no temp file stays next to the evidence", async () => {
    await setup([line("1.1", "src/a.ts", counted("g"))]);
    p.write("src/a.ts", "a2\n");
    await p.run("task", "reverify", "002-ids");
    expect(readdirSync(p.path(".ctx/evidence/002")).sort()).toEqual(["1.1.json"]);
  });
});
