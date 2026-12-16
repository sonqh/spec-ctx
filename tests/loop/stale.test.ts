// Covers: REQ-LOOP-008, REQ-LOOP-026, REQ-LOOP-027, REQ-LOOP-028, REQ-CHK-003
import { existsSync, readdirSync, rmSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

// Stale evidence, integrity, and drift in next (089/D8, 089/D13). The base fixture tags src/a.ts with REQ-AAA-001.
// Each Verify names tests/a.cases.ts, which covers the cited REQs, so no verify-misses-req stop comes first.

let p: Project;
const TASKS = "openspec/changes/001-x/tasks.md";
const V = "Verify: `test -f tests/a.cases.ts`";
const LINES = [
  "# Tasks", "", "## 1. Alpha", "",
  `- [ ] 1.1 A \`src/a.ts\`. [REQ-AAA-001] ${V}`,
  `- [ ] 1.2 B \`src/a.ts\`. [REQ-AAA-001] ${V}`, "",
  "## 2. Beta", "",
  `- [ ] 2.1 C. [REQ-AAA-002] ${V}`, "",
];
beforeEach(() => {
  p = new Project();
  rmSync(p.path(".ctx/evidence/001/1.1.json"));
  p.write(TASKS, LINES.join("\n"));
});
afterEach(() => {
  delete process.env.SPECCTX_NOW;
  p?.cleanup();
});

const sleep = (ms = 5): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function next(): Promise<Record<string, unknown>> {
  const r = await p.run("next", "--json");
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out) as Record<string, unknown>;
}

async function close(...ids: string[]): Promise<void> {
  for (const t of ids) {
    const d = await p.run("task", "done", t);
    expect(d.code, d.out + d.err).toBe(0);
  }
}

const closeAll = (): Promise<void> => close("001/1.1", "001/1.2", "001/2.1");
const edit = (): void => p.append("src/a.ts", "export const later = 2;\n");
const passGate = (at: string): void => p.write(".ctx/gate-log.jsonl", JSON.stringify({ at, duration_s: 1, failed_step: null, ok: true, steps: [], strict: true }) + "\n");
const questions = (): Record<string, unknown>[] => (existsSync(p.path(".ctx/questions.json")) ? (JSON.parse(p.read(".ctx/questions.json")) as Record<string, unknown>[]) : []);
const failFiles = (): string[] => readdirSync(p.path(".ctx/evidence/001")).filter((n) => n.startsWith("reverify.fail-"));
const setVerify = (id: string, cmd: string): void => p.write(TASKS, p.read(TASKS).replace(new RegExp(`(- \\[x\\] ${id.replace(".", "\\.")} .*?Verify: )\`[^\`]*\``), `$1\`${cmd}\``));

