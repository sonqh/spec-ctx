// Covers: REQ-VER-020, SCN-VER-020-1, SCN-VER-020-2, SCN-VER-020-3, SCN-VER-020-4, SCN-VER-020-5, SCN-VER-020-6, SCN-VER-020-7
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, utimesSync } from "node:fs";
import { Project } from "../helpers.ts";

let p: Project;
beforeEach(() => {
  p = new Project(null);
  p.write("spec-ctx.toml", '[verify]\njunit = ["out/*.xml"]\n');
  p.write("openspec/specs/login/spec.md", `# login\n\n## Purpose\nLogin.\n\n## Requirements\n\n${req("001", "Password", 2)}\n${req("002", "Lockout", 1)}`);
  p.write("src/a.ts", "a\n");
  p.write("tests/a.test.ts", "t\n");
  at("src/a.ts", 1000);
  at("tests/a.test.ts", 1000);
});
afterEach(() => p.cleanup());

// built at run time, so the index of this repo does not read a test ID as a link
const RQ = "RE" + "Q-UA-";
const SC = "SC" + "N-UA-";
const req = (n: string, title: string, scenarios: number, text = "The system SHALL work."): string =>
  `### Requirement: ${RQ}${n} ${title}\n${text}\n\n` + Array.from({ length: scenarios }, (_, i) => `#### Scenario: ${SC}${n}-${i + 1} Case ${i + 1}\n- **WHEN** a\n- **THEN** b\n\n`).join("");
const at = (rel: string, s: number): void => utimesSync(p.path(rel), s, s);
const cases = (...c: [string, string?][]): string => `<testsuites><testsuite name="s">${c.map(([n, inner]) => `<testcase name="${n}">${inner ?? ""}</testcase>`).join("")}</testsuite></testsuites>`;
const report = (rel: string, text: string, time = 2000): void => {
  p.write(rel, text);
  at(rel, time);
};
const change = (name: string, n: string, title: string): void => {
  const dir = `openspec/changes/${name}`;
  p.write(`${dir}/proposal.md`, "## Why\n\nA test change.\n");
  p.write(`${dir}/specs/login/spec.md`, `## ADDED Requirements\n\n${req(n, title, 1)}`);
};

