// Covers: REQ-VER-018, REQ-VER-019, SCN-VER-018-1, SCN-VER-018-2, SCN-VER-018-3, SCN-VER-018-4, SCN-VER-018-5, SCN-VER-019-1, SCN-VER-019-2, SCN-VER-019-3, SCN-VER-019-4, SCN-VER-019-5
import { afterEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseJunit, readReport, reportFiles, scenarioIds, worst } from "../../src/verify/junit.ts";
import { Project, REPO, cleanEnv } from "../helpers.ts";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

// built at run time, so the index of this repo does not read a test ID as a link
const ID = (n: string): string => "SC" + `N-UA-004-${n}`;
const suite = (body: string): string => `<testsuites><testsuite name="s">${body}</testsuite></testsuites>`;

describe("JUnit reader", () => {
  for (const runner of ["bun", "node", "vitest", "pytest"]) {
    test(`SCN-VER-018-1 the report of ${runner}`, () => {
      const tests = parseJunit(readFileSync(join(REPO, `tests/fixtures/junit/${runner}.xml`), "utf8"));
      expect(tests.map((t) => t.state).sort()).toEqual(["failed", "passed", "skipped"]);
      expect(tests.find((t) => t.state === "passed")!.scenarios).toEqual([ID("1")]);
      expect(tests.find((t) => t.state === "skipped")!.scenarios).toEqual([ID("2")]);
      expect(tests.find((t) => t.state === "failed")!.scenarios).toEqual([]);
    });
  }

  test("SCN-VER-018-1 a status that says the test did not run", () => {
    expect(parseJunit(suite('<testcase name="a" status="notrun"/><testcase name="b" status="disabled"></testcase><testcase name="c" status="run"/>')).map((t) => t.state)).toEqual(["skipped", "skipped", "passed"]);
  });

  test("SCN-VER-018-2 a report that breaks off, or another XML file", () => {
    p = new Project(null);
    const whole = suite('<testcase name="a"/><testcase name="b"><failure>x</failure></testcase>');
    p.write("whole.xml", whole);
    expect(readReport(p.root, "whole.xml").error).toBeNull();
    // no prefix of a report reads as a report
    for (let n = 0; n < whole.length; n++) {
      p.write("cut.xml", whole.slice(0, n));
      const r = readReport(p.root, "cut.xml");
      expect(r.error, whole.slice(0, n)).not.toBeNull();
      expect(r.tests).toEqual([]);
    }
    p.write("cov.xml", "<coverage/>");
    expect(readReport(p.root, "cov.xml").error).toContain("<coverage>");
    p.write("bad.xml", "<testsuites><testcase></testsuites></testcase>");
    expect(readReport(p.root, "bad.xml").error).not.toBeNull();
    expect(readReport(p.root, "none.xml").error).toBe("ENOENT");
  });

  test("SCN-VER-018-3 markup inside a comment, a CDATA section, and an escaped text", () => {
    const inner = '<testcase name="x"/>';
    const tests = parseJunit(suite(`<!-- ${inner} --><testcase name="a &lt;b&gt; &#65;" classname='c > d'><failure><![CDATA[${inner}</failure>]]> &lt;testcase name="y"/&gt;</failure></testcase>`));
    expect(tests).toEqual([{ name: "a <b> A", state: "failed", scenarios: [] }]);
  });

  test("SCN-VER-018-3 a skipped element outside a test, and output with its own markup, change no state", () => {
    expect(parseJunit(suite('<properties><skipped/></properties><testcase name="a"><system-out><skipped/></system-out></testcase>')).map((t) => t.state)).toEqual(["passed"]);
  });

  test("SCN-VER-018-4 a path outside the project is a config error", async () => {
    for (const v of ['["../out.xml"]', '["/tmp/out.xml"]', '["a/../../b.xml"]', '[""]', "5"]) {
      p = new Project();
      p.write("spec-ctx.toml", `[verify]\njunit = ${v}\n`);
      const r = await p.run("status");
      expect(r.code, v).toBe(2);
      expect(r.err).toContain("verify.junit");
      p.cleanup();
    }
  });

  test("SCN-VER-018-5 the globs find the reports, and skip node_modules and another checkout", () => {
    p = new Project(null);
    for (const f of ["out/a.xml", "out/deep/b.xml", "out/c.txt", "pkg/x/reports/d.xml", "node_modules/m/reports/e.xml", "top.xml"]) p.write(f, "");
    expect(reportFiles(p.root, ["out/*.xml"])).toEqual(["out/a.xml"]);
    expect(reportFiles(p.root, ["./out/**/*.xml", "out/a.xml"])).toEqual(["out/a.xml", "out/deep/b.xml"]);
    expect(reportFiles(p.root, ["**/reports/*.xml", "top.xml"])).toEqual(["pkg/x/reports/d.xml", "top.xml"]);
    expect(reportFiles(p.root, ["none/*.xml"])).toEqual([]);
    // a worktree has a .git file, and a nested clone has a .git folder
    p.write(".git/HEAD", "x");
    p.write(".claude/worktrees/w2/.git", "gitdir: x");
    p.write(".claude/worktrees/w2/reports/f.xml", "");
    expect(reportFiles(p.root, ["**/reports/*.xml"])).toEqual(["pkg/x/reports/d.xml"]);
  });
});

