// Covers: REQ-CHK-013
import { afterEach, describe, expect, test } from "vitest";
import { namedTestFiles, verifyTokens } from "../../src/check/oracle.ts";
import { Project, type Run } from "../helpers.ts";

const TASKS = "openspec/changes/001-x/tasks.md";
const HINT = "Run a test file with a Covers tag for a cited REQ, or cite the REQ that the test covers.";
let p: Project;
afterEach(() => p?.cleanup());

async function check(...flags: string[]): Promise<Run> {
  await p.build();
  return p.run("check", ...flags);
}
const task = (n: string, verify: string, box = "x"): string => `- [${box}] 1.${n} Do it. [REQ-AAA-001] Verify: ${verify}\n`;
const misses = (out: string): string[] => [...out.matchAll(/:(\d+)  verify-misses-req  (\S+)/g)].map((m) => `${m[2]}@${m[1]}`);

// built at run time, so the scan of this repo reads no tag here
const tag = (id: string): string => `// ${"Cov"}ers: ${id}\n`;

/** tests/a.test.ts covers REQ-AAA-001. tests/b.test.ts covers REQ-BBB-001 only. */
function project(): Project {
  const pr = new Project();
  pr.write("tests/a.test.ts", tag("REQ-AAA-001"));
  pr.write("tests/b.test.ts", tag("REQ-BBB-001"));
  return pr;
}

describe("token match", () => {
  test("cwd joins and normalizes, quotes and flags drop", () => {
    expect(verifyTokens("bun test 'tests/a.test.ts' --bail", undefined)).toEqual(["tests/a.test.ts"]);
    expect(verifyTokens("bun test . ../x", "pkg")).toEqual(["pkg", "x"]);
    expect(verifyTokens("bun test ../x /abs/y.ts", undefined)).toEqual([]);
    // a bare word names no folder, and a quoted name with spaces is one token that names nothing
    expect(verifyTokens('npm test -- -t "a test name" test', undefined)).toEqual([]);
    expect(verifyTokens("vitest run tests/a.test.ts:12 tests/", undefined)).toEqual(["tests/a.test.ts", "tests"]);
    expect(verifyTokens("bun test .", undefined)).toContain(".");
    const files = ["tests/a.test.ts", "tests/sub/c.test.ts", "pkg/tests/d.test.ts"];
    expect(namedTestFiles(["tests"], files)).toEqual(["tests/a.test.ts", "tests/sub/c.test.ts"]);
    expect(namedTestFiles(["tests/*.test.ts"], files)).toEqual(["tests/a.test.ts"]);
    expect(namedTestFiles(["pkg"], files)).toEqual(["pkg/tests/d.test.ts"]);
    expect(namedTestFiles(["tes"], files)).toEqual([]);
  });
});

describe("verify-misses-req rule", () => {
  test("SCN-CHK-013-1 a test of another requirement fires in strict mode", async () => {
    p = project();
    p.append(TASKS, task("3", "`bun test tests/b.test.ts`"));
    const r = await check("--strict");
    expect(r.code, r.out).toBe(1);
    expect(misses(r.out)).toEqual(["001/1.3@7"]);
    expect(r.out).toContain(`${TASKS}:7  verify-misses-req  001/1.3  REQ-AAA-001\n`);
  });

  test("SCN-CHK-013-2 a folder, a glob, or a cwd reaches the covering test", async () => {
    p = project();
    p.append(TASKS, task("3", "`bun test tests/`") + task("4", "`bun test tests/*.test.ts`") + task("5", "`cwd=tests bun test a.test.ts`") + task("6", "`cwd=tests bun test .`"));
    const r = await check("--strict");
    expect(misses(r.out)).toEqual([]);
  });

  test("SCN-CHK-013-3 an open task waits, and plain check warns", async () => {
    p = project();
    p.append(TASKS, task("3", "`bun test tests/b.test.ts`", " "));
    expect(misses((await check("--strict")).out)).toEqual([]);
    p.write(TASKS, p.read(TASKS).replace("- [ ] 1.3", "- [x] 1.3"));
    const r = await check();
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain(`warning: verify-misses-req 001/1.3 ${TASKS}:7\n`);
    expect(r.out).toContain(`verify-misses-req  1  ${HINT}`);
  });

  test("SCN-CHK-013-4 the baseline holds legacy debt, and the hint prints", async () => {
    p = project();
    p.append(TASKS, task("3", "`bun test tests/b.test.ts`"));
    await p.build();
    expect((await p.run("baseline", "write")).code).toBe(0);
    expect(JSON.parse(p.read(".ctx/baseline.json"))).toContain("verify-misses-req 001/1.3");
    p.append(TASKS, task("4", "`bun test tests/b.test.ts`"));
    const r = await check("--strict");
    expect(misses(r.out)).toEqual(["001/1.4@8"]);
    expect(r.out).toMatch(/baselined: [1-9]/);
    expect(r.out).toContain(HINT);
  });

  test("SCN-CHK-013-5 no test file named, or no Covers line at all", async () => {
    p = project();
    // a test/ folder whose file covers another REQ: the word test of npm test must not name it
    p.write("test/x.test.ts", tag("REQ-BBB-001"));
    p.append(TASKS, task("3", "`npm test`") + task("4", "`node dist/cli.js lint tells README.md`") + task("5", "`true`"));
    expect(misses((await check("--strict")).out)).toEqual([]);
    p.cleanup();
    p = new Project();
    p.write("tests/a.cases.ts", "// no tag\n");
    p.write("tests/b.test.ts", "export {};\n");
    p.append(TASKS, task("3", "`bun test tests`"));
    expect(misses((await check("--strict")).out)).toEqual([]);
  });
});