describe("results", () => {
  test("SCN-VER-020-1 the table", async () => {
    report("out/a.xml", cases([`${SC}001-1 ok`], [`${SC}001-2 later`, "<skipped/>"], ["other"]));
    const r = await p.run("results");
    expect(r.code, r.err).toBe(0);
    expect(r.out.trimEnd().split("\n")).toEqual([
      `${RQ}001  Password`,
      `  ${SC}001-1  passed     Case 1`,
      `  ${SC}001-2  skipped    Case 2`,
      `${RQ}002  Lockout`,
      `  ${SC}002-1  no result  Case 1`,
      "3 scenarios: 1 passed, 0 failed, 1 skipped, 1 with no result",
      "report: out/a.xml  3 tests",
    ]);
    const j = JSON.parse((await p.run("results", "--json")).out);
    expect(j.totals).toEqual({ passed: 1, failed: 0, skipped: 1, "no result": 1 });
    expect(j.reports).toEqual([{ error: null, file: "out/a.xml", newer: null, tests: 3 }]);
    expect(j.requirements[0].scenarios[1]).toEqual({ id: `${SC}001-2`, old: false, state: "skipped", tests: [{ name: `${SC}001-2 later`, report: "out/a.xml", state: "skipped" }], title: "Case 2" });
  });

  test("SCN-VER-020-1 two reports count together, and the worst state wins", async () => {
    report("out/a.xml", cases([`${SC}001-1 unit`]));
    report("out/b.xml", cases([`${SC}001-1 browser`, "<failure/>"]));
    expect((await p.run("results", `${RQ}001`)).out).toContain(`  ${SC}001-1  failed `);
  });

  test("SCN-VER-020-2 a requirement, a scenario, and a change", async () => {
    change("003-reset", "003", "Reset");
    report("out/a.xml", cases([`${SC}003-1 ok`]));
    const ids = async (...a: string[]): Promise<string[]> => JSON.parse((await p.run("results", ...a, "--json")).out).requirements.map((q: { id: string }) => q.id);
    expect(await ids()).toEqual([`${RQ}001`, `${RQ}002`, `${RQ}003`]);
    expect(await ids(`${RQ}002`)).toEqual([`${RQ}002`]);
    expect(await ids(`${SC}001-2`)).toEqual([`${RQ}001`]);
    expect(await ids("003")).toEqual([`${RQ}003`]);
    expect(await ids("003-reset")).toEqual([`${RQ}003`]);
    for (const bad of ["009", `${RQ}009`, `${SC}001-9`]) {
      const r = await p.run("results", bad);
      expect(r.code, bad).toBe(2);
      expect(r.err).toContain(bad);
    }
    expect((await p.run("results", "003", "004")).code).toBe(2);
  });

  test("SCN-VER-020-2 an archived change shows the specs of today", async () => {
    change("archive/2026-01-01-002-lock", "002", "Old title");
    change("archive/2026-01-02-004-gone", "004", "Gone");
    report("out/a.xml", cases([`${SC}002-1 ok`]));
    const r = await p.run("results", "002");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain(`${RQ}002  Lockout\n  ${SC}002-1  passed`);
    expect(r.out).not.toContain("Old title");
    expect((await p.run("results", "004")).out).toContain(`${RQ}004  not in the specs`);
    expect((await p.run("results")).out).not.toContain(`${RQ}004`);
  });

  test("SCN-VER-020-2 a change shows its own version of a requirement", async () => {
    change("003-one", "002", "Lockout of one");
    change("005-two", "002", "Lockout of two");
    expect((await p.run("results", "005")).out).toContain(`${RQ}002  Lockout of two`);
    expect((await p.run("results", "003")).out).toContain(`${RQ}002  Lockout of one`);
  });

  test("SCN-VER-020-7 a renamed and a removed requirement of a change", async () => {
    const to = `## RENAMED Requirements\n\n- FROM: \`### Requirement: ${RQ}001 Secret\`\n- TO: \`### Requirement: ${RQ}001 Password\`\n`;
    p.write("openspec/changes/003-edit/proposal.md", "## Why\n\nA test change.\n");
    p.write("openspec/changes/003-edit/specs/login/spec.md", `${to}\n## REMOVED Requirements\n\n### Requirement: ${RQ}002 Lockout\n**Reason**: gone.\n`);
    p.write("openspec/changes/archive/2026-01-01-002-name/proposal.md", "## Why\n\nA test change.\n");
    p.write("openspec/changes/archive/2026-01-01-002-name/specs/login/spec.md", to);
    const r = await p.run("results", "003");
    expect(r.code, r.err).toBe(0);
    expect(r.out.split("\n")[0]).toBe(`${RQ}001  Password`);
    expect(r.out).toContain(`${RQ}002  removed by this change\n2 scenarios:`);
    expect((await p.run("results", "002")).out).toContain(`${RQ}001  Password\n`);
  });

  test("SCN-VER-020-3 a report that is older than a test", async () => {
    report("out/a.xml", cases([`${SC}001-1 ok`]));
    at("tests/a.test.ts", 3000);
    const r = await p.run("results", `${RQ}001`);
    expect(r.code).toBe(0);
    expect(r.out).toContain("Case 1  (old report)\n");
    expect(r.out).toContain("Case 2\n");
    expect(r.out).toContain("report: out/a.xml  1 test  old, tests/a.test.ts is newer\n");
  });

  test("SCN-VER-020-3 a newer spec makes no report old, and neither does a report under tests/", async () => {
    p.write("spec-ctx.toml", '[verify]\njunit = ["tests/out/*.xml"]\n');
    report("tests/out/a.xml", cases([`${SC}001-1 ok`]));
    report("tests/out/b.xml", cases(["x"]), 4000);
    expect((await p.run("results")).out).not.toContain("old");
  });

  test("SCN-VER-020-4 no report yet", async () => {
    const r = await p.run("results");
    expect(r.code).toBe(0);
    expect(r.out).toContain("3 scenarios: 0 passed, 0 failed, 0 skipped, 3 with no result\nno report matches out/*.xml. Run the tests first.\n");
  });

  test("SCN-VER-020-5 one report of two cannot be read", async () => {
    report("out/a.xml", cases([`${SC}001-1 ok`]));
    report("out/b.xml", "<testsuites><testcase");
    const r = await p.run("results");
    expect(r.code).toBe(1);
    expect(r.out).toContain(`${SC}001-1  passed`);
    expect(r.out).toMatch(/report: out\/b\.xml {2}cannot be read: .+/);
  });

  test("SCN-VER-020-6 no key", async () => {
    p.write("spec-ctx.toml", "");
    const r = await p.run("results");
    expect(r.code).toBe(2);
    expect(r.err).toContain("[verify] junit");
    expect(existsSync(p.path(".ctx/evidence"))).toBe(false);
  });
});
