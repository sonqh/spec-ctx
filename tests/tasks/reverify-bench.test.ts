// Covers: REQ-TASK-020, REQ-LOOP-008
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanEnv, COVERS, planFiles, Project } from "../helpers.ts";
import { asked } from "../handoff/asked.ts";

// The consumer shape of issue 74: 13 done tasks share one Verify script, and one edit of the script makes all of
// them stale. The old route reopened and closed each task. `task reverify` runs the script once.

let p: Project;
let side: string;
beforeEach(() => {
  delete process.env.SPECCTX_RERUN;
  side = mkdtempSync(join(tmpdir(), "specctx-bench-"));
});
afterEach(() => {
  p?.cleanup();
  rmSync(side, { recursive: true, force: true });
});

const DIR = "openspec/changes/002-ids";
/** IDs built at run time, so the index of this repo does not read test data as links. */
const NOTE = ["REQ", "NOTE", "001"].join("-");
const NOTE_SCN = ["SCN", "NOTE", "001", "1"].join("-");
const COUNT = (): string => join(side, "runs.log");
const runs = (): number => (existsSync(COUNT()) ? readFileSync(COUNT(), "utf8").split("\n").filter(Boolean).length : 0);

function git(...args: string[]): string {
  const r = spawnSync("git", args, { cwd: p.root, env: cleanEnv(), encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

/** 13 done tasks, each with the Verify `sh scripts/check.sh`, in a git repo with one commit per task. */
async function consumer(): Promise<void> {
  p = new Project();
  planFiles(p, "002-ids");
  p.write("spec-ctx.toml", '[loop]\ncommit = "task"\n');
  p.write("scripts/check.sh", `echo run >> ${COUNT()}\n`);
  const lines = Array.from({ length: 13 }, (_, i) => `- [ ] 1.${i + 1} Step ${i + 1}. [REQ-AAA-001] Verify: \`sh scripts/check.sh\`\n`);
  p.write(`${DIR}/tasks.md`, `# Tasks\n\n## 1. Work\n\n${lines.join("")}`);
  git("init", "-q");
  // task done commits in a separate Git process. Give the fixture its own identity.
  git("config", "user.name", "T");
  git("config", "user.email", "t@example.com");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  for (let i = 1; i <= 13; i++) {
    const r = await p.run("task", "done", `002/1.${i}`);
    expect(r.code, r.out + r.err).toBe(0);
  }
  expect(Number(git("rev-list", "--count", "HEAD"))).toBe(14); // base plus 13 task commits
  rmSync(COUNT(), { force: true });
  p.write("scripts/check.sh", `# edited\necho run >> ${COUNT()}\n`);
}

describe("reverify against the old route", () => {
  test("the old route runs the script 13 times and writes 13 commits", async () => {
    await consumer();
    const head = git("rev-list", "--count", "HEAD").trim();
    for (let i = 1; i <= 13; i++) {
      expect((await p.run("task", "reopen", `002/1.${i}`, "stale evidence: scripts/check.sh")).code).toBe(0);
      expect((await p.run("task", "done", `002/1.${i}`)).code).toBe(0);
    }
    expect(runs()).toBe(13);
    expect(Number(git("rev-list", "--count", "HEAD")) - Number(head)).toBe(13);
    // 26 commands and 13 commits take about 5 s. The limit is the one of bunfig.toml, which bun does not apply.
  }, 20_000);

  test("task reverify runs the script once and writes no commit", async () => {
    await consumer();
    const head = git("rev-parse", "HEAD");
    const r = await p.run("task", "reverify", "002-ids", "--json");
    expect(r.code, r.out + r.err).toBe(0);
    expect(JSON.parse(r.out)).toMatchObject({ selected: 13, executions: 1, passed: 1, failed: 0, outcome: "ok" });
    expect(runs()).toBe(1);
    expect(git("rev-parse", "HEAD")).toBe(head);
    expect((await p.run("check", "--strict")).out).not.toContain("stale-evidence 002");

    const snap = p.snapshot();
    const again = await p.run("task", "reverify", "002-ids", "--json");
    expect(again.code).toBe(0);
    expect(JSON.parse(again.out)).toMatchObject({ selected: 0, executions: 0, outcome: "nothing" });
    expect(runs()).toBe(1);
    const after = p.snapshot();
    for (const [k, v] of snap) if (!k.startsWith(".ctx/local/") && k !== ".ctx/index.json") expect(after.get(k), k).toBe(v);
  });
});

describe("the managed loop", () => {
  test("next drives start, done, reverify, and the gate to the archive stop", async () => {
    p = new Project();
    // the fixture change 001-x holds an open task. Close it by hand, so the gate sees only this change.
    rmSync(p.path("openspec/changes/001-x"), { recursive: true, force: true });
    rmSync(p.path(".ctx/evidence/001"), { recursive: true, force: true });
    planFiles(p, "002-ids");
    p.write(`${DIR}/specs/notes/spec.md`, `## Purpose\n\nKeep notes.\n\n## ADDED Requirements\n\n### Requirement: ${NOTE} Note\nThe tool SHALL keep a note.\n\n#### Scenario: ${NOTE_SCN} Keep\n- **WHEN** a note is written\n- **THEN** it stays\n`);
    p.write("tests/note.cases.ts", `// ${COVERS}${NOTE}\n// ${NOTE_SCN}\n`);
    p.write("src/a.ts", "export const a = 1;\n");
    const V = "Verify: `test -f tests/note.cases.ts && sh scripts/check.sh`";
    p.write("scripts/check.sh", `echo run >> ${COUNT()}\n`);
    p.write(`${DIR}/tasks.md`, `# Tasks\n\n## 1. Work\n\n- [ ] 1.1 One \`src/a.ts\`. [${NOTE}] ${V}\n- [ ] 1.2 Two \`src/a.ts\`. [${NOTE}] ${V}\n- [ ] 1.3 Three \`src/b.ts\`. [${NOTE}] ${V}\n`);
    const seen: string[] = [];
    let edited = false;
    for (let i = 0; i < 30; i++) {
      const r = await p.run("next", "--json", "--change", "002-ids");
      expect(r.code, r.err).toBe(0);
      const n = JSON.parse(r.out) as { action: string; command: string | null; human: boolean; state: string; task: string | null };
      seen.push(`${n.action}:${n.state}`);
      if (n.action === "archive" && n.human) break;
      if (n.action === "ask" && n.state === "plan_stop") {
        expect((await p.run("handoff", "ask", "--change", "002-ids", "--plan", "plan ready?")).code).toBe(0);
        const q = asked(p).at(-1)!.n;
        expect((await p.run("handoff", "resolve", String(q), "--approve", "yes")).code).toBe(0);
      } else if (n.action === "start") {
        expect((await p.run("task", "start", n.task!)).code).toBe(0);
      } else if (n.action === "work") {
        // task 1.3 edits src/a.ts, which 1.1 and 1.2 recorded
        if (n.task === "002/1.3") {
          p.write("src/b.ts", "export const b = 2;\n");
          p.append("src/a.ts", "export const later = 2;\n");
          edited = true;
        }
        const d = await p.run("task", "done", n.task!);
        expect(d.code, d.out + d.err).toBe(0);
      } else if (n.action === "repair") {
        expect(n.command).toBe("specctx task reverify 002-ids");
        expect((await p.run("task", "reverify", "002-ids")).code).toBe(0);
      } else if (n.action === "gate") {
        const g = await p.run("gate", "--strict");
        expect(g.code, g.out + g.err).toBe(0);
      } else {
        throw new Error(`unexpected ${r.out}`);
      }
    }
    expect(edited).toBe(true);
    expect(seen.at(-1)).toBe("archive:gate_passed");
    expect(seen.filter((s) => s.startsWith("repair:"))).toEqual(["repair:evidence_stale"]);
    // one reverify for the two stale tasks, after the last close
    expect(seen.indexOf("repair:evidence_stale")).toBeGreaterThan(seen.lastIndexOf("work:task_started"));
  });
});
