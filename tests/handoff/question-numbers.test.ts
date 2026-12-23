// Covers: REQ-HND-005, REQ-LOOP-015, REQ-LOOP-009, SCN-HND-005-1, SCN-HND-005-2, SCN-HND-005-3, SCN-HND-005-4, SCN-LOOP-015-6
import { rmSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { planFiles, Project } from "../helpers.ts";
import { asked } from "./asked.ts";

let p: Project;
afterEach(() => p?.cleanup());

const DIR = ".ctx/questions";
const OLD = ".ctx/questions.json";
const AT = "2026-12-23T12:00:00.000Z";

function setup(): Project {
  const pr = new Project();
  rmSync(pr.path("openspec/changes/001-x"), { recursive: true, force: true });
  for (const c of ["002-a", "003-b"]) {
    planFiles(pr, c);
    pr.write(`openspec/changes/${c}/tasks.md`, "# Tasks\n\n## 1. Work\n\n- [ ] 1.1 One. [REQ-AAA-001] Verify: `test -e src/a.ts && test ! -e flag.txt`\n");
  }
  return pr;
}

const q = (n: number, task: string, text: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({ n, asked_at: AT, task, text, status: "open", ...extra });
/** One question file, as a merge leaves it. */
const put = (key: string, data: Record<string, unknown>): void => p.write(`${DIR}/${data.n as number}-${key}.json`, JSON.stringify(data) + "\n");
const next = async (change: string): Promise<any> => JSON.parse((await p.run("next", "--json", "--change", change)).out);
const status = (): Record<string, string> => Object.fromEntries(asked(p).map((x) => [x.text, x.status]));

describe("two questions with one number", () => {
  test("SCN-HND-005-1 resolve by the number exits 2, lists both, and changes nothing", async () => {
    p = setup();
    put("aaaaaa", q(7, "002-a", "plan a?", { stage: "plan" }));
    put("bbbbbb", q(7, "003-b", "plan b?", { stage: "plan" }));
    const before = [p.read(`${DIR}/7-aaaaaa.json`), p.read(`${DIR}/7-bbbbbb.json`)];
    const r = await p.run("handoff", "resolve", "7", "--approve", "yes");
    expect(r.code).toBe(2);
    expect(r.err).toContain("7-aaaaaa (task 002-a)");
    expect(r.err).toContain("7-bbbbbb (task 003-b)");
    expect([p.read(`${DIR}/7-aaaaaa.json`), p.read(`${DIR}/7-bbbbbb.json`)]).toEqual(before);
  });

  test("SCN-HND-005-2 the command that next prints names one of the two, in both forms", async () => {
    p = setup();
    // one entry in the old file and one file
    p.write(OLD, JSON.stringify([q(7, "002-a", "plan a?", { stage: "plan" })]) + "\n");
    put("bbbbbb", q(7, "003-b", "plan b?", { stage: "plan" }));
    const d = await next("002-a");
    const m = /^specctx handoff resolve (7-[0-9a-f]{6}) <--approve\|--reject> "<answer>"$/.exec(d.command);
    expect(m, d.command).not.toBeNull();
    expect((await next("003-b")).command).toContain("resolve 7-bbbbbb ");
    const r = await p.run("handoff", "resolve", m![1]!, "--approve", "yes");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toBe(`resolved question ${m![1]}\n`);
    expect(status()).toEqual({ "plan a?": "resolved", "plan b?": "open" });
    // one open question is left, so next prints the number alone
    expect((await next("003-b")).command).toContain("resolve 7 <");
  });

  test("SCN-HND-005-3 the number is enough when one of the two is resolved", async () => {
    p = setup();
    put("aaaaaa", q(7, "002-a", "plan a?", { stage: "plan", status: "resolved", verdict: "approved", answer: "y", resolved_at: AT }));
    put("bbbbbb", q(7, "003-b", "plan b?", { stage: "plan" }));
    const before = p.read(`${DIR}/7-aaaaaa.json`);
    expect((await p.run("handoff", "resolve", "7", "--approve", "yes")).code).toBe(0);
    expect(status()).toEqual({ "plan a?": "resolved", "plan b?": "resolved" });
    expect(p.read(`${DIR}/7-aaaaaa.json`)).toBe(before);
  });

  test("an unknown key and a bad number exit 2", async () => {
    p = setup();
    put("aaaaaa", q(7, "002-a", "a?"));
    for (const [ref, text] of [["7-cccccc", "no open question 7-cccccc"], ["x", "needs a question number"], ["7-", "needs a question number"]]) {
      const r = await p.run("handoff", "resolve", ref!, "yes");
      expect(r.code, ref).toBe(2);
      expect(r.err).toContain(text);
    }
    expect((await p.run("handoff", "resolve", "7-aaaaaa", "yes")).code).toBe(0);
  });

  test("SCN-HND-005-4 task done resolves only the cap question, in both forms", async () => {
    for (const old of [false, true]) {
      p = setup();
      p.write("src/a.ts", "a\n");
      // the other question sorts first, so a resolve by number would take it
      const other = q(4, "003-b", "other?", { asked_at: "2026-01-01T00:00:00.000Z" });
      const cap = q(4, "002/1.1", "cap?", { stage: "cap" });
      if (old) p.write(OLD, JSON.stringify([other, cap]) + "\n");
      else {
        put("aaaaaa", other);
        put("bbbbbb", cap);
      }
      const r = await p.run("task", "done", "002/1.1");
      expect(r.code, r.err).toBe(0);
      expect(status()).toEqual({ "other?": "open", "cap?": "resolved" });
      p.cleanup();
    }
  });
});

describe("printed commands name a double number", () => {
  test("the blocked line of task done", async () => {
    p = setup();
    p.write("flag.txt", "x\n");
    put("aaaaaa", q(3, "003-b", "other?"));
    put("bbbbbb", q(3, "002/1.1", "cap?", { stage: "cap" }));
    const r = await p.run("task", "done", "002/1.1");
    expect(r.code).toBe(1);
    expect(r.out.trimEnd().split("\n").at(-1)).toBe('blocked: question 3-bbbbbb written. Run specctx handoff resolve 3-bbbbbb "<answer>" to continue.');
  });

  test("the blocked line of a failed reverify", async () => {
    p = setup();
    p.write("src/a.ts", "a\n");
    expect((await p.run("task", "done", "002/1.1")).code).toBe(0);
    p.write("src/a.ts", "a2\n");
    p.write("flag.txt", "x\n");
    put("aaaaaa", q(3, "003-b", "other?"));
    put("bbbbbb", q(3, "002-a", "again?", { stage: "reverify" }));
    const r = await p.run("task", "reverify", "002-a");
    expect(r.code, r.out + r.err).toBe(1);
    expect(r.out).toContain("blocked: question 3-bbbbbb written. Run specctx handoff resolve 3-bbbbbb ");
  });

  test("the blocked line of an open drift question, and --json keeps the number", async () => {
    p = setup();
    p.write("src/a.ts", "a\n");
    expect((await p.run("task", "done", "002/1.1")).code).toBe(0);
    const tasks = "openspec/changes/002-a/tasks.md";
    p.write(tasks, p.read(tasks).replace(/Verify: `[^`]*`/, "Verify: `test -e src/a.ts`"));
    put("aaaaaa", q(3, "003-b", "other?"));
    put("bbbbbb", q(3, "002/1.1", "drift?", { stage: "drift" }));
    const r = await p.run("task", "reverify", "002-a");
    expect(r.out).toContain("blocked: question 3-bbbbbb written. Run specctx handoff resolve 3-bbbbbb ");
    const j = JSON.parse((await p.run("task", "reverify", "002-a", "--json")).out);
    expect(j).toMatchObject({ question: 3, questions: [3] });
  });
});

describe("the newest question decides", () => {
  const plan = (answer: string, verdict: string, extra: Record<string, unknown> = {}): Record<string, unknown> =>
    q(2, "002-a", "plan?", { stage: "plan", status: "resolved", answer, resolved_at: AT, verdict, ...extra });
  /** Run the case with the two files in both orders, and with the two entries of the old file in both orders. */
  async function orders(a: Record<string, unknown>, b: Record<string, unknown>, check: (d: any) => void): Promise<void> {
    for (const [ka, kb] of [["000000", "ffffff"], ["ffffff", "000000"]]) {
      p = setup();
      put(ka!, a);
      put(kb!, b);
      check(await next("002-a"));
      p.cleanup();
    }
    for (const list of [[a, b], [b, a]]) {
      p = setup();
      p.write(OLD, JSON.stringify(list) + "\n");
      check(await next("002-a"));
      p.cleanup();
    }
  }
  const held = (answer: string) => (d: any): void => {
    expect(d).toMatchObject({ action: "ask", state: "plan_stop" });
    expect(d.reason).toMatch(new RegExp(`^plan rejected in question \\d+: ${answer}$`));
  };
  const passed = (d: any): void => expect(d.state).toBe("task_open");

  test("SCN-LOOP-015-6 the later asked_at wins over the file order", async () => {
    await orders(plan("yes", "approved", { asked_at: "2026-12-01T00:00:00.000Z" }), plan("no, split", "rejected"), held("no, split"));
    await orders(plan("yes", "approved"), plan("old no", "rejected", { asked_at: "2026-12-01T00:00:00.000Z" }), passed);
  });

  test("the later asked_at wins over a higher n", async () => {
    await orders(plan("yes", "approved", { n: 9, asked_at: "2026-12-01T00:00:00.000Z" }), plan("no, split", "rejected"), held("no, split"));
    // a date that a migration could not read is the oldest
    await orders(plan("no", "rejected", { n: 9, asked_at: "none" }), plan("yes", "approved"), passed);
  });

  test("a tie goes to the higher n, then to the rejection", async () => {
    await orders(plan("yes", "approved", { n: 3 }), plan("no", "rejected"), passed);
    await orders(plan("no", "rejected", { n: 3 }), plan("yes", "approved"), held("no"));
    await orders(plan("yes", "approved"), plan("no", "rejected"), held("no"));
  });
});
