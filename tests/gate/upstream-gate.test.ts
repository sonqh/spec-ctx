// Covers: REQ-DIST-022, REQ-DIST-023, REQ-DIST-024, REQ-CLI-004, SCN-DIST-022-1, SCN-DIST-022-2, SCN-DIST-022-3, SCN-DIST-022-4, SCN-DIST-023-1, SCN-DIST-023-2, SCN-DIST-023-3, SCN-DIST-023-4, SCN-DIST-024-1, SCN-DIST-024-2, SCN-DIST-024-5
import { afterEach, describe, expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { Project } from "../helpers.ts";
import { agreeingReport, shim } from "./shim.ts";

let p: Project;
afterEach(() => {
  p?.cleanup();
  delete process.env.SPECCTX_OPENSPEC;
});

const key = (cmd: string): string => `[gate]\nopenspec = "${cmd}"\n`;
const lastLog = (): { ok: boolean; failed_step: string | null; steps: string[] } => {
  const lines = readFileSync(p.path(".ctx/gate-log.jsonl"), "utf8").trim().split("\n");
  return JSON.parse(lines[lines.length - 1] as string);
};
const LINK = "https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#report-a-bug";

describe("gate with the opt in upstream validate", () => {
  test("SCN-DIST-022-1 a passing shim prints upstream ok after validate and joins the log", async () => {
    p = new Project();
    const s = shim(p, "ok", { report: agreeingReport(p, true) });
    p.write("spec-ctx.toml", key(s.path));
    const r = await p.run("gate", "--strict");
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain("validate: ok (strict)\nupstream: ok\nspec-length: ok\n");
    expect(readFileSync(s.args, "utf8").trim()).toBe("validate --all --no-interactive --json --strict");
    const log = lastLog();
    expect(log.steps.slice(-3)).toEqual(["validate", "upstream", "spec-length"]);
  });

  test("SCN-DIST-022-2 plain gate passes no strict flag", async () => {
    p = new Project();
    const s = shim(p, "ok", { report: agreeingReport(p, false) });
    p.write("spec-ctx.toml", key(s.path));
    const r = await p.run("gate");
    expect(r.code, r.out).toBe(0);
    expect(readFileSync(s.args, "utf8").trim()).toBe("validate --all --no-interactive --json");
  });

  test("SCN-DIST-022-3 SCN-DIST-023-1 a failing shim lists the item and the issue, and the verdicts differ", async () => {
    p = new Project();
    const s = shim(p, "fail", {
      exit: 1,
      report: agreeingReport(p, true, (items) => {
        const c = items.find((i) => i.type === "change");
        if (!c) throw new Error("the fixture has no change");
        c.valid = false;
        c.issues = [{ level: "ERROR", path: "proposal", message: "upstream says no" }];
      }),
    });
    p.write("spec-ctx.toml", key(s.path));
    const r = await p.run("gate", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain("upstream: fail\nchange/001-x\n");
    expect(r.out).toContain("upstream says no");
    expect(r.out).toContain("upstream: differs from native on change/001-x\n");
    expect(r.out).toContain("This is a spec-ctx bug");
    expect(r.out).toContain(LINK);
    expect(r.out).not.toContain("spec-length:");
    const log = lastLog();
    expect(log.ok).toBe(false);
    expect(log.failed_step).toBe("upstream");
  });

  test("SCN-DIST-023-2 a native failure stops the gate before upstream and the shim never runs", async () => {
    p = new Project();
    p.write("openspec/specs/gamma/spec.md", "# gamma\n\n## Purpose\n\n## Requirements\n");
    const s = shim(p, "never", { report: "{}" });
    p.write("spec-ctx.toml", key(s.path));
    const r = await p.run("gate", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain("check: fail");
    expect(r.out).not.toContain("upstream");
    expect(existsSync(s.args)).toBe(false);
    expect(lastLog().failed_step).toBe("check");
  });

  test("SCN-DIST-023-3 both sides mark the same item invalid, so no differs line", async () => {
    p = new Project();
    p.append("openspec/specs/alpha/spec.md", "\n### Requirement: REQ-AAA-003 Bare\nThe tool does it.\n\n#### Scenario: SCN-AAA-003-1 Bare\n- **WHEN** a\n- **THEN** b\n");
    expect((await p.run("build")).code).toBe(0);
    expect((await p.run("baseline", "write")).code).toBe(0);
    const s = shim(p, "agree", { exit: 1, report: agreeingReport(p, true) });
    p.write("spec-ctx.toml", key(s.path));
    const r = await p.run("gate", "--strict");
    expect(r.out).toContain("validate: ok (strict)");
    expect(r.out).toContain("upstream: fail\nspec/alpha\n");
    expect(r.out).not.toContain("differs");
    expect(r.code).toBe(1);
  });

  test("SCN-DIST-023-4 a shim with no JSON and exit 0 fails with no JSON report", async () => {
    p = new Project();
    const s = shim(p, "quiet", {});
    p.write("spec-ctx.toml", key(s.path));
    const r = await p.run("gate", "--strict");
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain("upstream: fail\nno JSON report\n");
    expect(r.out).not.toContain("differs");
    expect(lastLog().failed_step).toBe("upstream");
  });

  test("SCN-DIST-023-4 a command like echo cannot pass", async () => {
    p = new Project();
    p.write("spec-ctx.toml", key("echo"));
    const r = await p.run("gate", "--strict");
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain("no JSON report");
  });

  test("SCN-DIST-022-4 the variable wins over the key", async () => {
    p = new Project();
    const a = shim(p, "a", { report: agreeingReport(p, true) });
    const b = shim(p, "b", { report: agreeingReport(p, true) });
    p.write("spec-ctx.toml", key(a.path));
    process.env.SPECCTX_OPENSPEC = b.path;
    const r = await p.run("gate", "--strict");
    expect(r.code, r.out).toBe(0);
    expect(existsSync(b.args)).toBe(true);
    expect(existsSync(a.args)).toBe(false);
  });

  test("SCN-DIST-024-5 an empty key and a set but empty variable start no process", async () => {
    p = new Project();
    const s = shim(p, "off", { report: agreeingReport(p, true) });
    p.write("spec-ctx.toml", key(""));
    const none = await p.run("gate", "--strict");
    expect(none.out).not.toContain("upstream");
    p.write("spec-ctx.toml", key(s.path));
    process.env.SPECCTX_OPENSPEC = "";
    const empty = await p.run("gate", "--strict");
    expect(empty.code, empty.out).toBe(0);
    expect(empty.out).not.toContain("upstream");
    expect(existsSync(s.args)).toBe(false);
    expect(lastLog().steps).not.toContain("upstream");
  });

  test("SCN-DIST-024-1 a command that is not found names the key", async () => {
    p = new Project();
    p.write("spec-ctx.toml", key("/nonexistent/cmd"));
    const r = await p.run("gate", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain("upstream: fail\n");
    // dash prints `not found`, the sh of macOS prints `No such file or directory`
    expect(r.out).toMatch(/not found|No such file or directory/);
    expect(r.out).toContain("[gate] openspec");
  });

  test("SCN-DIST-024-2 a failing variable names the variable and prints the message", async () => {
    p = new Project();
    const s = shim(p, "bad", { stderr: "boom message", exit: 3 });
    process.env.SPECCTX_OPENSPEC = s.path;
    const r = await p.run("gate", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain("upstream: fail\nboom message\n");
    expect(r.out).toContain("SPECCTX_OPENSPEC");
  });
});
