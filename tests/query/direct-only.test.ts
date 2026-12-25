// Covers: REQ-QRY-041, REQ-QRY-015
import { afterEach, describe, expect, test } from "vitest";
import { COVERS, Project, TAG } from "../helpers.ts";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

const req = (id: string, title: string, body: string, scn: string): string =>
  `### Requirement: ${id} ${title}\n\n${body}\n\n#### Scenario: ${scn} ${title}\n\n- **WHEN** ${title} runs\n- **THEN** ${title} ends\n`;

const A = req("REQ-DEM-001", "A", "A SHALL stay idle.", "SCN-DEM-001-1");
const B = req("REQ-DEM-002", "B", "B SHALL stop.", "SCN-DEM-002-1");

const task = (num: string, text: string): string => `- [ ] ${num} ${text} Verify: \`true\`\n`;

/** The example of GitHub issue 80, with a code line, a test line, a decision, and a named file around it. */
function demo(line = "Check B in `src/b.ts`. [REQ-DEM-002]"): Project {
  const q = new Project(null);
  q.write("openspec/changes/001-demo/tasks.md", task("1.1", line));
  q.write("openspec/changes/001-demo/specs/demo/spec.md", `## ADDED Requirements\n\n${A}\n${B}`);
  q.write("openspec/changes/001-demo/design.md", "## Decisions\n\n- D1 B stops for REQ-DEM-002. It creates no ADR.\n");
  q.write("src/b.ts", `${TAG}DEM-002 stop\n`);
  q.write("tests/b.test.ts", `// ${COVERS}REQ-DEM-002\n`);
  return q;
}

const ids = (out: string): string[] => out.split("\n").filter((l) => l.startsWith("-- ")).map((l) => l.split(" | ")[0]!.slice(3));

const notes = (out: string): string[] => out.split("\n").filter((l) => l.startsWith("note:"));

async function json(q: Project, ...args: string[]) {
  const r = await q.run("context", ...args, "--json");
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out);
}

