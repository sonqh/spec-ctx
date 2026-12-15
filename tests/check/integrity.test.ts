// Covers: REQ-CHK-003, REQ-CHK-026, SCN-CHK-003-3, SCN-CHK-003-5, SCN-CHK-026-1, SCN-CHK-026-2, SCN-CHK-026-3, SCN-CHK-026-4, SCN-CHK-026-5, SCN-CHK-026-6, SCN-CHK-026-7
import { rmSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const TASKS = "openspec/changes/002-t/tasks.md";
const EV = ".ctx/evidence/002/2.1.json";

async function setup(verify = "`node -e 0`"): Promise<Project> {
  const pr = new Project();
  pr.write("openspec/changes/002-t/.openspec.yaml", "schema: spec-driven\nskip_specs: true\n");
  pr.write(TASKS, `# Tasks\n\n- [ ] 2.1 Do \`src/a.ts\` and \`src/old.ts\`. [REQ-AAA-001] Verify: ${verify}\n- [ ] 2.2 Two. [REQ-AAA-002] Verify: \`node -e 0\`\n`);
  pr.write("src/old.ts", "export const old = 1;\n");
  expect((await pr.run("task", "done", "002/2.1")).code).toBe(0);
  return pr;
}

const edit = (pr: Project, f: (ev: Record<string, unknown>) => unknown): void => {
  pr.write(EV, JSON.stringify(f(JSON.parse(pr.read(EV)) as Record<string, unknown>), null, 2) + "\n");
};

describe("stale-evidence is a warning (089/D1)", () => {
  test("SCN-CHK-003-3 a changed file warns and exits 0", async () => {
    p = await setup();
    p.append("src/a.ts", "export const b = 2;\n");
    const r = await p.run("check", "--strict");
    expect(r.code).toBe(0);
    expect(r.out).toContain("warning: stale-evidence 002/2.1 src/a.ts");
    expect(r.out).toMatch(/stale-evidence  \d  Run specctx task reverify <change>/);
  });

  test("SCN-CHK-003-5 a null digest matches an absent file, and the file coming back is stale", async () => {
    p = await setup();
    rmSync(p.path("src/old.ts"));
    edit(p, (ev) => ({ ...ev, files: { ...(ev.files as object), "src/old.ts": null } }));
    let r = await p.run("check", "--strict");
    expect(r.out).not.toContain("stale-evidence 002/2.1 src/old.ts");
    p.write("src/old.ts", "export const old = 2;\n");
    r = await p.run("check", "--strict");
    expect(r.out).toContain("warning: stale-evidence 002/2.1 src/old.ts");
  });
});

describe("evidence-invalid (REQ-CHK-026)", () => {
  const invalid = async (f: (ev: Record<string, unknown>) => unknown): Promise<void> => {
    p = await setup();
    edit(p, f);
    const r = await p.run("check", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain(`${EV}:1  evidence-invalid  002/2.1`);
    expect(r.out).not.toContain("stale-evidence 002/2.1");
  };

  test("SCN-CHK-026-1 a failed exit", () => invalid((ev) => ({ ...ev, verify: { ...(ev.verify as object), exit: 1 } })));
  test("SCN-CHK-026-2 an empty object", () => invalid(() => ({})));
  test("SCN-CHK-026-2 a file that is not JSON", async () => {
    p = await setup();
    p.write(EV, "{ not json");
    const r = await p.run("check", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain(`${EV}:1  evidence-invalid  002/2.1`);
    expect(r.out).not.toContain("stale-evidence");
  });
  test("SCN-CHK-026-3 files as a list", () => invalid((ev) => ({ ...ev, files: ["src/a.ts"] })));
  test("SCN-CHK-026-3 a digest that is not 64 hex characters", () => invalid((ev) => ({ ...ev, files: { "src/a.ts": "abc" } })));
  test("REQ-CHK-026 a null command", () => invalid((ev) => ({ ...ev, verify: { ...(ev.verify as object), command: null } })));
  test("REQ-CHK-026 a bad time", () => invalid((ev) => ({ ...ev, at: "yesterday" })));
  test("REQ-CHK-026 a bad verified_at", () => invalid((ev) => ({ ...ev, verified_at: 5 })));
  test("REQ-CHK-026 another task ID", () => invalid((ev) => ({ ...ev, task: "002/2.2" })));
  test("SCN-CHK-026-6 no kind", () => invalid((ev) => ({ ...ev, kind: undefined })));
  test("SCN-CHK-026-6 an unknown kind", () => invalid((ev) => ({ ...ev, kind: "other" })));
});

describe("verify-drift (REQ-CHK-026)", () => {
  test("SCN-CHK-026-4 a new command with unchanged files", async () => {
    p = await setup();
    p.write(TASKS, p.read(TASKS).replace("2.1 Do `src/a.ts` and `src/old.ts`. [REQ-AAA-001] Verify: `node -e 0`", "2.1 Do `src/a.ts` and `src/old.ts`. [REQ-AAA-001] Verify: `node -e 1`"));
    const r = await p.run("check", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain(`${EV}:1  verify-drift  002/2.1 tasks.md has node -e 1, evidence has node -e 0`);
  });

  test("SCN-CHK-026-4 another cwd", async () => {
    p = await setup();
    p.write(TASKS, p.read(TASKS).replace("Verify: `node -e 0`\n- [ ] 2.2", "Verify: `cwd=src node -e 0`\n- [ ] 2.2"));
    const r = await p.run("check", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain("verify-drift  002/2.1 tasks.md has node -e 0 (cwd src), evidence has node -e 0");
  });

  test("SCN-CHK-026-7 a manual record for a task line with a Verify command", async () => {
    p = await setup();
    edit(p, (ev) => ({ ...ev, kind: "manual", verify: { command: null, exit: null, stderr_tail: "", stdout_sha256: null } }));
    const r = await p.run("check", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain("verify-drift  002/2.1 tasks.md has node -e 0, evidence is manual");
    p.write(TASKS, p.read(TASKS).replace("Verify: `node -e 0`\n- [ ] 2.2", "Verify: `cwd=src node -e 0`\n- [ ] 2.2"));
    expect((await p.run("check", "--strict")).out).toContain("tasks.md has node -e 0 (cwd src), evidence is manual");
  });

  test("SCN-CHK-026-5 evidence of 0.7.3 with no cwd, verified_at, or reopens stays valid", async () => {
    p = await setup();
    edit(p, (ev) => {
      const { cwd: _c, verified_at: _v, reopens: _r, ...rest } = ev;
      return rest;
    });
    const r = await p.run("check", "--strict");
    expect(r.out).not.toContain("evidence-invalid");
    expect(r.out).not.toContain("verify-drift");
  });
});
