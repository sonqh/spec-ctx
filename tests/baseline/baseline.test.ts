// Covers: REQ-ADOPT-005, REQ-ADOPT-007, REQ-CHK-002
import { afterEach, describe, expect, test } from "vitest";
import { COVERS, NO_ID_FIXTURE, Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

async function adopted(): Promise<Project> {
  const pr = new Project(NO_ID_FIXTURE);
  expect((await pr.run("adopt")).code).toBe(0);
  return pr;
}

describe("baseline", () => {
  test("SCN-ADOPT-005-1 day one strict passes after baseline write", async () => {
    p = await adopted();
    expect((await p.run("check", "--strict")).code).toBe(1);
    const w = await p.run("baseline", "write");
    expect(w.code).toBe(0);
    const list = JSON.parse(p.read(".ctx/baseline.json")) as string[];
    expect(list).toEqual([...list].sort());
    for (const id of ["REQ-UA-001", "REQ-UA-002", "REQ-UA-003", "REQ-PS-001", "REQ-PS-002"]) expect(list).toContain(`uncovered ${id}`);
    expect(list).toContain("task-without-req add-mfa/1.1");
    expect(list).toContain("task-without-verify add-mfa/1.3");
    // the fixture ticks 1.1 and 1.2 by hand. The baseline holds them as done-without-evidence (ADR-006 item 11).
    expect(list).toContain("done-without-evidence add-mfa/1.1");
    expect(list).toContain("done-without-evidence add-mfa/1.2");
    expect(list.some((e) => e.startsWith("manual-evidence"))).toBe(false);
    const r = await p.run("check", "--strict");
    expect(r.code, r.out).toBe(0);
    expect(r.out).toBe(`0 findings\ndeferred: add-mfa  7 untested delta items, 1 open task\nbaselined: ${list.length}\n`);
    // the filter applies to plain check too
    const plain = await p.run("check");
    expect(plain.code).toBe(0);
    expect(plain.out).toMatch(/^0 findings\nbaselined: \d+\n$/);
  });

  test("SCN-ADOPT-005-2 new debt is visible", async () => {
    p = await adopted();
    await p.run("baseline", "write");
    p.append("openspec/specs/profile-schema/spec.md", "\n### Requirement: REQ-PS-003 Version field\nThe profile SHALL hold a version.\n\n#### Scenario: SCN-PS-003-1 No version\n- **WHEN** a\n- **THEN** b\n");
    p.touchForward("openspec/specs/profile-schema/spec.md");
    const r = await p.run("check", "--strict");
    expect(r.code).toBe(1);
    const lines = r.out.split("\n").filter((l) => / {2}(uncovered|scenario-untested) {2}/.test(l));
    expect(lines).toEqual([
      "openspec/specs/profile-schema/spec.md:22  uncovered  REQ-PS-003",
      "openspec/specs/profile-schema/spec.md:25  scenario-untested  SCN-PS-003-1",
    ]);
  });

  test("SCN-ADOPT-005-3 prune drops an entry that no longer fires", async () => {
    p = await adopted();
    await p.run("baseline", "write");
    const before = JSON.parse(p.read(".ctx/baseline.json")) as string[];
    p.write("tests/ps.cases.ts", `// ${COVERS}REQ-PS-001\n`);
    const r = await p.run("baseline", "prune");
    expect(r.out).toBe("pruned 1\n");
    const after = JSON.parse(p.read(".ctx/baseline.json")) as string[];
    expect(before.filter((e) => !after.includes(e))).toEqual(["uncovered REQ-PS-001"]);
    expect((await p.run("baseline", "prune")).out).toBe("pruned 0\n");
  });

  test("SCN-ADOPT-005-4 unmatched delta headers go in the baseline and the gate passes", async () => {
    p = new Project(NO_ID_FIXTURE);
    const DELTA = "openspec/changes/add-mfa/specs/user-auth/spec.md";
    p.append(DELTA, "\n### Requirement: Lockout policy\nThe system SHALL lock an account after five failures.\n\n#### Scenario: Five failures\n- **WHEN** a user fails five times\n- **THEN** the account locks\n");
    expect((await p.run("adopt")).code).toBe(0);
    expect((await p.run("check")).out).toContain("missing-id  Lockout policy");
    expect((await p.run("baseline", "write")).code).toBe(0);
    const list = JSON.parse(p.read(".ctx/baseline.json")) as string[];
    expect(list).toContain(`missing-id ${DELTA} Lockout policy`);
    expect(list).toContain(`missing-id ${DELTA} Five failures`);
    const r = await p.run("check", "--strict");
    expect(r.code, r.out).toBe(0);
    // the gate must not reach the network: parallel npx installs race in CI
    process.env.SPECCTX_OPENSPEC = "true";
    const g = await p.run("gate", "--strict");
    delete process.env.SPECCTX_OPENSPEC;
    expect(g.code, g.out).toBe(0);
  });

  test("SCN-ADOPT-005-5 a new header without an ID still fires after the baseline", async () => {
    p = await adopted();
    await p.run("baseline", "write");
    p.append("openspec/specs/profile-schema/spec.md", "\n### Requirement: Rate limit\nThe profile API SHALL limit calls.\n\n#### Scenario: SCN-PS-009-1 Over\n- a\n");
    p.touchForward("openspec/specs/profile-schema/spec.md");
    const r = await p.run("check");
    expect(r.code).toBe(1);
    expect(r.out).toContain("missing-id  Rate limit");
    expect(r.out.split("\n").filter((l) => /  missing-id  /.test(l))).toHaveLength(1);
  });

  test("SCN-ADOPT-007-1 lint counts enter the baseline and the gate passes on dirty prose", async () => {
    p = new Project(NO_ID_FIXTURE);
    p.write("docs/notes.md", "# Notes\n\nOne thing \u2014 another; a third.\n");
    expect((await p.run("init")).code).toBe(0);
    // the gate lints nothing by default (022/D1), so the test opts in
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace("markdown = []", 'markdown = ["docs/*.md"]'));
    expect((await p.run("adopt")).code).toBe(0);
    expect((await p.run("baseline", "write")).code).toBe(0);
    const list = JSON.parse(p.read(".ctx/baseline.json")) as string[];
    expect(list).toContain("lint docs/notes.md tells:dash 1");
    expect(list).toContain("lint docs/notes.md ste:semicolon 1");
    process.env.SPECCTX_OPENSPEC = "true";
    const g = await p.run("gate", "--strict");
    delete process.env.SPECCTX_OPENSPEC;
    expect(g.code, g.out).toBe(0);
    expect(g.out).toContain("linters: ok (");
  });

  test("SCN-ADOPT-007-3 prune lowers a lint count and drops one at zero", async () => {
    p = new Project(NO_ID_FIXTURE);
    p.write("docs/notes.md", "# Notes\n\nOne \u2014 two \u2014 three; four.\n");
    await p.run("init");
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace("markdown = []", 'markdown = ["docs/*.md"]'));
    await p.run("adopt");
    await p.run("baseline", "write");
    expect(JSON.parse(p.read(".ctx/baseline.json"))).toContain("lint docs/notes.md tells:dash 2");
    p.write("docs/notes.md", "# Notes\n\nOne \u2014 two three. Four.\n");
    const r = await p.run("baseline", "prune");
    expect(r.out).toBe("pruned 2\n");
    const after = JSON.parse(p.read(".ctx/baseline.json")) as string[];
    expect(after).toContain("lint docs/notes.md tells:dash 1");
    expect(after.some((e) => e.startsWith("lint docs/notes.md ste:semicolon"))).toBe(false);
  });

  test("SCN-CHK-002-4 three baselined entries that still fire are counted", async () => {
    p = new Project();
    p.append("openspec/specs/alpha/spec.md", "\n### Requirement: REQ-AAA-003 A\nThe tool SHALL do it.\n\n#### Scenario: SCN-AAA-003-1 S\n- **WHEN** a\n- **THEN** b\n");
    p.write(".ctx/baseline.json", JSON.stringify(["scenario-untested SCN-AAA-003-1", "uncovered REQ-AAA-003", "uncovered REQ-AAA-009"]) + "\n");
    p.append("openspec/changes/001-x/tasks.md", "- [ ] 1.3 Legacy task\n");
    p.write(".ctx/baseline.json", JSON.stringify(["scenario-untested SCN-AAA-003-1", "task-without-req 001/1.3", "task-without-verify 001/1.3", "uncovered REQ-AAA-003"]) + "\n");
    const r = await p.run("check", "--strict");
    expect(r.code, r.out).toBe(0);
    expect(r.out.endsWith("baselined: 4\n")).toBe(true);
    p.write(".ctx/baseline.json", JSON.stringify(["scenario-untested SCN-AAA-003-1", "task-without-req 001/1.3", "uncovered REQ-AAA-003"]) + "\n");
    const r3 = await p.run("check", "--strict");
    expect(r3.out).toContain("task-without-verify  001/1.3");
    expect(r3.out.endsWith("\n2 findings in 2 files (1 hard, 1 advisory)\nmanual-evidence  1  Give the task a Verify command and run specctx task done again.\ntask-without-verify  1  Add Verify: and a command in backticks to the task line.\ndeferred: 001-x  2 untested delta items, 2 open tasks\nbaselined: 3\n")).toBe(true);
    const j = JSON.parse((await p.run("check", "--strict", "--json")).out);
    expect(j.baselined).toBe(3);
  });

  test("other rules never enter the baseline", async () => {
    p = new Project();
    p.append("openspec/specs/alpha/spec.md", "\nRefs: REQ-NOPE-001\n");
    await p.run("baseline", "write");
    // the base fixture holds manual evidence for 001/1.1. The dangling ref stays out.
    expect(JSON.parse(p.read(".ctx/baseline.json"))).toEqual(["manual-evidence 001/1.1"]);
    expect((await p.run("check")).code).toBe(1);
  });
});
