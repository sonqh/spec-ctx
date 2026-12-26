// Covers: REQ-HND-002, REQ-HND-006, SCN-HND-002-2, SCN-HND-002-6, SCN-HND-006-1, SCN-HND-006-2, SCN-HND-006-3
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { INDEX_FILES, planFiles, Project } from "../helpers.ts";

let p: Project;
afterEach(() => {
  p?.cleanup();
  delete process.env.SPECCTX_NOW;
});

const DIR = ".ctx/questions";
const OLD = ".ctx/questions.json";
const AT = "2026-12-23T12:00:00.000Z";

function setup(): Project {
  const pr = new Project();
  pr.write("openspec/changes/002-t/tasks.md", "# Tasks\n\n## 3. Work\n\n- [ ] 3.1 One. [REQ-AAA-001] Verify: `true`\n");
  return pr;
}

const files = (): string[] => (existsSync(p.path(DIR)) ? readdirSync(p.path(DIR)).sort() : []);
const read = (name: string): Record<string, unknown> => JSON.parse(p.read(`${DIR}/${name}`));
const key = (at: string, task: string, text: string): string => createHash("sha256").update(`${at}\n${task}\n${text}`).digest("hex").slice(0, 6);
const entry = (n: number, text: string, status: string): Record<string, unknown> => ({ n, asked_at: "2026-10-28", task: "none", text, status });
const oldHandoff = (open: string[], resolved: string[]): string =>
  ["# Handoff", "change: 002-t", "current: none", "base: none", "as_of: none", "done:", "reopened:", "open_questions:", ...open.map((x) => `- ${x}`), "resolved:", ...resolved.map((x) => `- ${x}`), "next: x", "evidence: x", ""].join("\n");

describe("one file for each question", () => {
  test("SCN-HND-002-2 ask writes one file named by n and the key, and no questions.json", async () => {
    p = setup();
    process.env.SPECCTX_NOW = AT;
    await p.run("task", "start", "002/3.1");
    const r = await p.run("handoff", "ask", "first?");
    expect(r.out).toBe("open question 1 added\n");
    expect(files()).toEqual([`1-${key(AT, "002/3.1", "first?")}.json`]);
    expect(read(files()[0]!)).toEqual({ n: 1, asked_at: AT, task: "002/3.1", text: "first?", status: "open" });
    expect(existsSync(p.path(OLD))).toBe(false);
  });

  test("SCN-HND-002-3 resolve writes the file of that question only", async () => {
    p = setup();
    process.env.SPECCTX_NOW = AT;
    await p.run("handoff", "ask", "one?");
    await p.run("handoff", "ask", "two?");
    const [a, b] = files();
    const keep = p.read(`${DIR}/${b}`);
    expect((await p.run("handoff", "resolve", "1", "yes")).code).toBe(0);
    expect(read(a!)).toMatchObject({ status: "resolved", answer: "yes", resolved_at: AT });
    expect(p.read(`${DIR}/${b}`)).toBe(keep);
    expect(files()).toEqual([a, b]);
    const again = await p.run("handoff", "resolve", "1", "again");
    expect(again.code).toBe(2);
    expect(again.err).toContain("no open question 1");
  });

  test("a new n counts both forms, and the list is sorted by n", async () => {
    p = setup();
    p.write(OLD, JSON.stringify([entry(9, "nine?", "open")]) + "\n");
    await p.run("handoff", "ask", "ten?");
    expect(files()[0]).toMatch(/^10-[0-9a-f]{6}\.json$/);
    await p.run("handoff", "ask", "eleven?");
    const h = p.read(".ctx/handoff.md");
    expect(h.indexOf("- Q9 nine?")).toBeLessThan(h.indexOf("- Q10 ten?"));
    expect(h.indexOf("- Q10 ten?")).toBeLessThan(h.indexOf("- Q11 eleven?"));
  });
});

