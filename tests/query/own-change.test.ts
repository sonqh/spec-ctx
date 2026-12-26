// Covers: REQ-QRY-044
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

const spec = (section: string, text: string): string =>
  `## ${section} Requirements\n\n### Requirement: REQ-TH-001 Thing\n${text}\n\n#### Scenario: SCN-TH-001-1 Works\n- **WHEN** ${text}\n- **THEN** b\n`;
const FILE = (c: string): string => `openspec/changes/${c}/specs/thing/spec.md`;

let p: Project;
beforeEach(() => {
  p = new Project(null);
  p.write("openspec/specs/thing/spec.md", `# thing\n\n${spec("MAIN", "The main text.").replace("## MAIN Requirements\n\n", "")}`);
  for (const [c, text] of [["001-a", "The text of A."], ["002-b", "The text of B."]] as const) {
    p.write(FILE(c), spec("MODIFIED", text));
    p.write(`openspec/changes/${c}/proposal.md`, "## Why\n\nA change.\n");
    p.write(`openspec/changes/${c}/design.md`, "# Design\n\n## Decisions\n\n- D1 One. Refs: REQ-TH-001\n");
    p.write(`openspec/changes/${c}/tasks.md`, "# Tasks\n\n- [ ] 1.1 Build it. [REQ-TH-001] Verify: `true`\n- [ ] 1.2 Show it. Verify: `true`\n");
  }
});
afterEach(() => p.cleanup());

async function ok(...args: string[]): Promise<string> {
  const r = await p.run(...args);
  expect(r.code, r.err).toBe(0);
  return r.out;
}
/** The file and the reason of each block of the requirement. */
const blocks = async (...args: string[]): Promise<string[][]> =>
  JSON.parse(await ok(...args, "--json")).blocks.filter((b: any) => b.id === "REQ-TH-001").map((b: any) => [b.file, b.reason]);
const MAIN = ["openspec/specs/thing/spec.md", "main version of REQ-TH-001"];

describe("two open changes modify one requirement", () => {
  test("SCN-QRY-044-1 a task gets the text of its own change, then the main version, and no text of the other change", async () => {
    for (const [n, own, other] of [["001", "A", "B"], ["002", "B", "A"]] as const) {
      for (const t of ["1.1", "1.2"]) {
        for (const cmd of ["context", "bundle"]) {
          const out = await ok(cmd, `${n}/${t}`);
          expect(out, `${cmd} ${n}/${t}`).toContain(`The text of ${own}.`);
          expect(out, `${cmd} ${n}/${t}`).not.toContain(`The text of ${other}.`);
        }
        expect(await blocks("context", `${n}/${t}`)).toEqual([[FILE(n === "001" ? "001-a" : "002-b"), t === "1.1" ? "ref from 002/1.1".replace("002", n) : `delta in change of ${n}/${t}`], MAIN]);
      }
    }
    const start = await ok("task", "start", "002/1.1");
    expect(start).toContain("The text of B.");
    expect(start).not.toContain("The text of A.");
  });

  test("SCN-QRY-044-2 related names the file of the own change", async () => {
    for (const [n, c] of [["001", "001-a"], ["002", "002-b"]] as const) {
      const rows = (await ok("related", `${n}/1.2`)).trimEnd().split("\n").map((l) => l.split("  "));
      const files = (id: string): string[] => rows.filter((r) => r[1] === id).map((r) => r[3]!.split(":")[0]!);
      expect(files("REQ-TH-001"), n).toEqual([FILE(c), MAIN[0]!]);
      expect(files("SCN-TH-001-1"), n).toEqual([FILE(c)]);
    }
  });

  test("SCN-QRY-044-3 a change and a decision of the change count too, and the first of two tasks wins", async () => {
    expect((await blocks("context", "002"))[0]![0]).toBe(FILE("002-b"));
    expect((await blocks("context", "002/D1"))[0]![0]).toBe(FILE("002-b"));
    expect((await blocks("bundle", "002/1.1", "001/1.1"))[0]![0]).toBe(FILE("002-b"));
    expect((await blocks("bundle", "001/1.1", "002/1.1"))[0]![0]).toBe(FILE("001-a"));
    // a requirement alone keeps the canonical order of REQ-IDX-003
    expect((await blocks("bundle", "REQ-TH-001"))[0]![0]).toBe(FILE("001-a"));
  });

  test("SCN-QRY-044-4 a change that removes the requirement gets the main text", async () => {
    p.write(FILE("002-b"), "## REMOVED Requirements\n\n### Requirement: REQ-TH-001 Thing\n**Reason**: gone\n");
    for (const t of ["002/1.1", "002/1.2"]) {
      const out = await ok("context", t);
      expect(out, t).toContain("The main text.");
      expect(out, t).not.toContain("The text of A.");
    }
  });
});