describe("stale evidence in next", () => {
  test("SCN-LOOP-008-1 every stale task in one reverify, the earliest first", async () => {
    await closeAll();
    edit();
    expect(await next()).toEqual({
      action: "repair", attempt: 0, change: "001-x", command: "specctx task reverify 001-x", human: false, max_attempts: 3,
      reason: "stale-evidence 001/1.1 src/a.ts, stale-evidence 001/1.2 src/a.ts", state: "evidence_stale", task: "001/1.1", tasks: ["001/1.1", "001/1.2"],
    });
  });

  test("SCN-LOOP-008-2 the open task comes first, and a passing reverify clears the repair", async () => {
    await close("001/1.1", "001/1.2");
    edit();
    expect((await p.run("task", "start", "001/2.1")).code).toBe(0);
    expect(await next()).toMatchObject({ action: "work", task: "001/2.1", reason: null });
    rmSync(p.path(".ctx/current.json"));
    expect(await next()).toMatchObject({ action: "start", task: "001/2.1" });
    await close("001/2.1");
    expect(await next()).toMatchObject({ action: "repair", state: "evidence_stale" });
    expect((await p.run("task", "reverify", "001-x")).code).toBe(0);
    expect(await next()).toMatchObject({ action: "gate", state: "gate_due" });
    expect((await p.run("check", "--strict")).out).not.toContain("stale-evidence 001");
  });

  test("SCN-LOOP-008-3 one stale task gives a one item list", async () => {
    await closeAll();
    edit();
    // 1.1 already holds the new digest, as after a stopped reverify
    const ev = JSON.parse(p.read(".ctx/evidence/001/1.1.json"));
    const fresh = JSON.parse(p.read(".ctx/evidence/001/1.2.json"));
    expect((await p.run("task", "reverify", "001-x")).code).toBe(0);
    ev.files = JSON.parse(p.read(".ctx/evidence/001/1.1.json")).files;
    p.write(".ctx/evidence/001/1.1.json", JSON.stringify(ev));
    p.write(".ctx/evidence/001/1.2.json", JSON.stringify(fresh));
    expect(await next()).toMatchObject({
      action: "repair", task: "001/1.2", tasks: ["001/1.2"], reason: "stale-evidence 001/1.2 src/a.ts", command: "specctx task reverify 001-x",
    });
  });

  test("a stale done task does not hold an open task", async () => {
    await close("001/1.1");
    edit();
    expect(await next()).toMatchObject({ action: "start", task: "001/1.2" });
  });

  test("manual evidence is not stale in next", async () => {
    p.write(TASKS, p.read(TASKS).replace(`2.1 C. [REQ-AAA-002] ${V}`, "2.1 C `src/a.ts`. [REQ-AAA-002] Verify: read it"));
    await close("001/1.1", "001/1.2");
    expect((await p.run("task", "done", "001/2.1", "--manual", "read")).code).toBe(0);
    expect((await p.run("task", "reverify", "001-x")).code).toBe(0);
    edit();
    expect((await p.run("task", "reverify", "001-x")).code).toBe(0);
    expect(await next()).toMatchObject({ action: "gate" });
  });

  test("attempt counts the reverify fail files", async () => {
    await closeAll();
    edit();
    p.write(TASKS, p.read(TASKS).replace(/`test -f tests\/a.cases.ts`/g, "`test -f tests/a.cases.ts && test ! -f stop`"));
    // the new Verify is a drift. Record it in the evidence, so the case tests only the attempts.
    for (const t of ["1.1", "1.2", "2.1"]) {
      const ev = JSON.parse(p.read(`.ctx/evidence/001/${t}.json`));
      ev.verify.command = "test -f tests/a.cases.ts && test ! -f stop";
      p.write(`.ctx/evidence/001/${t}.json`, JSON.stringify(ev));
    }
    p.write("stop", "");
    expect((await p.run("task", "reverify", "001-x")).code).toBe(1);
    expect(await next()).toMatchObject({ action: "repair", state: "evidence_stale", attempt: 1 });
  });
});

describe("newest verification time", () => {
  test("SCN-LOOP-026-1 an edit after the archive approval needs the gate and the question again", async () => {
    await closeAll();
    await sleep();
    passGate(new Date().toISOString());
    expect(await next()).toMatchObject({ action: "archive", human: true });
    expect((await p.run("handoff", "ask", "--change", "001-x", "archive 001-x?")).code).toBe(0);
    const n = String(questions().at(-1)!.n);
    expect((await p.run("handoff", "resolve", n, "--approve", "yes")).code).toBe(0);
    expect(await next()).toMatchObject({ action: "archive", human: false });
    await sleep();
    edit();
    expect((await p.run("task", "reverify", "001-x")).code).toBe(0);
    expect(await next()).toMatchObject({ action: "gate", state: "gate_due" });
    await sleep();
    passGate(new Date().toISOString());
    expect(await next()).toMatchObject({ action: "archive", human: true });
  });

  test("SCN-LOOP-026-2 an equal time counts as before", async () => {
    await closeAll();
    edit();
    process.env.SPECCTX_NOW = "2999-01-01T00:00:00.000Z";
    expect((await p.run("task", "reverify", "001-x")).code).toBe(0);
    delete process.env.SPECCTX_NOW;
    passGate("2999-01-01T00:00:00.000Z");
    expect(await next()).toMatchObject({ action: "gate", state: "gate_due" });
    passGate("2999-01-01T00:00:00.001Z");
    expect((await next()).state).not.toBe("gate_due");
  });

  test("SCN-LOOP-026-3 old evidence compares with at", async () => {
    process.env.SPECCTX_NOW = "2998-01-01T00:00:00.000Z";
    await closeAll();
    delete process.env.SPECCTX_NOW;
    expect(p.read(".ctx/evidence/001/1.1.json")).not.toContain("verified_at");
    passGate("2998-01-01T00:00:00.000Z");
    expect(await next()).toMatchObject({ state: "gate_due" });
    passGate("2998-01-01T00:00:00.001Z");
    expect((await next()).state).not.toBe("gate_due");
  });
});

