// Covers: REQ-DIST-022, REQ-DIST-023, REQ-DIST-024, SCN-DIST-022-4, SCN-DIST-023-3, SCN-DIST-023-4, SCN-DIST-024-1, SCN-DIST-024-2, SCN-DIST-024-5, SCN-DIST-024-6
import { afterEach, describe, expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { compareVerdicts, parseReport, resolveUpstream, runUpstream, upstreamStep } from "../../src/cli/upstream.ts";
import { Project } from "../helpers.ts";
import { agreeingReport, shim } from "./shim.ts";

let p: Project;
afterEach(() => p?.cleanup());

const item = (type: string, id: string, valid: boolean) => ({ id, type, valid, issues: [] });

describe("resolveUpstream", () => {
  test("SCN-DIST-022-4 the variable wins over the key", () => {
    expect(resolveUpstream("a", { SPECCTX_OPENSPEC: "b" })).toEqual({ command: "b", source: "SPECCTX_OPENSPEC" });
    expect(resolveUpstream("a", {})).toEqual({ command: "a", source: "[gate] openspec" });
  });

  test("SCN-DIST-024-5 an empty key is off and a set but empty variable is off", () => {
    expect(resolveUpstream("", {})).toBeNull();
    expect(resolveUpstream("  ", {})).toBeNull();
    expect(resolveUpstream("a", { SPECCTX_OPENSPEC: "" })).toBeNull();
    expect(resolveUpstream("", { SPECCTX_OPENSPEC: "b" })?.command).toBe("b");
  });
});

describe("parseReport", () => {
  test("SCN-DIST-024-2 the JSON is read from the first brace, after a banner line", () => {
    const json = JSON.stringify({ items: [item("spec", "a", true)], summary: {}, version: "2.2.0" });
    expect(parseReport(`npm notice banner\n${json}\n`)).toEqual([{ id: "a", type: "spec", valid: true, issues: [] }]);
  });

  test("SCN-DIST-023-4 text without a report gives null", () => {
    expect(parseReport("")).toBeNull();
    expect(parseReport("no json here")).toBeNull();
    expect(parseReport("{ not json")).toBeNull();
    expect(parseReport('{"summary":{}}')).toBeNull();
  });
});

describe("compareVerdicts", () => {
  const native = [item("spec", "a", true), item("change", "c", false)] as never;
  test("SCN-DIST-023-3 equal verdicts give no difference", () => {
    expect(compareVerdicts(native, [item("spec", "a", true), item("change", "c", false)])).toEqual([]);
  });

  test("SCN-DIST-023-1 a differing verdict and a one sided item are differences", () => {
    expect(compareVerdicts(native, [item("spec", "a", false), item("change", "c", false), item("spec", "z", true)])).toEqual([
      { type: "spec", id: "a" },
      { type: "spec", id: "z" },
    ]);
    expect(compareVerdicts(native, [item("spec", "a", true)])).toEqual([{ type: "change", id: "c" }]);
  });

  test("an item of another type takes no part in the comparison", () => {
    expect(compareVerdicts(native, [item("spec", "a", true), item("change", "c", false), item("config", "x", false)])).toEqual([]);
  });
});

describe("runUpstream", () => {
  test("SCN-DIST-022-1 the shim gets the arguments, and strict adds the flag", () => {
    p = new Project();
    const s = shim(p, "ok", { report: agreeingReport(p, true) });
    const r = runUpstream(p.root, s.path, true);
    expect(r.kind).toBe("report");
    expect(readFileSync(s.args, "utf8").trim()).toBe("validate --all --no-interactive --json --strict");
    runUpstream(p.root, s.path, false);
    expect(readFileSync(s.args, "utf8").trim()).toBe("validate --all --no-interactive --json");
  });

  test("SCN-DIST-024-2 a banner line before the report does not hide it", () => {
    p = new Project();
    const s = shim(p, "banner", { banner: "npm notice hello", report: agreeingReport(p, false) });
    const r = runUpstream(p.root, s.path, false);
    expect(r.kind === "report" && r.items?.length).toBeGreaterThan(0);
  });

  test("SCN-DIST-024-1 exit 127 is a start failure with the shell line", () => {
    p = new Project();
    const r = runUpstream(p.root, "/nonexistent/cmd", false);
    expect(r.kind).toBe("start-failure");
    // dash prints `not found`, the sh of macOS prints `No such file or directory`
    expect(r.kind === "start-failure" && r.message).toMatch(/not found|No such file or directory/);
  });

  test("SCN-DIST-024-2 a failure with no report is a start failure with the first error line", () => {
    p = new Project();
    const s = shim(p, "bad", { stderr: "boom message", exit: 3 });
    const r = runUpstream(p.root, s.path, false);
    expect(r).toEqual({ kind: "start-failure", message: "boom message" });
  });

  test("SCN-DIST-023-4 exit 0 with no report is a start failure", () => {
    p = new Project();
    const s = shim(p, "quiet", {});
    expect(runUpstream(p.root, s.path, false)).toEqual({ kind: "start-failure", message: "no JSON report" });
  });

  test("SCN-DIST-024-2 the first error line is the status message of the JSON on stdout", () => {
    p = new Project();
    const s = shim(p, "status", { report: JSON.stringify({ status: [{ message: "Unknown command\nsecond" }] }), exit: 1 });
    expect(runUpstream(p.root, s.path, false)).toEqual({ kind: "start-failure", message: "Unknown command" });
  });

  test("SCN-DIST-024-6 a command that runs past the limit is a start failure that says timed out", () => {
    p = new Project();
    const s = shim(p, "slow", { pre: "exec sleep 5" });
    const t0 = Date.now();
    const r = runUpstream(p.root, s.path, false, 300);
    expect(r.kind === "start-failure" && r.message).toContain("timed out");
    expect(Date.now() - t0).toBeLessThan(4000);
  });
});

describe("upstreamStep", () => {
  test("SCN-DIST-022-1 SCN-DIST-023-4 a pass prints one ok line, and no report prints a failure", () => {
    p = new Project();
    const s = shim(p, "ok", { report: agreeingReport(p, true) });
    expect(upstreamStep(p.root, { command: s.path, source: "[gate] openspec" }, true)).toEqual({ ok: true, text: "upstream: ok\n" });
    const q = shim(p, "quiet", {});
    expect(upstreamStep(p.root, { command: q.path, source: "[gate] openspec" }, true).text).toContain("upstream: fail\nno JSON report\n");
  });

  test("SCN-DIST-024-6 the timeout prints upstream fail and timed out", () => {
    p = new Project();
    const s = shim(p, "slow", { pre: "exec sleep 5" });
    const r = upstreamStep(p.root, { command: s.path, source: "[gate] openspec" }, false, 300);
    expect(r.ok).toBe(false);
    expect(r.text).toContain("upstream: fail\ntimed out after");
    expect(r.text).toContain("[gate] openspec");
  });

  test("SCN-DIST-024-2 the start failure names the variable when the shell sets it", () => {
    p = new Project();
    const s = shim(p, "bad", { stderr: "boom message", exit: 3 });
    const r = upstreamStep(p.root, { command: s.path, source: "SPECCTX_OPENSPEC" }, false);
    expect(r.text).toContain("boom message");
    expect(r.text).toContain("remove SPECCTX_OPENSPEC");
  });

  test("the shim left no marker when it did not run", () => {
    p = new Project();
    const s = shim(p, "unused", {});
    expect(existsSync(s.args)).toBe(false);
  });
});
