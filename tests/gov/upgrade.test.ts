// Covers: REQ-GOV-035
// The file under tests/fixtures/upgrade/ holds a small shop at each moment of one change, as release 0.8.0 left it.
// scripts/record-upgrade.sh made it with the real release. A moment is a commit, and its message is the answer of `next`.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { cleanEnv, Project, REPO } from "../helpers.ts";

const RECORD = readFileSync(join(REPO, "tests/fixtures/upgrade/0.8.0.fast-export"));
/** The names of the moments, in the order of the work. In the file one name can head two commits, in any order. */
const MOMENTS = [...new Set([...RECORD.toString("utf8").matchAll(/^commit refs\/moments\/(\S+)$/gm)].map((m) => m[1]!))].sort();
const CHANGE = "free-delivery";
const FOLDER = `openspec/changes/${CHANGE}`;
/** The files of each task. The work takes them from the last moment before the archive. */
const WORK: Record<string, string[]> = {
  [`${CHANGE}/1.1`]: ["src/delivery.mjs", "tests/delivery.test.mjs"],
  [`${CHANGE}/1.2`]: ["src/hint.mjs", "tests/hint.test.mjs"],
  [`${CHANGE}/2.1`]: ["docs/shop.md"],
};

interface Answer {
  action: string;
  state: string;
  task: string | null;
  human: boolean;
}

/** A repository with every moment, and the open project of the running test. */
let base: Project;
let p: Project | undefined;

function git(cwd: string, args: string[], input?: Buffer): string {
  const r = spawnSync("git", args, { cwd, env: cleanEnv(), encoding: "utf8", input });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

beforeAll(() => {
  base = new Project(null);
  git(base.root, ["init", "-q", "-b", "main"]);
  git(base.root, ["fast-import", "--quiet"], RECORD);
});
afterAll(() => base.cleanup());
afterEach(() => p?.cleanup());

/** What `next` of 0.8.0 said at a moment. */
const before = (moment: string): Answer => JSON.parse(git(base.root, ["log", "-1", "--format=%B", `refs/moments/${moment}`]));

/** The work tree of a moment, on the commit of that time. */
function open(moment: string): Project {
  const q = new Project(base.root);
  git(q.root, ["update-ref", "refs/heads/main", `refs/moments/${moment}^`]);
  git(q.root, ["read-tree", "-u", "--reset", `refs/moments/${moment}`]);
  git(q.root, ["reset", "-q"]);
  return q;
}

async function ok(q: Project, ...args: string[]): Promise<string> {
  const r = await q.run(...args);
  if (r.code !== 0) throw new Error(`${args.join(" ")}: exit ${r.code}\n${r.err}${r.out}`);
  return r.out;
}

const next = async (q: Project): Promise<Answer & { command: string; reason: string }> => JSON.parse(await ok(q, "next", "--json"));

/** One step of the specctx-run skill. The human of this test says yes to each question. */
async function act(q: Project): Promise<boolean> {
  const n = await next(q);
  const command = n.command.split(" ").slice(1);
  const take = (moment: string, file: string): void => q.write(file, git(base.root, ["show", `refs/moments/${moment}:${file}`]));
  switch (n.state) {
    case "no_change":
      return false;
    case "planning":
      for (const f of ["design.md", "tasks.md", "specs/orders/spec.md"]) take("04-planned", `${FOLDER}/${f}`);
      break;
    case "plan_stop":
      await ok(q, "handoff", "ask", "--change", CHANGE, "--plan", "Approve?");
      break;
    case "question_open": {
      const number = /handoff resolve (\S+)/.exec(n.command)![1]!;
      await ok(q, "handoff", "resolve", number, ...(n.command.includes("--approve") ? ["--approve"] : []), "yes");
      break;
    }
    case "task_started":
    case "task_failed":
      for (const f of WORK[n.task!]!) take("20-archive-approved", f);
      await ok(q, "task", "done", n.task!);
      break;
    case "task_open":
    case "evidence_stale":
    case "gate_due":
      await ok(q, ...command);
      break;
    case "gate_passed":
      if (n.human) await ok(q, "handoff", "ask", "--change", CHANGE, "archive?");
      else await ok(q, ...command);
      break;
    default:
      throw new Error(`no step for ${n.state}: ${n.reason}`);
  }
  await ok(q, "handoff", "write");
  return true;
}

describe("a project that 0.8.0 left in the middle of its work", () => {
  test("SCN-GOV-035-1 next gives the answer of 0.8.0 at each moment but one", async () => {
    const differs: Record<string, Answer> = {};
    for (const m of MOMENTS) {
      p = open(m);
      const { action, state, task, human } = await next(p);
      if (!isDeepStrictEqual({ action, state, task, human }, before(m))) differs[m] = { action, state, task, human };
      p.cleanup();
    }
    // REQ-LOOP-042 the plan question comes with the proposal alone. 0.8.0 asked for the other plan files first.
    expect(differs).toEqual({ "03-proposal": { action: "ask", state: "plan_stop", task: null, human: true } });
  }, 60_000);

  const middle = MOMENTS.slice(MOMENTS.indexOf("03-proposal"), MOMENTS.indexOf("20-archive-approved") + 1);
  for (const m of middle) {
    test(`SCN-GOV-035-2 the work goes on from ${m} to the archive`, async () => {
      p = open(m);
      let steps = 0;
      while (await act(p)) if (++steps > 40) throw new Error("the work has no end");
      const check = await p.run("check", "--strict");
      expect(check.code, check.out).toBe(0);
      expect(readdirSync(p.path("openspec/changes"))).toEqual(["archive"]);
      const spec = p.read("openspec/specs/orders/spec.md");
      expect(spec).toContain("the goods cost 35 dollars or more");
      expect(spec).toContain("### Requirement: REQ-ORD-003 Hint below the limit");
      for (const t of Object.keys(WORK)) expect(existsSync(p.path(`.ctx/evidence/${t}.json`)), t).toBe(true);
    }, 60_000);
  }

  test("SCN-GOV-035-3 the record holds each kind of state", () => {
    const states = {
      "05-plan-question": ["question_open", null],
      "07-task-started": ["task_started", `${CHANGE}/1.1`],
      "09-verify-failed": ["task_failed", `${CHANGE}/1.1`],
      "13-task-question": ["question_open", `${CHANGE}/1.2`],
      "16-evidence-stale": ["evidence_stale", `${CHANGE}/1.1`],
      "20-archive-approved": ["gate_passed", null],
    };
    const got = Object.fromEntries(Object.keys(states).map((m) => [m, [before(m).state, before(m).task]]));
    expect(got).toEqual(states);
  });

  test("REQ-GOV-035 the script records the moments of the file", () => {
    const script = readFileSync(join(REPO, "scripts/record-upgrade.sh"), "utf8");
    const names = [...script.matchAll(/^moment (\S+)$/gm)].map((m, i) => `${String(i + 1).padStart(2, "0")}-${m[1]}`);
    expect(MOMENTS).toEqual(names);
  });
});