describe("integrity in next", () => {
  test("SCN-LOOP-027-1 damaged evidence with a Verify command gets reopen and done", async () => {
    await closeAll();
    p.write(".ctx/evidence/001/1.2.json", "not json\n");
    expect(await next()).toMatchObject({
      action: "repair", task: "001/1.2", state: "evidence_invalid",
      command: 'specctx task reopen 001/1.2 "evidence-invalid" && specctx task done 001/1.2',
    });
  });

  test("SCN-LOOP-027-2 a new Verify with fresh files does not loop on the gate", async () => {
    await closeAll();
    setVerify("1.1", "test -f tests/a.cases.ts && true");
    const n = await next();
    expect(n.action).not.toBe("gate");
    expect(n).toMatchObject({ action: "repair", state: "verify_drift", task: "001/1.1", command: "specctx task reverify 001-x" });
  });

  test("SCN-LOOP-027-3 an integrity stop writes no fail file", async () => {
    await closeAll();
    edit();
    p.write(".ctx/evidence/001/1.2.json", "{}\n");
    const r = await p.run("task", "reverify", "001-x");
    expect(r.code).toBe(1);
    expect(r.out).toContain("evidence-invalid 001/1.2");
    expect(failFiles()).toEqual([]);
  });

  test("a stale task with a finding is not in the stale list", async () => {
    await closeAll();
    edit();
    p.write(".ctx/evidence/001/1.1.json", "{}\n");
    expect(await next()).toMatchObject({ state: "evidence_invalid", task: "001/1.1" });
  });
});