describe("context --direct-only", () => {
  test("SCN-QRY-041-1 the task and the cited requirement, and nothing else", async () => {
    p = demo();
    const r = await p.run("context", "001/1.1", "--direct-only", "--budget", "800");
    expect(r.code, r.err).toBe(0);
    expect(ids(r.out)).toEqual(["001/1.1", "REQ-DEM-002"]);
    expect(r.out).toContain("#### Scenario: SCN-DEM-002-1 B");
    expect(r.out).not.toContain("REQ-DEM-001");
    expect(r.out).not.toContain("truncated:");
    // the default output of the same task holds more than the two blocks
    const whole = ids((await p.run("context", "001/1.1")).out);
    expect(whole).toContain("REQ-DEM-001");
    expect(whole).toContain("src/b.ts:1");
  });

  test("SCN-QRY-041-2 text and JSON hold the same IDs", async () => {
    p = demo();
    const r = await p.run("context", "001/1.1", "--direct-only");
    const j = await json(p, "001/1.1", "--direct-only");
    expect(j.text).toBe(r.out);
    expect(j.blocks.map((b: { id: string }) => b.id)).toEqual(ids(r.out));
    expect([j.complete, j.omitted, j.body_omitted]).toEqual([true, [], []]);
  });

  test("SCN-QRY-041-3 a smaller budget keeps the markers of the cited requirement", async () => {
    p = demo();
    const full = await json(p, "001/1.1", "--direct-only");
    const card = await json(p, "001/1.1", "--direct-only", "--budget", String(full.used - 1));
    expect([card.complete, card.omitted, card.body_omitted]).toEqual([false, [], ["REQ-DEM-002"]]);
    expect(card.text).toContain("| body omitted");
    const none = await json(p, "001/1.1", "--direct-only", "--budget", "0");
    expect([none.complete, none.omitted]).toEqual([false, ["REQ-DEM-002"]]);
    expect(none.text).toContain("truncated: 1 entries omitted: REQ-DEM-002\n");
  });

  test("SCN-QRY-041-4 a task with no citation gets the task and the note", async () => {
    p = demo("Check `src/b.ts`.");
    const j = await json(p, "001/1.1", "--direct-only");
    expect(j.blocks.map((b: { id: string }) => b.id)).toEqual(["001/1.1"]);
    expect(notes(j.text)).toEqual(["note: 001/1.1 cites no requirement that the index holds. With --direct-only, only the task prints. Add a [REQ-...] citation."]);
    expect([j.complete, j.omitted]).toEqual([true, []]);
    // with no flag, the note of REQ-QRY-022 and the delta fallback stay
    const whole = (await p.run("context", "001/1.1")).out;
    expect(notes(whole)).toEqual(["note: 001/1.1 cites no requirement that the index holds. The requirements of its change print in the order of the words that they share with the task. This order is a guess. Add a [REQ-...] citation."]);
    expect(whole).toContain("REQ-DEM-001");
  });

  test("SCN-QRY-041-7 one line names each cited ID that the index lacks", async () => {
    p = demo("Check B. [REQ-DEM-002, REQ-DEM-099]");
    const some = await json(p, "001/1.1", "--direct-only");
    expect(some.blocks.map((b: { id: string }) => b.id)).toEqual(["001/1.1", "REQ-DEM-002"]);
    expect([some.complete, some.omitted]).toEqual([true, []]);
    expect(notes(some.text)).toEqual(["note: 001/1.1 cites REQ-DEM-099, which the index does not hold. Run specctx check --strict."]);
    // the line follows the pinned task block
    expect(some.text.indexOf("note:")).toBeLessThan(some.text.indexOf("-- REQ-DEM-002"));
    p.write("openspec/changes/001-demo/tasks.md", task("1.1", "Check. [REQ-DEM-099, REQ-DEM-098, REQ-DEM-099]"));
    p.write("spec-ctx.toml", '[cli]\nrun = "node x.js"\n');
    const none = await json(p, "001/1.1", "--direct-only");
    expect(notes(none.text)).toEqual(["note: 001/1.1 cites REQ-DEM-098 and REQ-DEM-099, which the index does not hold. Run node x.js check --strict."]);
    p.write("openspec/changes/001-demo/tasks.md", task("1.1", "Check. [REQ-DEM-097, REQ-DEM-098, REQ-DEM-099]"));
    expect(notes((await json(p, "001/1.1", "--direct-only")).text)[0]).toContain("cites REQ-DEM-097, REQ-DEM-098, and REQ-DEM-099, which");
  });

  test("an ID that the task cites twice prints once", async () => {
    p = demo("Check B. [REQ-DEM-002, REQ-DEM-002]");
    const j = await json(p, "001/1.1", "--direct-only");
    expect(j.blocks.map((b: { id: string }) => b.id)).toEqual(["001/1.1", "REQ-DEM-002"]);
  });

  test("two active changes that modify one requirement each print their own", async () => {
    p = new Project(null);
    const C = req("REQ-DEM-003", "C", "C SHALL wait.", "SCN-DEM-003-1");
    p.write("openspec/specs/demo/spec.md", C);
    for (const [name, word] of [["001-one", "one"], ["002-two", "two"]]) {
      p.write(`openspec/changes/${name}/tasks.md`, task("1.1", "Check C. [REQ-DEM-003]"));
      p.write(`openspec/changes/${name}/specs/demo/spec.md`, `## MODIFIED Requirements\n\n${C.replace("C SHALL wait.", `C SHALL wait for ${word}.`)}`);
    }
    for (const [id, word] of [["001/1.1", "one"], ["002/1.1", "two"]]) {
      const r = await p.run("context", id!, "--direct-only");
      expect(ids(r.out), id).toEqual([id, "REQ-DEM-003"]);
      expect(r.out, id).toContain(`C SHALL wait for ${word}.`);
    }
  });

  test("a custom [scan] changes glob names the folder of the task", async () => {
    p = new Project(null);
    const C = req("REQ-DEM-003", "C", "C SHALL wait.", "SCN-DEM-003-1");
    p.write("spec-ctx.toml", '[scan]\nchanges = ["work/changes/**/*.md"]\n');
    p.write("openspec/specs/demo/spec.md", C);
    p.write("work/changes/002-two/tasks.md", task("1.1", "Check C. [REQ-DEM-003]"));
    p.write("work/changes/002-two/specs/demo/spec.md", `## MODIFIED Requirements\n\n${C.replace("C SHALL wait.", "C SHALL go.")}`);
    const r = await p.run("context", "002/1.1", "--direct-only");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain("C SHALL go.");
  });

  test("a requirement that the change removes prints as the main text", async () => {
    p = demo();
    p.write("openspec/specs/demo/spec.md", B.replace("B SHALL stop.", "B SHALL run."));
    p.write("openspec/changes/001-demo/specs/demo/spec.md", "## REMOVED Requirements\n\n### Requirement: REQ-DEM-002 B\n\n**Reason**: gone.\n");
    const r = await p.run("context", "001/1.1", "--direct-only");
    expect(ids(r.out)).toEqual(["001/1.1", "REQ-DEM-002"]);
    expect(r.out).toContain("B SHALL run.");
  });

  test("a cited requirement of the main spec alone prints, and a config depth of 0 changes nothing", async () => {
    p = demo("Check C. [REQ-DEM-003]");
    p.write("openspec/specs/demo/spec.md", req("REQ-DEM-003", "C", "C SHALL wait.", "SCN-DEM-003-1"));
    p.write("spec-ctx.toml", "[bundle]\ndepth = 0\n");
    const j = await json(p, "001/1.1", "--direct-only");
    expect(j.blocks.map((b: { id: string }) => b.id)).toEqual(["001/1.1", "REQ-DEM-003"]);
  });

  test("SCN-QRY-041-5 one version of a requirement", async () => {
    p = demo("Check B. [REQ-DEM-002]");
    p.write("openspec/specs/demo/spec.md", B.replace("B SHALL stop.", "B SHALL run, as the main spec says."));
    p.write("openspec/changes/001-demo/specs/demo/spec.md", `## MODIFIED Requirements\n\n${B}`);
    p.write("openspec/changes/archive/2026-01-01-000-old/tasks.md", task("1.1", "Old B. [REQ-DEM-002]"));
    p.write("openspec/changes/archive/2026-01-01-000-old/specs/demo/spec.md", `## MODIFIED Requirements\n\n${B.replace("B SHALL stop.", "B SHALL halt, as the old delta says.")}`);
    const active = await p.run("context", "001/1.1", "--direct-only");
    expect(ids(active.out)).toEqual(["001/1.1", "REQ-DEM-002"]);
    expect(active.out).toContain("B SHALL stop.");
    expect(active.out).not.toContain("main spec says");
    const old = await p.run("context", "000/1.1", "--direct-only");
    expect(ids(old.out)).toEqual(["000/1.1", "REQ-DEM-002"]);
    expect(old.out).toContain("main spec says");
    expect(old.out).not.toContain("old delta says");
  });

  test("SCN-QRY-041-5 another change modifies the requirement", async () => {
    p = demo("Check C. [REQ-DEM-003]");
    const C = req("REQ-DEM-003", "C", "C SHALL wait.", "SCN-DEM-003-1");
    p.write("openspec/specs/demo/spec.md", C);
    p.write("openspec/changes/000-other/specs/demo/spec.md", `## MODIFIED Requirements\n\n${C.replace("C SHALL wait.", "C SHALL leave, as the other change says.")}`);
    const r = await p.run("context", "001/1.1", "--direct-only");
    expect(ids(r.out)).toEqual(["001/1.1", "REQ-DEM-003"]);
    expect(r.out).toContain("C SHALL wait.");
    expect(r.out).not.toContain("other change says");
  });

  test("SCN-QRY-041-5 the same task number active and archived", async () => {
    p = demo();
    p.write("openspec/changes/archive/2026-01-01-001-first/tasks.md", task("1.1", "Old A. [REQ-DEM-001]"));
    const r = await p.run("context", "001/1.1", "--direct-only");
    expect(r.out).toContain("Check B");
    expect(ids(r.out)).toEqual(["001/1.1", "REQ-DEM-002"]);
  });

  test("SCN-QRY-041-6 another input and --depth exit 2", async () => {
    p = demo();
    const runs: [string[], string][] = [
      [["REQ-DEM-002"], "--direct-only needs a task ID"],
      [["src/b.ts"], "--direct-only needs a task ID"],
      [["001-demo"], "--direct-only needs a task ID"],
      [["001/1.1", "--depth", "0"], "--direct-only takes no --depth"],
    ];
    for (const [args, message] of runs) {
      const r = await p.run("context", ...args, "--direct-only");
      expect([r.code, r.out], args.join(" ")).toEqual([2, ""]);
      expect(r.err, args.join(" ")).toContain(message);
    }
    const other = await p.run("bundle", "001/1.1", "--direct-only");
    expect(other.code).toBe(2);
    expect(other.err).toContain("unknown flag");
  });
});
