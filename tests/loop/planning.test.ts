// Covers: REQ-LOOP-023, REQ-LOOP-024, REQ-LOOP-001, REQ-DIST-021, SCN-DIST-021-1, SCN-DIST-021-2, SCN-LOOP-023-3, SCN-LOOP-024-1, SCN-LOOP-024-2, SCN-LOOP-024-3
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { chmodSync, existsSync, rmSync } from "node:fs";
import { NO_ID_FIXTURE, Project } from "../helpers.ts";

// A change goes from nothing to complete planning in one temp copy of the no-ID fixture.
// A recording npx is first on the PATH. The default run starts nothing. A second run puts a marker script in SPECCTX_OPENSPEC.

let p: Project;
let pathBefore: string | undefined;
// the tasks cite no requirement, so check finds a fault and exits 1. The gate stops at its first failure and exits 1 too.
const CHECK_CODE = 1;
const GATE_CODE = 1;
const C = "chg";
const step = (path: string, art: string): string => `Write ${path} of ${C}, the ${art} artifact. See the plan action of specctx-run.`;

beforeEach(() => {
  delete process.env.SPECCTX_RERUN;
  p = new Project(NO_ID_FIXTURE);
  rmSync(p.path("openspec/changes/add-mfa"), { recursive: true });
  p.write("marker.sh", `#!/bin/sh\ntouch "${p.path("marker")}"\nexit 1\n`);
  chmodSync(p.path("marker.sh"), 0o755);
  // REQ-DIST-021 a recording npx. The default run must leave no record.
  p.write("bin/npx", `#!/bin/sh\necho "$@" >> "${p.path("npx.log")}"\nexit 1\n`);
  chmodSync(p.path("bin/npx"), 0o755);
  pathBefore = process.env.PATH;
  process.env.PATH = `${p.path("bin")}:${pathBefore ?? ""}`;
});
afterEach(() => {
  delete process.env.SPECCTX_OPENSPEC;
  if (pathBefore === undefined) delete process.env.PATH;
  else process.env.PATH = pathBefore;
  p.cleanup();
});

async function next(): Promise<Record<string, unknown>> {
  const r = await p.run("next", "--json");
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out) as Record<string, unknown>;
}

describe("planning from files", () => {
  test("SCN-LOOP-023-3 SCN-LOOP-024-1 a change goes from nothing to complete planning and no OpenSpec process starts", async () => {
    expect(await next()).toMatchObject({ action: "plan", command: "specctx new change <name>", state: "no_change" });
    const n = await p.run("new", "change", C);
    expect(n.code, n.err).toBe(0);
    expect(await next()).toMatchObject({ action: "plan", command: step("proposal.md", "proposal"), human: true, state: "planning" });
    p.write(`openspec/changes/${C}/proposal.md`, "## Why\n\nA reason.\n");
    // REQ-LOOP-042 one approval, and then no human until the tasks
    expect(await next()).toMatchObject({ action: "ask", human: true, state: "plan_stop" });
    expect((await p.run("handoff", "ask", "--change", C, "--plan", "proposal ready?")).code).toBe(0);
    expect((await p.run("handoff", "resolve", "1", "--approve", "yes")).code).toBe(0);
    expect(await next()).toMatchObject({ command: step("specs/<capability>/spec.md", "specs"), human: false, state: "planning" });
    p.write(`openspec/changes/${C}/specs/cap/spec.md`, "## ADDED Requirements\n");
    expect(await next()).toMatchObject({ command: step("design.md", "design"), state: "planning" });
    p.write(`openspec/changes/${C}/design.md`, "# Design\n");
    expect(await next()).toMatchObject({ command: step("tasks.md", "tasks"), state: "planning" });
    p.write(`openspec/changes/${C}/tasks.md`, "# Tasks\n\n## 1. Work\n\n- [ ] 1.1 Do it\n");
    // SCN-LOOP-024-3 complete planning goes on to the citation rule
    const last = await next();
    expect(last.state).toBe("citation_missing");
    expect((await p.run("check", "--strict")).code).toBe(CHECK_CODE);
    expect((await p.run("gate", "--strict")).code).toBe(GATE_CODE);
    expect(existsSync(p.path("marker"))).toBe(false);
    expect(existsSync(p.path("npx.log"))).toBe(false);
  });

  test("SCN-LOOP-024-2 a change that names another schema stops next", async () => {
    await p.run("new", "change", C);
    p.write(`openspec/changes/${C}/.openspec.yaml`, "schema: custom\ncreated: 2026-11-01\n");
    const o = await next();
    expect(o).toMatchObject({ action: "stop", state: "planning_unsupported", command: null });
    expect(o.reason).toContain("custom");
    expect(o.reason).toContain("spec-driven");
    expect(existsSync(p.path("marker"))).toBe(false);
  });

  test("SCN-LOOP-024-2 the config schema counts when the change has no metadata", async () => {
    await p.run("new", "change", C);
    rmSync(p.path(`openspec/changes/${C}/.openspec.yaml`));
    p.write("openspec/config.yaml", "schema: custom\n");
    expect(await next()).toMatchObject({ state: "planning_unsupported" });
  });

  test("SCN-DIST-021-1 init, new change, context, next, check, gate, and archive start no process by default", async () => {
    const o = await initToArchive(true);
    expect(o.gate).not.toContain("upstream");
    expect(existsSync(p.path("npx.log"))).toBe(false);
    expect(existsSync(p.path("marker"))).toBe(false);
  });

  test("SCN-DIST-021-2 the variable has no effect on any command but gate", async () => {
    process.env.SPECCTX_OPENSPEC = p.path("marker.sh");
    await initToArchive(false);
    expect(existsSync(p.path("marker"))).toBe(false);
    expect(existsSync(p.path("npx.log"))).toBe(false);
  });

  async function initToArchive(withGate: boolean): Promise<{ gate: string }> {
    expect((await p.run("init")).code).toBe(0);
    expect((await p.run("new", "change", "marked")).code).toBe(0);
    const dir = "openspec/changes/marked";
    p.write(`${dir}/proposal.md`, "## Why\n\nA reason that is long enough to read.\n\n## What Changes\n\n- one change\n");
    p.write(`${dir}/specs/fresh/spec.md`, "## ADDED Requirements\n\n### Requirement: REQ-FRESH-001 Fresh\nThe system SHALL be fresh.\n\n#### Scenario: SCN-FRESH-001-1 Fresh case\n- **WHEN** a\n- **THEN** b\n");
    p.write(`${dir}/design.md`, "# Design\n");
    p.write(`${dir}/tasks.md`, "# Tasks\n\n## 1. Work\n\n- [ ] 1.1 Do it. [REQ-FRESH-001] Verify: `true`\n");
    const c = await p.run("context", "marked/1.1");
    expect(c.code, c.err).toBe(0);
    expect(c.out).toContain("REQ-FRESH-001");
    await next();
    await p.run("check", "--strict");
    const g = withGate ? await p.run("gate", "--strict") : { out: "" };
    const a = await p.run("archive", "marked", "-y");
    expect(a.code, a.err).toBe(0);
    return { gate: g.out };
  }
});