describe("drift needs a human", () => {
  test("SCN-LOOP-028-1 a weaker Verify stops with a question", async () => {
    await closeAll();
    const before = p.read(".ctx/evidence/001/1.1.json");
    setVerify("1.1", "true");
    const r = await p.run("task", "reverify", "001-x");
    expect(r.code).toBe(1);
    expect(r.out.trimEnd().split("\n").at(-1)).toMatch(/^blocked: question \d+ written\./);
    const q = questions().filter((x) => x.status === "open");
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ stage: "drift", task: "001/1.1" });
    expect(String(q[0]!.text)).toContain("tasks.md has true");
    expect(String(q[0]!.text)).toContain("evidence has test -f tests/a.cases.ts");
    expect(p.read(".ctx/evidence/001/1.1.json")).toBe(before);
    expect(failFiles()).toEqual([]);
    expect(await next()).toMatchObject({ action: "ask", human: true, command: `specctx handoff resolve ${q[0]!.n} <--approve|--reject> "<answer>"` });
  });

  test("SCN-LOOP-028-2 an approved drift gets reopen and done", async () => {
    await closeAll();
    setVerify("1.1", "test -d openspec");
    await p.run("task", "reverify", "001-x");
    const n = String(questions().at(-1)!.n);
    expect((await p.run("handoff", "resolve", n, "yes")).code).toBe(2);
    expect((await p.run("handoff", "resolve", n, "--approve", "yes")).code).toBe(0);
    expect(await next()).toMatchObject({ action: "repair", state: "verify_drift", command: 'specctx task reopen 001/1.1 "verify-drift" && specctx task done 001/1.1' });
  });

  test("SCN-LOOP-028-6 a drift approval does not authorize a different command or cwd", async () => {
    await closeAll();
    setVerify("1.1", "test -d openspec");
    await p.run("task", "reverify", "001-x");
    expect(questions().at(-1)!.drift_key).toMatch(/^[0-9a-f]{64}$/);
    const n = String(questions().at(-1)!.n);
    await sleep();
    expect((await p.run("handoff", "resolve", n, "--approve", "yes")).code).toBe(0);
    for (const cmd of ["test -d tests", "cwd=src test -d openspec"]) {
      setVerify("1.1", cmd);
      expect(await next()).toMatchObject({ state: "verify_drift", command: "specctx task reverify 001-x" });
    }
    await p.run("task", "reverify", "001-x");
    expect(questions().at(-1)).toMatchObject({ stage: "drift", status: "open" });
  });

  test("SCN-LOOP-028-3 a rejected drift holds ask until the line matches", async () => {
    await closeAll();
    setVerify("1.1", "test -d openspec");
    await p.run("task", "reverify", "001-x");
    const n = String(questions().at(-1)!.n);
    expect((await p.run("handoff", "resolve", n, "--reject", "keep the test")).code).toBe(0);
    const a = await next();
    expect(a).toMatchObject({ action: "ask", human: true, state: "verify_drift" });
    expect(String(a.reason)).toContain(`drift rejected in question ${n}: keep the test`);
    setVerify("1.1", "test -f tests/a.cases.ts");
    expect(await next()).toMatchObject({ action: "gate" });
  });

  test("SCN-LOOP-028-4 damaged manual evidence asks a human and prints no task done", async () => {
    p.write(TASKS, p.read(TASKS) + "- [ ] 2.2 D. [REQ-AAA-002] Verify: read it\n");
    await closeAll();
    expect((await p.run("task", "done", "001/2.2", "--manual", "read")).code).toBe(0);
    p.write(".ctx/evidence/001/2.2.json", "not json\n");
    const n = await next();
    expect(n).toMatchObject({ action: "repair", state: "verify_drift", task: "001/2.2", command: "specctx task reverify 001-x" });
    expect((await p.run("task", "reverify", "001-x")).code).toBe(1);
    expect(questions().filter((x) => x.status === "open")).toMatchObject([{ stage: "drift", task: "001/2.2" }]);
    const q = String(questions().at(-1)!.n);
    expect((await p.run("handoff", "resolve", q, "--approve", "reopen it")).code).toBe(0);
    const r = await next();
    expect(r).toMatchObject({ action: "repair", command: 'specctx task reopen 001/2.2 "evidence-invalid"' });
    expect(String(r.command)).not.toContain("task done");
  });

  test("SCN-LOOP-028-5 one question per drift", async () => {
    await closeAll();
    setVerify("1.1", "true");
    await p.run("task", "reverify", "001-x");
    const r = await p.run("task", "reverify", "001-x");
    expect(r.code).toBe(1);
    expect(questions().filter((x) => x.stage === "drift")).toHaveLength(1);
  });
  test("two approved drifts both keep their verdict while the first is repaired", async () => {
    await closeAll();
    const weaker = "test -f tests/a.cases.ts && test -d openspec";
    setVerify("1.1", weaker);
    setVerify("1.2", weaker);
    expect((await p.run("task", "reverify", "001-x")).code).toBe(1);
    const asked = questions().filter((x) => x.stage === "drift");
    expect(asked.map((x) => x.task)).toEqual(["001/1.1", "001/1.2"]);
    for (const q of asked) expect((await p.run("handoff", "resolve", String(q.n), "--approve", "yes")).code).toBe(0);
    expect(await next()).toMatchObject({ task: "001/1.1", command: 'specctx task reopen 001/1.1 "verify-drift" && specctx task done 001/1.1' });
    await sleep();
    expect((await p.run("task", "reopen", "001/1.1", "verify-drift")).code).toBe(0);
    await close("001/1.1");
    expect(await next()).toMatchObject({ task: "001/1.2", command: 'specctx task reopen 001/1.2 "verify-drift" && specctx task done 001/1.2' });
    expect(questions().filter((x) => x.stage === "drift")).toHaveLength(2);
  });
});

describe("a recorded absence", () => {
  test("only a missing path matches null, a folder in its place is stale", async () => {
    await closeAll();
    const ev = JSON.parse(p.read(".ctx/evidence/001/1.1.json"));
    ev.files["src/gone.ts"] = null;
    p.write(".ctx/evidence/001/1.1.json", JSON.stringify(ev));
    expect((await p.run("check", "--strict")).out).not.toContain("stale-evidence 001/1.1");
    p.write("src/gone.ts/inner.ts", "x\n");
    expect((await p.run("check", "--strict")).out).toContain("warning: stale-evidence 001/1.1 src/gone.ts");
  });
});
