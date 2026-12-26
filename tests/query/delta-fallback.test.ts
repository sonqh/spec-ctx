// Covers: REQ-QRY-036, SCN-QRY-036-1, SCN-QRY-036-2, SCN-QRY-036-3, SCN-QRY-036-4, SCN-QRY-036-5, SCN-QRY-036-6, SCN-QRY-036-7
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, Project, REPO } from "../helpers.ts";
// @ts-expect-error a plain .mjs module with no types
import { labelsOf, makeContext } from "../../scripts/recall-labels.mjs";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

interface Block {
  id: string;
  reason: string;
}
interface B {
  text: string;
  blocks: Block[];
}

const reasonOf = (b: B, id: string): string[] => b.blocks.filter((x) => x.id === id).map((x) => x.reason);
const deltaIds = (b: B): string[] => b.blocks.filter((x) => x.reason.startsWith("delta of ") || x.reason.startsWith("delta in change of ")).map((x) => x.id).sort();

async function context(q: Project, id: string): Promise<B> {
  const r = await q.run("context", id, "--json");
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out) as B;
}

const req = (id: string, title: string): string => `### Requirement: ${id} ${title}\nThe system SHALL work.\n\n#### Scenario: SCN-${id.slice(4)}-1 Works\n- **WHEN** it runs\n- **THEN** it works\n\n`;

/** An adopted repo. The main specs hold IDs. The archived deltas hold none. */
function project(): Project {
  const q = new Project(null);
  q.write(
    "openspec/specs/alpha/spec.md",
    "## Purpose\nAlpha.\n\n## Requirements\n\n" + req("REQ-AL-001", "Add thing") + req("REQ-AL-002", "Change thing") + req("REQ-AL-003", "Twin thing") + req("REQ-AL-004", "Twin thing") + req("REQ-AL-005", "Gone thing"),
  );
  q.write("openspec/specs/beta/spec.md", "## Purpose\nBeta.\n\n## Requirements\n\n" + req("REQ-BE-001", "Beta only") + req("REQ-BE-002", "Renamed new"));
  // SCN-QRY-036-1 and SCN-QRY-036-2
  q.write("openspec/changes/archive/2026-01-01-001-add-alpha/tasks.md", "## 1. A\n\n- [x] 1.1 Add things\n");
  q.write(
    "openspec/changes/archive/2026-01-01-001-add-alpha/specs/alpha/spec.md",
    "## ADDED Requirements\n\n### Requirement: Add thing\nThe system SHALL work.\n\n### Requirement: Twin thing\nThe system SHALL work.\n\n### Requirement: Beta only\nThe system SHALL work.\n\n" +
      "## MODIFIED Requirements\n\n### Requirement: Change THING\nThe system SHALL work.\n\n## REMOVED Requirements\n\n### Requirement: Gone thing\n**Reason**: Gone.\n",
  );
  q.write(
    "openspec/changes/archive/2026-01-01-001-add-alpha/specs/beta/spec.md",
    "## RENAMED Requirements\n\n- FROM: `### Requirement: Old name`\n- TO: `### Requirement: Renamed new`\n",
  );
  // SCN-QRY-036-6
  q.write("openspec/changes/archive/2026-01-02-002-unknown/tasks.md", "## 1. U\n\n- [x] 1.1 Unknown id\n");
  // REQ-ZZ-9999 has four digits. The index regex (src/index/scan.ts ID_RE) rejects it, so the header has no indexed ID and falls through to its title.
  q.write("openspec/changes/archive/2026-01-02-002-unknown/specs/alpha/spec.md", "## ADDED Requirements\n\n### Requirement: [REQ-ZZ-9999] Add thing\nThe system SHALL work.\n");
  // SCN-QRY-036-4 an active change whose delta header holds an ID that the index has
  q.write("openspec/changes/003-keep/tasks.md", "## 1. K\n\n- [ ] 1.1 Keep it\n");
  q.write("openspec/changes/003-keep/specs/alpha/spec.md", "## ADDED Requirements\n\n" + req("REQ-AL-006", "Kept new"));
  // SCN-QRY-036-3 a cited task
  q.write("openspec/changes/archive/2026-01-03-004-cited/tasks.md", "## 1. C\n\n- [x] 1.1 Cited task. [REQ-AL-001]\n");
  q.write("openspec/changes/archive/2026-01-03-004-cited/specs/alpha/spec.md", "## MODIFIED Requirements\n\n### Requirement: Change thing\nThe system SHALL work.\n");
  return q;
}