describe("the old question file", () => {
  test("SCN-HND-006-1 and SCN-HND-006-2 old and new read together, and each resolves in place", async () => {
    p = setup();
    // the order and an unknown field of the old file stay
    const raw = JSON.stringify([{ ...entry(2, "two?", "open"), note: "keep" }, entry(1, "one?", "resolved")]) + "\n";
    p.write(OLD, raw);
    expect((await p.run("handoff", "ask", "x?")).out).toBe("open question 3 added\n");
    expect(p.read(OLD)).toBe(raw);
    expect(files()).toHaveLength(1);
    await p.run("handoff", "write");
    expect(p.read(".ctx/handoff.md")).toMatch(/open_questions:\n- Q2 two\? .*\n- Q3 x\? /);
    const keep = p.read(`${DIR}/${files()[0]}`);
    expect((await p.run("handoff", "resolve", "2", "yes")).code).toBe(0);
    const qs = JSON.parse(p.read(OLD));
    expect(qs.map((q: { n: number }) => q.n)).toEqual([2, 1]);
    expect(qs[0]).toMatchObject({ status: "resolved", answer: "yes", note: "keep" });
    expect(qs[0]).not.toHaveProperty("key");
    expect(p.read(`${DIR}/${files()[0]}`)).toBe(keep);
  });

  test("SCN-HND-006-3 a damaged file of either form exits 2, names the file, and writes nothing", async () => {
    const bad: [string, string][] = [
      [`${DIR}/1-aaaaaa.json`, "<<<<<<< HEAD\n"],
      [`${DIR}/1-aaaaaa.json`, "[]\n"],
      [`${DIR}/1-aaaaaa.json`, JSON.stringify({ ...entry(1, "q?", "opne") })],
      [OLD, "{\n"],
      [OLD, "[null]\n"],
    ];
    for (const [rel, text] of bad) {
      p = setup();
      p.write(rel, text);
      const before = p.snapshot();
      for (const args of [["ask", "x?"], ["resolve", "1", "yes"], ["write"]]) {
        const r = await p.run("handoff", ...args);
        expect(r.code, `${rel} ${args[0]}`).toBe(2);
        expect(r.err).toContain(rel);
      }
      const after = p.snapshot();
      for (const f of INDEX_FILES) after.delete(f);
      for (const f of INDEX_FILES) before.delete(f);
      expect(after).toEqual(before);
      p.cleanup();
    }
  });

  test("next and status fail on a damaged file, so no open question or rejection is skipped", async () => {
    p = setup();
    planFiles(p, "002-t");
    p.write(`${DIR}/1-aaaaaa.json`, "<<<<<<< HEAD\n");
    for (const cmd of ["next", "status"]) {
      const r = await p.run(cmd);
      expect(r.code, cmd).toBe(2);
      expect(r.err).toContain(`${DIR}/1-aaaaaa.json`);
    }
  });

  test("task done with a damaged file stops before Verify and changes nothing", async () => {
    p = setup();
    p.write(`${DIR}/1-aaaaaa.json`, "{\n");
    for (const verify of ["true", "false"]) {
      p.write("openspec/changes/002-t/tasks.md", `# Tasks\n\n- [ ] 3.1 One. [REQ-AAA-001] Verify: \`${verify}\`\n`);
      const r = await p.run("task", "done", "002/3.1");
      expect(r.code, verify).toBe(2);
      expect(r.err).toContain(`${DIR}/1-aaaaaa.json`);
      expect(p.read("openspec/changes/002-t/tasks.md")).toContain("- [ ] 3.1");
      expect(existsSync(p.path(".ctx/evidence/002"))).toBe(false);
    }
  });
});

describe("migration of an old handoff", () => {
  test("SCN-HND-002-6 a handoff of another branch migrates nothing", async () => {
    p = setup();
    p.write(".ctx/handoff.md", oldHandoff(["Q1 theirs? (task none, 2026-12-20)"], ["Q2 also? (task none, 2026-12-20) answer: y", "and 3 more under .ctx/", "and 2 more in .ctx/questions.json"]));
    const r = await p.run("handoff", "write");
    expect(r.out).toBe("wrote .ctx/handoff.md\n");
    expect(existsSync(p.path(OLD))).toBe(false);
    expect(files()).toEqual([]);
    expect(p.read(".ctx/handoff.md")).toContain("open_questions:\nresolved:\n");
  });

  test("question files stop the migration, and an empty folder does not", async () => {
    p = setup();
    mkdirSync(p.path(DIR), { recursive: true });
    p.write(".ctx/handoff.md", oldHandoff(["Old? (task none, 2026-10-20)"], []));
    expect((await p.run("handoff", "write")).out).toBe("migrated 1 question(s) to .ctx/questions.json\nwrote .ctx/handoff.md\n");
    p.cleanup();
    p = setup();
    await p.run("handoff", "ask", "new?");
    p.write(".ctx/handoff.md", oldHandoff(["Old? (task none, 2026-10-20)"], []));
    expect((await p.run("handoff", "write")).out).toBe("wrote .ctx/handoff.md\n");
    expect(existsSync(p.path(OLD))).toBe(false);
  });
});

describe("commit plan", () => {
  test("commit plan holds the question files", async () => {
    p = setup();
    const { spawnSync } = await import("node:child_process");
    const git = (...a: string[]): string => {
      const env = { ...process.env };
      for (const k of Object.keys(env)) if (k.startsWith("GIT_")) delete env[k];
      const r = spawnSync("git", a, { cwd: p.root, env, encoding: "utf8" });
      if (r.status !== 0) throw new Error(r.stderr);
      return r.stdout;
    };
    p.write("spec-ctx.toml", '[loop]\ncommit = "task"\n');
    p.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n");
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "T");
    git("config", "core.hooksPath", "/dev/null");
    await p.run("handoff", "ask", "--change", "002", "--plan", "plan?");
    const r = await p.run("commit", "plan", "002");
    expect(r.code, r.err).toBe(0);
    expect(git("show", "--name-only", "--format=", "HEAD")).toContain(`${DIR}/${files()[0]}`);
  });
});
