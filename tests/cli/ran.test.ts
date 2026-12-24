// Covers: REQ-LEARN-003, SCN-LEARN-003-1, SCN-LEARN-003-2, SCN-LEARN-003-3
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { planFiles, Project, type Run } from "../helpers.ts";

let p: Project;
let clock = 0;
const C = "001-x";
const LINE = "- [ ] 1.1 Work on `src/a.ts`. [REQ-AAA-001] Verify: `test -f tests/a.cases.ts`\n";
const tasks = (c: string, line = LINE): void => p.write(`openspec/changes/${c}/tasks.md`, `# Tasks\n\n## 1. Alpha\n\n${line}`);
const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 5, 1) + clock++ * 60_000).toISOString());

beforeEach(() => {
  clock = 0;
  p = new Project();
  rmSync(p.path(".ctx/evidence/001/1.1.json"));
  tasks(C);
  p.write("spec-ctx.toml", '[skills]\nplan = ["architect", "docs/skills/x/SKILL.md"]\nreview = ["architect"]\n');
});
afterEach(() => {
  delete process.env.SPECCTX_NOW;
  p?.cleanup();
});

const run = (...args: string[]): Promise<Run> => {
  tick();
  return p.run(...args);
};
async function ok(...args: string[]): Promise<Run> {
  const r = await run(...args);
  expect(r.code, r.out + r.err).toBe(0);
  return r;
}
const next = async (...args: string[]): Promise<Record<string, unknown>> => JSON.parse((await ok("next", "--json", ...args)).out);
/** run the command that `next` printed, with a real result */
const runPrinted = (d: Record<string, unknown>, result: string): Promise<Run> => {
  const m = /^specctx ran (\S+) "<result>" --change (\S+)$/.exec(String(d.command))!;
  return ok("ran", m[1]!, result, "--change", m[2]!);
};
const files = (key = "001"): string[] => (existsSync(p.path(`.ctx/ran/${key}`)) ? readdirSync(p.path(`.ctx/ran/${key}`)).sort() : []);
const approve = async (n: string): Promise<void> => {
  await ok("handoff", "ask", "--change", C, "--plan", "plan?");
  await ok("handoff", "resolve", n, "--approve", "yes");
};

describe("ran", () => {
  test("SCN-LEARN-003-1 it records the skill that next asks for, at each moment", async () => {
    const r = await ok("ran", "architect", "2 faults, both fixed");
    expect(r.out).toBe(`recorded architect for ${C}\n`);
    expect(files()).toHaveLength(1);
    const rel = `.ctx/ran/001/${files()[0]}`;
    expect(JSON.parse(p.read(rel))).toEqual({ at: process.env.SPECCTX_NOW, change: C, moment: "plan", name: "architect", result: "2 faults, both fixed" });
    const two = JSON.parse((await ok("ran", "docs/skills/x/SKILL.md", "not", "available", "--json")).out);
    expect(two).toEqual({ change: C, moment: "plan", name: "docs/skills/x/SKILL.md", path: expect.stringMatching(/^\.ctx\/ran\/001\/plan-[0-9a-f]{6}\.json$/) });
    expect(JSON.parse(p.read(two.path)).result).toBe("not available");
    expect((await next()).state).toBe("plan_stop");
    await approve("1");
    await ok("task", "done", "001/1.1");
    await runPrinted(await next(), "no fault");
    expect(files().filter((f) => f.startsWith("review-"))).toHaveLength(1);
    expect((await next()).state).toBe("gate_due");
  });

  test("SCN-LEARN-003-2 it writes nothing when next asks for another skill or for another action", async () => {
    const refused = async (name: string, action: string): Promise<void> => {
      const before = files();
      const r = await run("ran", name, "no fault");
      expect(r.code, r.out).toBe(1);
      expect(r.out).toBe("");
      expect(r.err).toContain(`next does not ask for the skill ${name}. It returns ${action}.`);
      expect(r.err).toContain("Run specctx next.");
      expect(files()).toEqual(before);
    };
    await refused("docs/skills/x/SKILL.md", "skill");
    await refused("archi", "skill");
    tasks(C, "- [ ] 1.1 No requirement. Verify: `test -f tests/a.cases.ts`\n");
    p.touchForward(`openspec/changes/${C}/tasks.md`);
    await refused("architect", "cite");
    tasks(C);
    p.touchForward(`openspec/changes/${C}/tasks.md`, 9000);
    await ok("ran", "architect", "x");
    await refused("architect", "skill");
    await approve("1");
    // the review has not come yet, because a task is open
    await refused("architect", "start");
    rmSync(p.path(`openspec/changes/${C}`), { recursive: true });
    await refused("architect", "plan");
  });

  test("SCN-LEARN-003-3 with two active changes the printed command records for its change", async () => {
    planFiles(p, "002-y");
    tasks("002-y");
    const d = await next("--change", "002");
    expect(d).toMatchObject({ action: "skill", change: "002-y" });
    await runPrinted(d, "no fault");
    expect(files("002")).toHaveLength(1);
    expect(files("001")).toEqual([]);
    expect((await next("--change", "002")).command).toBe('specctx ran docs/skills/x/SKILL.md "<result>" --change 002-y');
    expect((await next("--change", "001")).command).toBe(`specctx ran architect "<result>" --change ${C}`);
  });

  test("a missing name, an empty result, or an unknown change exits 2", async () => {
    for (const [args, err] of [
      [[], "ran needs the name of a skill"],
      [["architect"], "the result must not be empty"],
      [["architect", " "], "the result must not be empty"],
      [["architect", "x", "--change", "009"], "no active change 009"],
    ] as [string[], string][]) {
      const r = await run("ran", ...args);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.err).toContain(err);
    }
    expect(existsSync(p.path(".ctx/ran"))).toBe(false);
  });
});
