// Covers: REQ-GOV-037, SCN-GOV-037-1
// The record in tests/fixtures/compatibility/record.json is the promise of docs/compatibility.md for the --json output.
// An edit of the record is an edit of the promise. After 1.0.0 a 1.x release only adds optional fields to it.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { cleanEnv, COVERS, Project, REPO, TAG } from "../helpers.ts";

interface Recorded {
  json: Record<string, string> | null;
  /** the document of gate --rerun */
  json_rerun?: Record<string, string>;
}
const RECORD = JSON.parse(readFileSync(join(REPO, "tests/fixtures/compatibility/record.json"), "utf8")) as { commands: Record<string, Recorded> };

/** What the runs of one command printed: the types of each path, and how many objects had the field. */
interface Seen {
  types: Map<string, Set<string>>;
  has: Map<string, number>;
  objects: Map<string, number>;
}
const seen = new Map<string, Seen>();
const add = (m: Map<string, number>, k: string): void => void m.set(k, (m.get(k) ?? 0) + 1);

/** `$` is the document, `$[]` an item of a list, and `$.a` a field. */
function walk(s: Seen, path: string, v: unknown): void {
  const type = v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
  s.types.set(path, (s.types.get(path) ?? new Set()).add(type));
  if (Array.isArray(v)) for (const x of v) walk(s, `${path}[]`, x);
  else if (v !== null && typeof v === "object") {
    add(s.objects, path);
    for (const [k, x] of Object.entries(v)) {
      add(s.has, `${path}.${k}`);
      walk(s, `${path}.${k}`, x);
    }
  }
}

/** The fields of one command in the form of the record. A field that some objects lack has the mark `optional`. */
function fields(s: Seen): Record<string, string> {
  const out: Record<string, string> = {};
  for (const path of [...s.types.keys()].sort()) {
    const parent = path.slice(0, path.lastIndexOf("."));
    const optional = s.has.has(path) && s.has.get(path)! < s.objects.get(parent)!;
    out[path] = [...s.types.get(path)!].sort().join(" or ") + (optional ? ", optional" : "");
  }
  return out;
}

/** Run a command with --json. The exit code is a part of each step. A run with no document prints nothing on stdout. */
async function json(p: Project, code: number, ...args: string[]): Promise<any> {
  // gate --rerun runs another step and prints another document
  const name = args.includes("--rerun") ? "gate --rerun" : args[1] !== undefined && RECORD.commands[`${args[0]} ${args[1]}`] ? `${args[0]} ${args[1]}` : args[0]!;
  const r = await p.run(...args, "--json");
  expect(r.code, `${args.join(" ")}\n${r.err}${r.out}`).toBe(code);
  const v: unknown = JSON.parse(r.out);
  let s = seen.get(name);
  if (!s) seen.set(name, (s = { types: new Map(), has: new Map(), objects: new Map() }));
  walk(s, "$", v);
  return v;
}

const RQ = "RE" + "Q-UA-";
const SC = "SC" + "N-UA-";
const req = (n: string, title: string): string =>
  `### Requirement: ${RQ}${n} ${title}\nThe system SHALL work.\n\n#### Scenario: ${SC}${n}-1 Case\n- **WHEN** a\n- **THEN** b\n\n`;
const spec = (body: string): string => `# login\n\n## Purpose\nLogin of a user with a name and a password of their own choice.\n\n## Requirements\n\n${body}`;
const DIR = "openspec/changes/001-reset";

const REPORT = (inner: string): string => `<testsuites><testsuite name="s"><testcase name="${SC}001-1 x">${inner}</testcase></testsuite></testsuites>\n`;

