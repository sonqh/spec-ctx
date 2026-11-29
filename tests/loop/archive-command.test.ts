// Covers: REQ-LOOP-022, REQ-CLI-007, REQ-CLI-010, SCN-LOOP-022-1, SCN-CLI-007-6
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { OPENSPEC_STUB, Project } from "../helpers.ts";

let p: Project | undefined;
beforeEach(() => {
  process.env.SPECCTX_OPENSPEC = OPENSPEC_STUB;
  delete process.env.SPECCTX_RERUN;
});
afterEach(() => {
  delete process.env.SPECCTX_OPENSPEC;
  p?.cleanup();
  p = undefined;
});

const last = (s: string): string => s.trimEnd().split("\n").at(-1)!;

describe("the archive command of next", () => {
  test("SCN-LOOP-022-1 next and status print the native command with the run prefix", async () => {
    p = new Project();
    p.write("spec-ctx.toml", '[cli]\nrun = "node dist/cli.js"\n\n[loop]\narchive = "auto"\n');
    p.write("openspec/changes/001-x/tasks.md", "# Tasks\n\n## 1. Group\n\n- [ ] 1.1 A. [REQ-AAA-001] Verify: `test -d openspec`\n");
    const d = await p.run("task", "done", "001/1.1");
    expect(d.code, d.err).toBe(0);
    p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: "9999-12-31T00:00:00.000Z", ok: true, strict: true }) + "\n");
    const n = await p.run("next", "--json");
    const j = JSON.parse(n.out) as { action: string; command: string; human: boolean };
    expect(j).toMatchObject({ action: "archive", command: "node dist/cli.js archive 001-x -y", human: false });
    expect(last((await p.run("status")).out)).toBe("next: node dist/cli.js archive 001-x -y");
    expect(n.out).not.toContain(OPENSPEC_STUB);
  });

  test("the command does not name the OpenSpec command or SPECCTX_OPENSPEC", async () => {
    p = new Project();
    p.write("spec-ctx.toml", '[gate]\nopenspec = "npx -y @fission-ai/openspec@9.9.9"\n\n[loop]\narchive = "auto"\n');
    p.write("openspec/changes/001-x/tasks.md", "# Tasks\n\n## 1. Group\n\n- [ ] 1.1 A. [REQ-AAA-001] Verify: `test -d openspec`\n");
    expect((await p.run("task", "done", "001/1.1")).code).toBe(0);
    p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: "9999-12-31T00:00:00.000Z", ok: true, strict: true }) + "\n");
    const j = JSON.parse((await p.run("next", "--json")).out) as { command: string };
    expect(j.command).toBe("specctx archive 001-x -y");
  });
});