describe("REQ-QRY-036 delta fallback", () => {
  test("SCN-QRY-036-1 an ADDED header and a MODIFIED header of another case give the main requirements", async () => {
    p = project();
    await p.build();
    const b = await context(p, "001/1.1");
    expect(reasonOf(b, "REQ-AL-001")).toEqual(["delta of 001"]);
    expect(reasonOf(b, "REQ-AL-002")).toEqual(["delta of 001"]);
    expect(b.text).toContain("-- REQ-AL-001 | openspec/specs/alpha/spec.md:");
    expect(b.text).toContain("| delta of 001 | structural");
  });

  test("SCN-QRY-036-7 a change that only renames gives the main requirement by its old name, with or without a bullet", async () => {
    for (const dash of ["- ", ""]) {
      p = project();
      p.write("openspec/changes/005-rename/tasks.md", "## 1. R\n\n- [ ] 1.1 Give it the new title\n");
      p.write("openspec/changes/005-rename/specs/beta/spec.md", `## RENAMED Requirements\n\n${dash}FROM: \`### Requirement: Beta only\`\n${dash}TO: \`### Requirement: Beta first\`\n`);
      await p.build();
      const b = await context(p, "005/1.1");
      expect(b.blocks.filter((x) => x.id.startsWith("REQ-")), dash).toMatchObject([{ id: "REQ-BE-001", reason: "delta of 005" }]);
      p.cleanup();
    }
  });

  test("SCN-QRY-036-2 a tie, another capability, a REMOVED header give none, and a RENAMED TO name resolves", async () => {
    p = project();
    await p.build();
    const b = await context(p, "001/1.1");
    expect(deltaIds(b)).toEqual(["REQ-AL-001", "REQ-AL-002", "REQ-BE-002"]);
    for (const id of ["REQ-AL-003", "REQ-AL-004", "REQ-AL-005", "REQ-BE-001"]) expect(reasonOf(b, id), id).toEqual([]);
  });

  test("SCN-QRY-036-3 a cited task has no delta of reason", async () => {
    p = project();
    await p.build();
    const b = await context(p, "004/1.1");
    expect(b.blocks.some((x) => x.reason.startsWith("delta of "))).toBe(false);
    expect(b.text).not.toContain("delta of");
  });

  test("SCN-QRY-036-4 a header with an ID keeps delta in change of and prints once", async () => {
    p = project();
    await p.build();
    const b = await context(p, "003/1.1");
    expect(reasonOf(b, "REQ-AL-006")).toEqual(["delta in change of 003/1.1"]);
    expect(b.text.split("\n").filter((l) => l.startsWith("-- REQ-AL-006 |"))).toHaveLength(1);
  });

  test("SCN-QRY-036-5 the engine and the bench labels agree on tests/fixtures/recall-external after adopt", async () => {
    p = new Project(join(REPO, "tests/fixtures/recall-external"));
    const r = spawnSync(process.execPath, [join(REPO, "scripts/recall-external.mjs"), "--prepare", "--root", p.root], { cwd: REPO, env: cleanEnv(), encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
    const entries = (await p.build()).entries as { id: string; kind: string; file: string; line: number; refs: string[] }[];
    const reqIds = new Set(entries.filter((e) => e.kind === "req").map((e) => e.id));
    const ctx = makeContext(p.root, entries, () => null);
    let compared = 0;
    for (const t of entries.filter((e) => e.kind === "task" && e.file.includes("/changes/archive/") && !e.refs.some((x) => reqIds.has(x)))) {
      const line = readFileSync(join(p.root, t.file), "utf8").split("\n")[t.line - 1] ?? "";
      const named = new Set(line.match(/REQ-[A-Z0-9]+-\d+/g) ?? []);
      const want = (labelsOf(ctx, t).reqs as string[]).filter((x) => !named.has(x)).sort();
      expect(deltaIds(await context(p, t.id)), t.id).toEqual(want);
      compared += want.length;
    }
    expect(compared).toBeGreaterThan(0);
  });

  test("SCN-QRY-036-6 an unknown header ID (one the index cannot hold) falls through to the folded title", async () => {
    p = project();
    await p.build();
    const b = await context(p, "002/1.1");
    expect(reasonOf(b, "REQ-AL-001")).toEqual(["delta of 002"]);
    expect(reasonOf(b, "REQ-ZZ-9999")).toEqual([]);
  });
});
