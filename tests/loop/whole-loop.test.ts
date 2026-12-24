// Covers: REQ-LEARN-002, REQ-LEARN-003, REQ-LEARN-013, REQ-LOOP-001, REQ-LOOP-015, SCN-LOOP-015-1
// The whole loop of ADR-017. A worker runs only `next` and the command that it prints, with the real clock (096/8.1).
// The two commits of the plan and the archive are the steps of the specctx-run skill.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { git, put, repo, type Repo } from "../git/repo.ts";
import { COVERS, Project, type Run, TAG } from "../helpers.ts";

const WHO = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
const FIRST = "001-find";
const saved: Record<string, string | undefined> = {};
let r: Repo;
let p: Project;

interface Decision {
  action: string;
  change: string | null;
  command: string | null;
  human: boolean;
  reason: string | null;
  state: string;
  task: string | null;
}

const spec = (n: number, delta: boolean): string =>
  `# search\n\n${delta ? "## ADDED Requirements" : "## Purpose\n\nThe search finds each note that the user wrote in this project.\n\n## Requirements"}\n\n### Requirement: REQ-SEA-00${n} Find ${n}\nThe system SHALL find the note.\n\n#### Scenario: SCN-SEA-00${n}-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds the note\n`;

/** The four planning files of one change. Two tasks edit src/a.ts and src/b.ts, and one test proves both. */
function planOf(change: string, n: number): Record<string, string> {
  const dir = `openspec/changes/${change}`;
  const task = (num: string, f: string): string => `- [ ] ${num} Edit \`src/${f}.ts\` and \`tests/find${n}.test.sh\`. [REQ-SEA-00${n}] Verify: \`sh tests/find${n}.test.sh\`\n`;
  return {
    [`${dir}/proposal.md`]: "## Why\n\nA user cannot find a note.\n\n## What Changes\n\n- The search finds a note.\n",
    [`${dir}/specs/search/spec.md`]: spec(n, true),
    [`${dir}/design.md`]: "# Design\n\n## Decisions\n\n- D1 One function.\n",
    [`${dir}/tasks.md`]: `# Tasks\n\n## 1. Search\n\n${task("1.1", "a")}${task("1.2", "b")}`,
  };
}

beforeEach(() => {
  for (const [k, v] of Object.entries(WHO)) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  saved.SPECCTX_NOW = process.env.SPECCTX_NOW;
  delete process.env.SPECCTX_NOW;
  r = repo();
  p = new Project(null);
  git(r.top, "config", "core.hooksPath", "/dev/null");
  put(r.top, "spec-ctx.toml", '[loop]\ncommit = "task"\n\n[skills]\nplan = ["product-manager", "docs/skills/architect/SKILL.md"]\nreview = ["architect"]\n');
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", spec(1, false));
  put(r.top, "src/base.ts", `${TAG}SEA-001\nexport const base = 1;\n`);
  put(r.top, "tests/base.test.sh", `# ${COVERS}REQ-SEA-001, SCN-SEA-001-1\ntest -f src/base.ts\n`);
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/local/\n.ctx/handoff.md\n");
  r.commit();
  for (const [rel, text] of Object.entries(planOf(FIRST, 2))) put(r.top, rel, text);
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  r.cleanup();
  p.cleanup();
});

/** Split a printed command as a shell does, so a wrong quote fails the test. Each `&&` part is one call. */
function calls(command: string): string[][] {
  const out = execFileSync("sh", ["-c", `specctx() { for a in "$@"; do printf '%s\\0' "$a"; done; printf '\\n\\0'; }\n${command}`], { encoding: "utf8" });
  return out.split("\n\0").filter(Boolean).map((c) => c.split("\0").filter(Boolean));
}

async function run(command: string): Promise<Run> {
  let last: Run = { code: -1, out: "", err: "" };
  for (const args of calls(command)) {
    last = await p.runIn(r.top, ...args);
    expect(last.code, `${command}\n${last.out}${last.err}`).toBe(0);
  }
  return last;
}
const next = async (): Promise<Decision> => JSON.parse((await run("specctx next --json")).out) as Decision;

/** What the owner and the reviewer say, in order. An empty list means yes, and no fault. */
interface Script {
  plan?: string[];
  archive?: string[];
  /** the review finds this fault in task 1.1 the first time */
  fault?: string;
}