describe("scenario of a test", () => {
  test("SCN-VER-019-1 both forms of the ID", () => {
    expect(scenarioIds(`${ID("1")} valid code`)).toEqual([ID("1")]);
    expect(scenarioIds(`test_${ID("2").replaceAll("-", "_")}_expired`)).toEqual([ID("2")]);
    expect(scenarioIds(`test${ID("2").replaceAll("-", "_")}Expired`)).toEqual([ID("2")]);
    expect(scenarioIds(`${ID("1")} and ${ID("3")}`)).toEqual([ID("1"), ID("3")]);
    expect(scenarioIds("SC" + "N_UA-004_2")).toEqual([]);
  });

  test("SCN-VER-019-1 the name of a class counts", () => {
    const t = parseJunit(`<testsuites><testsuite name="${ID("1")}"><testsuite name="inner"><testcase name="a" classname="${ID("2")}"/></testsuite></testsuite><testsuite name="other"><testcase name="b"/></testsuite></testsuites>`);
    expect(t.map((x) => x.scenarios)).toEqual([[ID("2")], []]);
  });

  test("SCN-VER-019-5 a failed parent test of node, with a passed step", () => {
    p = new Project(null);
    p.write("a.test.mjs", `import { test } from "node:test";\ntest("${ID("1")} parent", async (t) => { await t.test("step", () => {}); throw new Error("no"); });\n`);
    const r = spawnSync("node", ["--test", "--test-reporter=junit", "a.test.mjs"], { cwd: p.root, env: cleanEnv(), encoding: "utf8" });
    expect(r.status).toBe(1);
    const tests = parseJunit(r.stdout);
    expect(tests.length).toBeGreaterThan(0);
    expect(tests.flatMap((t) => t.scenarios)).toEqual([]);
  });

  test("SCN-VER-019-2 a longer number is another scenario", () => {
    expect(scenarioIds(`${ID("12")} lockout`)).toEqual([ID("12")]);
    // four digits are no requirement number, and no shorter ID hides in them
    expect(scenarioIds("SC" + "N-UA-0041-1")).toEqual([]);
    expect(scenarioIds("X" + ID("1"))).toEqual([]);
  });

  test("SCN-VER-019-3 the worst state wins", () => {
    expect(worst(["passed", "skipped", "passed"])).toBe("skipped");
    expect(worst(["skipped", "failed", "passed"])).toBe("failed");
    expect(worst(["passed"])).toBe("passed");
  });

  test("SCN-VER-019-4 no test gives no state", () => {
    expect(worst([])).toBeNull();
  });
});
