// Covers: REQ-CHK-027, REQ-CHK-028, SCN-CHK-027-1, SCN-CHK-027-2, SCN-CHK-027-3, SCN-CHK-027-4, SCN-CHK-028-1, SCN-CHK-028-2, SCN-CHK-028-3
import { rmSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { COVERS, Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const REQ = "REQ-SEA-001";
const BLOCK = `### Requirement: ${REQ} Search\nThe tool SHALL search.\n\n#### Scenario: SCN-SEA-001-1 A word\n- **WHEN** a word\n- **THEN** a hit\n`;

function make(): Project {
  p = new Project(null);
  p.write("spec-ctx.toml", "");
  p.write("openspec/config.yaml", "schema: spec-driven\n");
  p.write("openspec/specs/search/spec.md", `# search Specification\n\n## Purpose\nThe search of the tool finds a word in the text of each file.\n\n## Requirements\n\n${BLOCK}`);
  p.write("tests/search.test.ts", `// ${COVERS}${REQ}, SCN-SEA-001-1\n`);
  return p;
}

const task = (num: string, path: string, box = " "): string => `- [${box}] ${num} Edit \`${path}\` [${REQ}] Verify: \`npm test\``;
const group = (n: number, after: string | null, ...tasks: string[]): string => [`## ${n}. Lane ${n}`, "", ...(after === null ? [] : [`After: ${after}`, ""]), ...tasks, ""].join("\n");

/** A change with a plan. `delta` makes it modify the requirement. */
function change(name: string, delta: boolean, ...groups: string[]): void {
  const dir = `openspec/changes/${name}`;
  p.write(`${dir}/tasks.md`, groups.join("\n"));
  if (delta) p.write(`${dir}/specs/search/spec.md`, `## MODIFIED Requirements\n\n${BLOCK}`);
  else p.write(`${dir}/.openspec.yaml`, "schema: spec-driven\nskip_specs: true\n");
}

interface Out {
  findings: { file: string; line: number; rule: string; id: string; detail?: string }[];
  warnings: string[];
}
async function check(...flags: string[]): Promise<Out & { code: number }> {
  const r = await p.run("check", ...flags, "--json");
  return { code: r.code, ...(JSON.parse(r.out) as Out) };
}
const lanesOf = (o: Out, rule: string): string[] => o.warnings.filter((w) => w.startsWith(`${rule} `));
const TASKS = "openspec/changes/002-b/tasks.md";

describe("bad-after", () => {
  test("SCN-CHK-027-1 an unknown group", async () => {
    make();
    change("002-b", false, group(1, null, task("1.1", "src/a.ts")), group(2, "7", task("2.1", "src/b.ts")));
    for (const flags of [[], ["--strict"]]) {
      const r = await check(...flags);
      expect(r.code).toBe(1);
      expect(r.findings).toEqual([{ file: TASKS, line: 7, rule: "bad-after", id: "7" }]);
    }
    const human = await p.run("check");
    expect(human.out).toContain(`${TASKS}:7  bad-after  7\n`);
  });

  test("an unknown group of another change here, and an unknown group of an archived change", async () => {
    make();
    change("001-a", false, group(1, null, task("1.1", "src/a.ts")));
    p.write("openspec/changes/archive/2026-01-01-004-d/tasks.md", group(1, null, task("1.1", "src/d.ts", "x")));
    change("002-b", false, group(1, "001/1, 004/9, 004", task("1.1", "src/b.ts")), group(2, "001/3", task("2.1", "src/c.ts")));
    const r = await check();
    expect(r.findings.map((f) => [f.rule, f.id])).toEqual([["bad-after", "001/3"]]);
    expect(r.warnings).toEqual([]);
  });

  test("a line in another form or place", async () => {
    make();
    change("002-b", false, group(1, "1 and 2", task("1.1", "src/a.ts")), `${group(2, "1", task("2.1", "src/b.ts"))}After: 1\n`);
    const r = await check();
    expect(r.code).toBe(1);
    expect(r.findings.map((f) => [f.line, f.rule, f.id])).toEqual([[3, "bad-after", "After: 1 and 2"], [12, "bad-after", "After: 1"]]);
  });

  test("SCN-CHK-027-2 a cycle names both lanes", async () => {
    make();
    change("002-b", false, group(1, "003/1", task("1.1", "src/a.ts")));
    change("003-c", false, group(1, "002/1", task("1.1", "src/c.ts")));
    const r = await check();
    expect(r.code).toBe(1);
    expect(r.findings).toEqual([{ file: TASKS, line: 3, rule: "bad-after", id: "003/1", detail: "cycle 002/1 -> 003/1 -> 002/1" }]);
  });

  test("a cycle through the default order, and a lane that waits for its own change", async () => {
    make();
    change("002-b", false, group(1, "2", task("1.1", "src/a.ts")), group(2, null, task("2.1", "src/b.ts")));
    change("003-c", false, group(1, "003", task("1.1", "src/c.ts")));
    const r = await check();
    expect(r.findings.map((f) => [f.file, f.id, f.detail])).toEqual([
      [TASKS, "2", "cycle 002/1 -> 002/2 -> 002/1"],
      ["openspec/changes/003-c/tasks.md", "003", "cycle 003/1 -> 003/1"],
    ]);
  });

  test("SCN-CHK-027-3 no line gives no finding", async () => {
    make();
    change("002-b", false, group(1, null, task("1.1", "src/a.ts")), group(2, null, task("2.1", "src/a.ts")));
    change("003-c", false, group(1, null, task("1.1", "src/a.ts")));
    expect((await p.run("check", "--strict")).out).toBe("0 findings\n");
    expect((await p.run("check")).out).toBe("0 findings\n");
  });

  test("SCN-CHK-027-4 a change on another branch", async () => {
    make();
    change("002-b", false, group(1, "001/2", task("1.1", "src/a.ts")));
    for (const flags of [[], ["--strict"]]) {
      const r = await check(...flags);
      expect(r.code).toBe(0);
      expect(r.findings).toEqual([]);
      expect(r.warnings).toEqual([`unseen-after 001/2 ${TASKS}:3`]);
    }
    const human = await p.run("check");
    expect(human.out).toContain("1 finding in 1 file (0 hard, 1 advisory)\n");
    const lanes = JSON.parse((await p.run("lanes", "--json")).out) as { state: string }[];
    expect(lanes.map((l) => l.state)).toEqual(["waiting"]);
  });
});

describe("overlap before the build", () => {
  const free = (second = " ", third = " "): void =>
    change("002-b", false, group(1, null, task("1.1", "src/x.ts")), group(2, "1", task("2.1", "src/a.ts", second)), group(3, "1", task("3.1", "src/a.ts", third)));

  test("SCN-CHK-028-1 one file in two free lanes", async () => {
    make();
    free();
    const r = await check("--strict");
    expect(r.code).toBe(0);
    expect(r.warnings).toEqual([`lane-overlap 002/2,002/3 ${TASKS}:15 share src/a.ts`]);
    const human = await p.run("check", "--strict");
    expect(human.code).toBe(0);
    expect(human.out).toContain("1 finding in 1 file (0 hard, 1 advisory)\n");
    expect((await check()).warnings).toEqual([]);
  });

  test("an order between the lanes, or a lane that names no path, gives no finding", async () => {
    make();
    change("002-b", false, group(1, null, task("1.1", "src/a.ts")), group(2, "1", task("2.1", "src/b.ts")), group(3, "2", task("3.1", "src/a.ts")), `## 4. Lane 4\n\nAfter: none\n\n- [ ] 4.1 Think [${REQ}] Verify: \`npm test\`\n`);
    expect((await check("--strict")).warnings).toEqual([]);
  });

  test("SCN-CHK-028-2 one requirement in two changes", async () => {
    make();
    change("002-b", true, group(1, null, task("1.1", "src/a.ts")));
    change("003-c", true, group(1, null, task("1.1", "src/c.ts")));
    const file = "openspec/changes/003-c/specs/search/spec.md";
    const r = await check("--strict");
    expect(r.warnings).toEqual([`shared-req ${REQ} ${file}:3 002-b 003-c`]);
    const human = await p.run("check", "--strict");
    expect(human.out).toContain("shared-req  1  ");
    change("003-c", true, group(1, "002", task("1.1", "src/c.ts")));
    expect((await check("--strict")).warnings).toEqual([]);
  });

  test("REQ-CHK-028 one requirement of a capability with the name archive in two changes", async () => {
    make();
    p.write("openspec/specs/archive/spec.md", p.read("openspec/specs/search/spec.md"));
    rmSync(p.path("openspec/specs/search"), { recursive: true });
    for (const [name, path] of [["002-b", "src/a.ts"], ["003-c", "src/c.ts"]] as const) {
      change(name, false, group(1, null, task("1.1", path)));
      p.write(`openspec/changes/${name}/.openspec.yaml`, "schema: spec-driven\n");
      p.write(`openspec/changes/${name}/specs/archive/spec.md`, `## MODIFIED Requirements\n\n${BLOCK}`);
    }
    expect((await check("--strict")).warnings).toEqual([`shared-req ${REQ} openspec/changes/003-c/specs/archive/spec.md:3 002-b 003-c`]);
  });

  test("an order for only one lane of the later change is no order between the changes", async () => {
    make();
    change("002-b", true, group(1, null, task("1.1", "src/a.ts")));
    change("003-c", true, group(1, null, task("1.1", "src/c.ts")), group(2, "002/1", task("2.1", "src/d.ts")));
    expect(lanesOf(await check("--strict"), "shared-req")).toHaveLength(1);
    change("003-c", true, group(1, "002/1", task("1.1", "src/c.ts")), group(2, null, task("2.1", "src/d.ts")));
    expect(lanesOf(await check("--strict"), "shared-req")).toEqual([]);
  });

  test("REQ-CHK-028 the hint keeps the order of the groups in the later change", async () => {
    make();
    change("002-b", true, group(1, null, task("1.1", "src/a.ts")));
    const later = (first: string | null, second: string | null, third: string): void =>
      change("003-c", true, group(1, first, task("1.1", "src/table.ts")), group(2, second, task("2.1", "src/table.ts")), group(3, third, task("3.1", "src/docs.ts")));
    later(null, null, "none");
    expect((await p.run("check", "--strict")).out).toContain("shared-req  1  Add After: <first change> under the first group heading of the later change, and in place of each After: none.\n");
    later("002", null, "002");
    expect((await check("--strict")).warnings).toEqual([]);
    // a line under each heading takes the place of the default order, so groups 1 and 2 have no order
    later("002", "002", "002");
    expect(lanesOf(await check("--strict"), "lane-overlap")).toHaveLength(1);
  });

  test("SCN-CHK-028-3 a closed lane gives no finding", async () => {
    make();
    free("x");
    expect(lanesOf(await check("--strict"), "lane-overlap")).toEqual([]);
    free(" ", "x");
    expect(lanesOf(await check("--strict"), "lane-overlap")).toEqual([]);
  });
});