const projects: Project[] = [];
function git(p: Project, ...args: string[]): void {
  const r = spawnSync("git", args, { cwd: p.root, env: { ...cleanEnv(), GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" }, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
}

/** A project with one finished requirement and no change. */
function project(toml: string): Project {
  const p = new Project(null);
  projects.push(p);
  p.write("spec-ctx.toml", toml);
  p.write("openspec/specs/login/spec.md", spec(req("001", "Password")));
  p.write("src/a.ts", `${TAG}UA-001\nexport const a = 1;\n`);
  p.write("tests/a.test.ts", `// ${COVERS}${RQ}001, ${SC}001-1\n`);
  mkdirSync(p.path("openspec/changes/archive"), { recursive: true });
  git(p, "init", "-q", "-b", "main");
  git(p, "config", "user.name", "t");
  git(p, "config", "user.email", "t@t");
  git(p, "config", "commit.gpgsign", "false");
  git(p, "add", "-A");
  git(p, "commit", "-q", "-m", "base");
  return p;
}

const task = (id: string, text: string, verify?: string): string => `- [ ] ${id} ${text} [${RQ}002]${verify ? ` Verify: \`${verify}\`` : ""}\n`;

/** One change from the plan to the archive, with each command of the loop. */
async function loop(): Promise<void> {
  const p = project('[verify]\njunit = ["out/*.xml"]\n[loop]\nmax_attempts = 2\ncommit = "task"\n[skills]\nreview = ["reviewer"]\n');
  await json(p, 0, "status");
  await json(p, 0, "next");
  await json(p, 1, "task", "next");
  p.write(`${DIR}/proposal.md`, "## Why\n\nA user who forgets the password cannot log in today, and support resets it by hand.\n\n## What Changes\n\nA reset.\n");
  await json(p, 0, "handoff", "ask", "--change", "001", "--plan", "ok?");
  await json(p, 0, "status");
  await json(p, 0, "next");
  await json(p, 0, "handoff", "resolve", "1", "--approve", "yes");
  p.write(`${DIR}/design.md`, "# Design\n\n## Decisions\n\n- D1 Send a mail.\n");
  p.write(`${DIR}/specs/login/spec.md`, `## ADDED Requirements\n\n${req("002", "Reset")}`);
  p.write(`${DIR}/tasks.md`, `# Tasks\n\n## 1. Code\n\n${task("1.1", "Edit `src/b.ts` as D1 says.", "test -f src/b.ts && node tests/b.test.ts")}\n## 2. Docs\n\nAfter: 1\n\n${task("2.1", "Edit `docs/b.md`.", "test -f docs/b.md")}`);
  await json(p, 0, "check", "--strict");
  p.write("notes.txt", "x\n");
  await json(p, 0, "commit", "plan", "001");
  await json(p, 0, "lanes");
  await json(p, 0, "task", "next");
  await json(p, 1, "task", "verify", "001/1.1");
  await json(p, 0, "task", "start", "001/1.1");
  await json(p, 0, "status");
  await json(p, 0, "next");
  await json(p, 0, "lanes");
  p.write("tests/b.test.ts", `// ${COVERS}${RQ}001\n`);
  // the test file covers no cited requirement, so the command does not run
  await json(p, 1, "task", "done", "001/1.1");
  p.write("tests/b.test.ts", `// ${COVERS}${RQ}002, ${SC}002-1\n`);
  await json(p, 1, "task", "done", "001/1.1");
  await json(p, 0, "next");
  // the second failure reaches the cap and asks
  await json(p, 1, "task", "done", "001/1.1");
  p.write("src/b.ts", `${TAG}UA-002\n`);
  await json(p, 0, "task", "verify", "001/1.1");
  await json(p, 0, "task", "done", "001/1.1");
  await json(p, 0, "task", "reopen", "001/1.1", "once more");
  await json(p, 0, "handoff", "write");
  await json(p, 0, "task", "done", "001/1.1");
  await json(p, 0, "handoff", "ask", "--task", "001/2.1", "which page?");
  await json(p, 0, "handoff", "write");
  await json(p, 0, "handoff", "resolve", "3", "this one");
  p.write("docs/b.md", "b\n");
  await json(p, 0, "task", "done", "001/2.1");
  // a file of the evidence that git now ignores stays out of the commit
  p.write(".gitignore", "docs/\n");
  git(p, "rm", "-q", "--cached", "docs/b.md");
  await json(p, 0, "commit", "task", "001/2.1");
  await json(p, 0, "task", "reverify", "001");
  p.write("src/b.ts", `${TAG}UA-002\nexport {};\n`);
  await json(p, 0, "check", "--strict");
  await json(p, 0, "commit", "task", "001/1.1");
  await json(p, 0, "impact", "src/b.ts");
  await json(p, 0, "task", "reverify", "001");
  p.write("tests/b.test.ts", `// ${COVERS}${RQ}002, ${SC}002-1\nprocess.exit(1);\n`);
  await json(p, 1, "task", "reverify", "001");
  await json(p, 1, "task", "reverify", "001");
  p.write("tests/b.test.ts", `// ${COVERS}${RQ}002, ${SC}002-1\n`);
  await json(p, 0, "handoff", "resolve", "4", "fixed");
  await json(p, 0, "task", "reverify", "001");
  await json(p, 0, "next");
  await json(p, 0, "ran", "reviewer", "no fault", "--change", "001");
  await json(p, 0, "context", "001/1.1");
  await json(p, 0, "context", "001/1.1", "--budget", "10");
  // one of these sizes keeps the cards and drops a body
  for (const n of ["400", "450", "500", "550"]) for (const c of ["context", "bundle"]) await json(p, 0, c, "001/1.1", "--budget", n);
  await json(p, 0, "bundle", `${RQ}001`, `${RQ}002`);
  await json(p, 0, "bundle", `${RQ}001`, "--block");
  await json(p, 0, "bundle", "001", "--budget", "10");
  for (const x of ["001/1.1", `${RQ}002`, "src/b.ts", "001"]) await json(p, 0, "related", x);
  await json(p, 0, "query", "--change", "001", "--all", "--limit", "0");
  await json(p, 0, "query", "--change", "main", "--all", "--limit", "0");
  await json(p, 0, "gate", "--strict");
  await json(p, 0, "next");
  const tasks = p.read(`${DIR}/tasks.md`);
  p.write(`${DIR}/tasks.md`, tasks.replace("test -f docs/b.md", "test -s docs/b.md"));
  await json(p, 1, "task", "reverify", "001");
  await json(p, 0, "handoff", "resolve", "5", "--reject", "keep it");
  await json(p, 0, "next");
  p.write(`${DIR}/tasks.md`, tasks);
  p.write(`${DIR}/proposal.md`, "## Why\n\nShort.\n");
  await json(p, 0, "archive", "001-reset");
  await json(p, 0, "commit", "archive", "001");
  git(p, "add", "-A");
  git(p, "commit", "-q", "-m", "rest");
  await json(p, 0, "commit", "archive", "001");
  await json(p, 0, "impact", "src/b.ts", "--archived");
  await json(p, 0, "status");
  await json(p, 0, "next");
}

/** The answers that the loop above does not give: findings, no commit, a manual close, reports, and new IDs. */
async function aside(): Promise<void> {
  const p = project('[verify]\njunit = ["out/*.xml"]\n');
  p.write(`${DIR}/proposal.md`, "## Why\n\nA reset.\n");
  p.write(`${DIR}/specs/login/spec.md`, `## MODIFIED Requirements\n\n${req("001", "Another title")}## REMOVED Requirements\n\n### Requirement: ${RQ}009 Gone\n\n**Reason**: x\n\n**Migration**: y\n\n`);
  p.write("tests/skip.sh", "mkdir -p out && cp tests/skip.xml out/skip.xml\n");
  p.write("tests/skip.xml", REPORT("<skipped/>"));
  p.write(`${DIR}/tasks.md`, `# Tasks\n\n## 1. Code\n\n${task("1.1", "Read it.")}${task("1.2", "Edit `src/c.ts`.", "sh tests/skip.sh")}\n## 2. Free\n\nAfter: none\n\n${task("2.1", "Edit `src/c.ts`.", "cd src && true")}`);
  await json(p, 1, "check");
  await json(p, 1, "gate");
  await json(p, 1, "check", "--strict");
  for (const x of ["plan", "archive", "task"]) await json(p, 0, "commit", x, "001");
  await json(p, 0, "task", "done", "001/1.1", "--manual", "read");
  await json(p, 1, "task", "verify", "001/1.2");
  await json(p, 0, "results");
  await json(p, 0, "results", "001");
  p.write("openspec/changes/archive/2026-01-01-000-old/specs/login/spec.md", `## ADDED Requirements\n\n${req("008", "Old")}`);
  await json(p, 0, "results", "000");
  p.write("out/a.xml", "<testsuites>");
  await json(p, 1, "results", `${RQ}001`);
  await json(p, 0, "lanes");
  p.write("src/c.ts", "export {};\n");
  await json(p, 0, "impact", "src/c.ts");
  await json(p, 0, "id", "new", "REQ", "UA");
  await json(p, 0, "id", "retire", `${RQ}020`, "never used");
  // the questions of a handoff file that release 0.8.0 or older wrote
  const old = new Project(null);
  projects.push(old);
  old.write("openspec/specs/login/spec.md", spec(req("001", "Password")));
  old.write(".ctx/handoff.md", ["# Handoff", "change: none", "current: none", "base: none", "as_of: none", "done:", "reopened:", "open_questions:", "- Old? (task none, 2026-10-20)", "resolved:", "next: x", "evidence: x", ""].join("\n"));
  await json(old, 0, "handoff", "write");
  await json(p, 0, "handoff", "ask", "--task", "001/1.2", "one?");
  await json(p, 0, "handoff", "ask", "--task", "001/2.1", "two?");
  await json(p, 0, "handoff", "resolve", "1", "yes");
  await json(p, 0, "handoff", "write");
}

/** The rerun of a closed task, and each way in which it has nothing to compare. */
async function rerun(): Promise<void> {
  const p = project("");
  const line = (box: string, id: string, verify: string): string => `- [${box}] ${id} Edit it. [${RQ}001] Verify: \`${verify}\`\n`;
  const plan = (box: string): string => `# Tasks\n\n## 1. Code\n\n${line(box, "1.1", "exit 0")}${line(box, "1.2", "exit 3")}${line(box, "1.3", "exit 0")}${line(box, "1.4", "cwd=gone exit 0")}${line(box, "1.5", "exit 0")}`;
  p.write(`${DIR}/tasks.md`, plan(" "));
  git(p, "add", "-A");
  git(p, "commit", "-q", "-m", "plan");
  git(p, "checkout", "-q", "-b", "work");
  p.write(`${DIR}/tasks.md`, plan("x"));
  for (const [id, command] of [["1.1", "exit 0"], ["1.2", "exit 3"], ["1.4", "exit 0"]]) {
    p.write(`.ctx/evidence/001/${id}.json`, JSON.stringify({ kind: "command", task: `001/${id}`, verify: { command, exit: 0 }, ...(id === "1.4" ? { cwd: "gone" } : {}) }) + "\n");
  }
  p.write(".ctx/evidence/001/1.3.json", JSON.stringify({ kind: "manual", task: "001/1.3", verify: { command: null, exit: null } }) + "\n");
  // evidence with no exit code
  p.write(".ctx/evidence/001/1.5.json", JSON.stringify({ kind: "command", task: "001/1.5", verify: { command: "exit 0" } }) + "\n");
  git(p, "add", "-A");
  git(p, "commit", "-q", "-m", "close");
  await json(p, 1, "gate", "--rerun", "--base", "main");
  await json(p, 0, "gate", "--rerun", "--base", "HEAD");
  await json(p, 1, "gate", "--rerun", "--base", "nope");
  process.env.SPECCTX_RERUN = "1";
  try {
    await json(p, 0, "gate", "--rerun");
  } finally {
    delete process.env.SPECCTX_RERUN;
  }
}

/** Null values: a run that hits the time limit, a task with no Verify, and a project with no ID. */
async function nulls(): Promise<void> {
  const toml = (budget: number): string => `[verify]\ntimeout_s = 1\njunit = ["out/*.xml"]\n[loop]\ncommit = "task"\n[bundle]\nbudget = ${budget}\n`;
  const p = project(toml(300));
  p.write(`${DIR}/proposal.md`, "## Why\n\nA reset.\n");
  p.write(`${DIR}/specs/login/spec.md`, `## ADDED Requirements\n\n${req("002", "Reset")}`);
  p.write(`${DIR}/tasks.md`, `# Tasks\n\n## 1. Code\n\n${task("1.1", "Read `src/a.ts`.")}- [ ] 1.2 Wait for \`src/a.ts\`. Verify: \`cwd=src sleep 5\`\n${task("1.3", "Edit `src/a.ts`.", "echo x >> src/a.ts")}`);
  await json(p, 0, "task", "next");
  await json(p, 0, "impact", "src/a.ts");
  for (const n of [300, 350, 400, 450, 500, 550]) {
    p.write("spec-ctx.toml", toml(n));
    await json(p, 0, "task", "start", "001/1.1");
  }
  await json(p, 0, "task", "start", "001/1.2");
  await json(p, 1, "task", "verify", "001/1.2");
  await json(p, 1, "task", "done", "001/1.2");
  // the log cannot be written, and there is no git to commit to
  rmSync(p.path(".ctx/local/verify.log"));
  mkdirSync(p.path(".ctx/local/verify.log"));
  await json(p, 1, "task", "done", "001/1.2");
  rmSync(p.path(".git"), { recursive: true });
  await json(p, 0, "task", "done", "001/1.3");
  // a Verify that changes a recorded file
  p.write("src/a.ts", `${TAG}UA-001\nexport const a = 2;\n`);
  await json(p, 1, "task", "reverify", "001");
  p.write("out/a.xml", REPORT(""));
  p.touchForward("src/a.ts");
  await json(p, 0, "results");
  p.write("openspec/specs/mail/spec.md", "# mail\n\n## Requirements\n\n### Requirement: Send a mail\nThe system SHALL send it.\n\n#### Scenario: Case\n- **WHEN** a\n- **THEN** b\n");
  await json(p, 0, "query", "mail");
  await json(p, 0, "related", "cap/mail");
}

// A rerun of this suite sets SPECCTX_RERUN for its children, and then gate --rerun would skip its work.
const guard = process.env.SPECCTX_RERUN;
beforeAll(async () => {
  delete process.env.SPECCTX_RERUN;
  await loop();
  await aside();
  await rerun();
  await nulls();
}, 120_000);
afterAll(() => {
  if (guard !== undefined) process.env.SPECCTX_RERUN = guard;
  projects.forEach((p) => p.cleanup());
});

describe("compatibility record of the JSON output", () => {
  const recorded = new Map<string, Record<string, string>>();
  for (const [c, r] of Object.entries(RECORD.commands)) {
    if (r.json) recorded.set(c, r.json);
    if (r.json_rerun) recorded.set(`${c} --rerun`, r.json_rerun);
  }

  test("SCN-GOV-037-1 the runs cover each recorded command and no other", () => {
    expect([...seen.keys()].sort()).toEqual([...recorded.keys()].sort());
  });

  for (const [c, want] of recorded) {
    test(`SCN-GOV-037-1 the fields of ${c}`, () => {
      expect(fields(seen.get(c)!)).toEqual(want);
    });
  }

  test("SCN-GOV-037-1 the runs fill each list, so no item is without a type", () => {
    const empty = [...seen].flatMap(([c, s]) => [...s.types].filter(([path, t]) => t.has("array") && !s.types.has(`${path}[]`)).map(([path]) => `${c} ${path}`));
    expect(empty).toEqual([]);
  });
});
