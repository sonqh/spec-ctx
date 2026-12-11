// Covers: REQ-JRN-009, REQ-JRN-013, REQ-JRN-014, REQ-JRN-016
import { afterEach, describe, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildReport } from "../../src/journal/report.ts";

const dirs: string[] = [];
function repo(): string {
  const d = mkdtempSync(join(tmpdir(), "specctx-qrep-"));
  dirs.push(d);
  mkdirSync(join(d, ".ctx/local"), { recursive: true });
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const SYS = { version: "9.9.9", node: "v22.0.0", platform: "linux", arch: "x64" };
const NOW = new Date("2026-12-10T12:00:00.000Z");
const at = (min: number): string => new Date(Date.parse("2026-12-10T10:00:00.000Z") + min * 60000).toISOString();
const rec = (min: number, cmd: string, q?: object): string =>
  JSON.stringify({ at: at(min), cmd, exit: 0, ms: 10, signals: [], v: 1, version: "9.9.9", ...(q ? { q } : {}) });
const src = (min: number, omit: string[], cmd = "context", extra: object = {}): string =>
  rec(min, cmd, { ask: ["REQ-AAA-009"], n: { ask: 1, body: 2, omit: omit.length }, omit, ...extra });
const ask = (min: number, ...ids: string[]): string => rec(min, "bundle", { ask: ids, n: { ask: ids.length } });
const put = (d: string, name: string, lines: string[]): void => writeFileSync(join(d, ".ctx/local", name), lines.join("\n") + "\n");
const section = (d: string): string => {
  const t = buildReport(d, NOW, SYS).text;
  const a = t.indexOf("## Query log");
  return t.slice(a, t.indexOf("## Last internal error"));
};

describe("query log section", () => {
  test("it sits after Signals", () => {
    const d = repo();
    put(d, "runs.jsonl", [src(0, ["REQ-AAA-001"])]);
    const t = buildReport(d, NOW, SYS).text;
    expect(t.indexOf("## Signals")).toBeLessThan(t.indexOf("## Query log"));
    expect(t.indexOf("## Query log")).toBeLessThan(t.indexOf("## Last internal error"));
  });

  test("SCN-JRN-009-2 an old line counts in the older sections and adds nothing to the query log", () => {
    const d = repo();
    put(d, "runs.jsonl", [rec(0, "context"), rec(1, "status")]);
    const t = buildReport(d, NOW, SYS).text;
    expect(t).toContain("- Total: 2");
    expect(t).toContain("| context | 1 |");
    const s = section(d);
    expect(s).toContain("- context: runs n/a");
    expect(s).not.toContain("REQ-");
  });

  test("SCN-JRN-013-1 counts, order, and a tie by code point", () => {
    const d = repo();
    put(d, "runs.jsonl", [
      src(0, ["REQ-AAA-001", "REQ-AAA-003"]),
      src(1, ["REQ-AAA-001", "REQ-AAA-002", "REQ-AAA-003"]),
      src(2, ["REQ-AAA-001"]),
    ]);
    const s = section(d);
    const a = s.indexOf("- REQ-AAA-001: 3");
    const b = s.indexOf("- REQ-AAA-003: 2");
    const c = s.indexOf("- REQ-AAA-002: 1");
    expect(a).toBeGreaterThan(-1);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
  });

  test("a list shows at most 10 IDs", () => {
    const d = repo();
    const ids = Array.from({ length: 14 }, (_, i) => `REQ-AAA-${String(i + 1).padStart(3, "0")}`);
    put(d, "runs.jsonl", [src(0, ids)]);
    expect(section(d).match(/^- REQ-/gm)).toHaveLength(10);
  });

  test("SCN-JRN-013-2 no query lines print n/a", () => {
    const d = repo();
    put(d, "runs.jsonl", [rec(0, "status")]);
    const s = section(d);
    expect(s).toContain("- n/a");
    expect(s).toContain("- context: runs n/a, mean omitted n/a, follow-ups n/a, follow-ups per run n/a");
    expect(s).toContain("- task start: runs n/a, mean omitted n/a, follow-ups n/a, follow-ups per run n/a");
    expect(s).toContain("- Runs with a cut list: n/a");
  });

  test("SCN-JRN-013-3 the split by source cmd with a one-decimal mean", () => {
    const d = repo();
    put(d, "runs.jsonl", [
      src(0, ["REQ-AAA-001", "REQ-AAA-002"]),
      ask(1, "REQ-AAA-001"),
      src(2, ["REQ-AAA-001"]),
      src(3, ["REQ-AAA-004"], "task start"),
      ask(4, "REQ-AAA-004"),
    ]);
    const s = section(d);
    expect(s).toContain("- context: runs 2, mean omitted 1.5, follow-ups 1, follow-ups per run 0.5");
    expect(s).toContain("- task start: runs 1, mean omitted 1.0, follow-ups 1, follow-ups per run 1.0");
  });

  test("SCN-JRN-014-1 a follow-up in the window, and an asked ID that was not omitted counts nothing", () => {
    const d = repo();
    put(d, "runs.jsonl", [src(0, ["REQ-AAA-001", "REQ-AAA-002"]), ask(10, "REQ-AAA-001", "REQ-AAA-009")]);
    expect(section(d)).toContain("- context: runs 1, mean omitted 2.0, follow-ups 1,");
  });

  test("SCN-JRN-014-2 31 minutes counts nothing, and a second source closes the window", () => {
    const d = repo();
    put(d, "runs.jsonl", [src(0, ["REQ-AAA-001"]), ask(31, "REQ-AAA-001")]);
    expect(section(d)).toContain("follow-ups 0,");
    put(d, "runs.jsonl", [src(0, ["REQ-AAA-001"]), src(5, []), ask(6, "REQ-AAA-001")]);
    expect(section(d)).toContain("- context: runs 2, mean omitted 0.5, follow-ups 0,");
    put(d, "runs.jsonl", [src(0, ["REQ-AAA-001"]), ask(30, "REQ-AAA-001")]);
    expect(section(d)).toContain("follow-ups 1,");
  });

  test("SCN-JRN-014-3 a negative gap counts nothing", () => {
    const d = repo();
    put(d, "runs.jsonl", [src(10, ["REQ-AAA-001"]), ask(5, "REQ-AAA-001")]);
    expect(section(d)).toContain("follow-ups 0,");
  });

  test("the window crosses from runs.1.jsonl to runs.jsonl", () => {
    const d = repo();
    put(d, "runs.1.jsonl", [src(0, ["REQ-AAA-001"])]);
    put(d, "runs.jsonl", [ask(2, "REQ-AAA-001")]);
    expect(section(d)).toContain("- context: runs 1, mean omitted 1.0, follow-ups 1,");
  });

  test("an ID asked by two bundle lines counts once", () => {
    const d = repo();
    put(d, "runs.jsonl", [src(0, ["REQ-AAA-001"]), ask(1, "REQ-AAA-001"), ask(2, "REQ-AAA-001")]);
    expect(section(d)).toContain("follow-ups 1,");
  });

  test("the cut count shows", () => {
    const d = repo();
    put(d, "runs.jsonl", [src(0, ["REQ-AAA-001"], "context", { cut: true }), src(1, [])]);
    expect(section(d)).toContain("- Runs with a cut list: 1");
  });

  test("SCN-JRN-016-1 bad items are dropped before they count or print", () => {
    const d = repo();
    put(d, "runs.jsonl", [src(0, ["REQ-AAA-001", "add-mfa/1.2", "free text here", "src/a.ts", 5 as unknown as string])]);
    const s = section(d);
    expect(s).toContain("- REQ-AAA-001: 1");
    for (const bad of ["add-mfa", "free text", "src/a.ts"]) expect(s).not.toContain(bad);
    expect(s.match(/^- REQ-/gm)).toHaveLength(1);
  });

  test("a q that is not an object is ignored", () => {
    const d = repo();
    put(d, "runs.jsonl", [rec(0, "context", "oops" as unknown as object), JSON.stringify({ at: at(1), cmd: "context", exit: 0, ms: 1, signals: [], v: 1, q: [1] })]);
    expect(section(d)).toContain("- context: runs n/a");
  });
});