/** Run `next` and its command until `until` holds, and return the states in order. A stop or an unknown action fails. */
async function work(until: (d: Decision) => boolean, script: Script = {}): Promise<{ states: string[]; last: Decision; asked: string[] }> {
  const states: string[] = [];
  const asked: string[] = [];
  let edits = 0;
  let stage: "plan" | "archive" = "plan";
  for (let i = 0; i < 60; i++) {
    const d = await next();
    if (until(d)) return { states, last: d, asked };
    states.push(d.task === null ? d.state : `${d.state} ${d.task}`);
    const n = 2;
    switch (d.state) {
      case "skill_plan":
      case "skill_review":
        expect(d.human).toBe(false);
        if (d.state === "skill_review" && script.fault) {
          await run(`specctx task reopen ${d.change!.slice(0, 3)}/1.1 "${script.fault}"`);
          script.fault = undefined;
          break;
        }
        await run(d.command!.replace("<result>", "no fault"));
        break;
      case "plan_stop":
        expect(d.human).toBe(true);
        stage = "plan";
        await run(d.command!);
        break;
      case "question_open": {
        // only the owner runs this command
        expect(d.human).toBe(true);
        asked.push(d.reason!);
        const no = script[stage]?.shift();
        await run(d.command!.replace("<--approve|--reject>", no ? "--reject" : "--approve").replace("<answer>", no ?? "yes"));
        if (!no && stage === "plan") await run(`specctx commit plan ${d.change}`);
        break;
      }
      case "task_started":
        put(r.top, `src/${d.task!.endsWith(".1") ? "a" : "b"}.ts`, `${TAG}SEA-00${n}\nexport const v = ${edits++};\n`);
        put(r.top, `tests/find${n}.test.sh`, `# ${COVERS}REQ-SEA-00${n}, SCN-SEA-00${n}-1\ntest -f src/a.ts\n`);
        await run(d.command!);
        break;
      case "gate_passed":
        stage = "archive";
        await run(d.command!);
        if (!d.human) await run(`specctx commit archive ${d.change}`);
        break;
      default:
        expect(["task_open", "evidence_stale", "gate_due"], JSON.stringify(d)).toContain(d.state);
        await run(d.command!);
    }
  }
  throw new Error(`no end after 60 steps: ${states.join(", ")}`);
}

const clean = (): string => git(r.top, "status", "--porcelain");
const START = ["task_open 001/1.1", "task_started 001/1.1", "task_open 001/1.2", "task_started 001/1.2"];

describe("the loop that calls the skills", () => {
  test("from a finished plan to the archive", async () => {
    const one = await work((d) => d.state === "no_change", { fault: "wrong path" });
    expect(one.states).toEqual([
      "skill_plan", "skill_plan", "plan_stop", "question_open",
      ...START,
      "skill_review", "task_open 001/1.1", "task_started 001/1.1", "skill_review",
      "gate_due", "gate_passed", "question_open", "gate_passed",
    ]);
    // the owner answers two questions
    expect(one.asked).toHaveLength(2);
    // the commits of the loop hold every record
    expect(clean()).toBe("");
    expect(git(r.top, "ls-files", ".ctx/ran").split("\n")).toHaveLength(3);
    expect(existsSync(join(r.top, `openspec/changes/${FIRST}`))).toBe(false);
    expect(one.last).toMatchObject({ action: "plan", human: true, command: "specctx new change <name>" });
  }, 60_000);

  test("a rejection of the owner brings each step back once, and the loop still ends", async () => {
    const one = await work((d) => d.state === "no_change", { fault: "wrong path", plan: ["split the lane"], archive: ["the docs are wrong"] });
    const ask = ["skill_plan", "skill_plan", "plan_stop", "question_open"];
    const close = ["skill_review", "gate_due", "gate_passed", "question_open"];
    expect(one.states).toEqual([
      ...ask, ...ask, ...START,
      "skill_review", "task_open 001/1.1", "task_started 001/1.1",
      ...close, ...close, "gate_passed",
    ]);
    expect(one.asked).toHaveLength(4);
    expect(clean()).toBe("");
  }, 60_000);
});
