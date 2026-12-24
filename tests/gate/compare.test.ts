// Covers: REQ-VER-006, REQ-VER-007, REQ-VER-017
import { describe, expect, test } from "vitest";
import { cmpTaskId, compare, formatMismatch, groupRuns, judge, type EvidenceView } from "../../src/gate/rerun.ts";
import { isWeakVerify } from "../../src/verify/parse.ts";

const ev = (o: Partial<EvidenceView> = {}): EvidenceView => ({ kind: "command", command: "bun test", exit: 0, ...o });
const v = { command: "bun test" };

describe("compare", () => {
  test("SCN-VER-006-1 manual evidence warns, and fails under strict", () => {
    const m = ev({ kind: "manual", command: null, exit: null });
    expect(compare({ command: null }, m, false, isWeakVerify)).toEqual({ act: "warn", why: "manual" });
    expect(compare({ command: null }, m, true, isWeakVerify)).toEqual({ act: "fail", kind: "manual" });
  });

  test("SCN-VER-006-2 missing evidence fails", () => {
    expect(compare(v, null, false, isWeakVerify)).toEqual({ act: "fail", kind: "no-evidence" });
  });

  test("SCN-VER-006-3 a different command or cwd is drift and runs nothing", () => {
    expect(compare({ command: "bun run x" }, ev(), false, isWeakVerify)).toMatchObject({ act: "fail", kind: "verify-drift" });
    expect(compare({ command: "bun test", cwd: "sub" }, ev(), false, isWeakVerify)).toMatchObject({ act: "fail", kind: "verify-drift" });
    expect(compare(v, ev({ cwd: "sub" }), false, isWeakVerify)).toMatchObject({ act: "fail", kind: "verify-drift" });
  });

  test("SCN-VER-006-4 a weak Verify fails under strict and runs otherwise", () => {
    const w = ev({ command: "true" });
    expect(compare({ command: "true" }, w, true, isWeakVerify)).toEqual({ act: "fail", kind: "weak-verify" });
    expect(compare({ command: "true" }, w, false, isWeakVerify)).toEqual({ act: "run", command: "true", cwd: ".", expected: 0 });
  });

  test("a clean task runs the frozen command in the evidence cwd", () => {
    expect(compare({ command: "bun test", cwd: "sub" }, ev({ cwd: "sub", exit: 0 }), true, isWeakVerify)).toEqual({ act: "run", command: "bun test", cwd: "sub", expected: 0 });
  });
});

describe("judge", () => {
  test("SCN-VER-006-5 a different exit code or a timeout is a mismatch", () => {
    expect(judge(0, { exit: 3, timedOut: false, output: "" })).toBe("mismatch");
    expect(judge(0, { exit: null, timedOut: true, output: "" })).toBe("mismatch");
  });
  test("SCN-VER-006-6 the same exit code is ok whatever the output", () => {
    expect(judge(0, { exit: 0, timedOut: false, output: "other" })).toBe("ok");
  });
});

describe("groups and report", () => {
  test("SCN-VER-007-1 equal command and cwd make one group, in the ID order of the first task", () => {
    const g = groupRuns([
      { id: "036/10.1", command: "b", cwd: "." },
      { id: "036/2.1", command: "a", cwd: "." },
      { id: "036/1.1", command: "b", cwd: "." },
      { id: "036/3.1", command: "b", cwd: "sub" },
    ]);
    expect(g.map((x) => [x.command, x.cwd, x.members.map((m) => m.id)])).toEqual([
      ["b", ".", ["036/1.1", "036/10.1"]],
      ["a", ".", ["036/2.1"]],
      ["b", "sub", ["036/3.1"]],
    ]);
  });

  test("task IDs sort by key, then by integers", () => {
    expect(["034/1.2", "036/2.10", "036/2.2", "036/10.1", "035/1.1"].sort(cmpTaskId)).toEqual(["034/1.2", "035/1.1", "036/2.2", "036/2.10", "036/10.1"]);
  });

  test("SCN-VER-007-3 the report has the five facts and the last 20 lines", () => {
    const output = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
    const text = formatMismatch({ id: "036/1.1", file: "openspec/changes/036-x/tasks.md", line: 7, evidence: ".ctx/evidence/036/1.1.json", expected: 0, outcome: { exit: 3, timedOut: false, output }, command: "it's", cwd: "sub", timeoutS: 600 });
    expect(text).toContain("036/1.1: mismatch\n");
    expect(text).toContain("  at openspec/changes/036-x/tasks.md:7\n");
    expect(text).toContain("  evidence .ctx/evidence/036/1.1.json\n");
    expect(text).toContain("  expected exit 0\n  actual exit 3\n");
    expect(text).toContain("    line 30\n");
    expect(text).toContain("    line 11\n");
    expect(text).not.toContain("line 10\n");
    expect(text).toContain("  reproduce: cd 'sub' && env CI=1 SPECCTX_RERUN=1 sh -c 'it'\\''s'\n");
  });

  test("SCN-VER-007-3 a cwd with a space is quoted", () => {
    const text = formatMismatch({ id: "a/1.1", file: "f", line: 1, evidence: "e", expected: 0, outcome: { exit: 3, timedOut: false, output: "" }, command: "x", cwd: "my dir/it's", timeoutS: 5 });
    expect(text).toContain("  reproduce: cd 'my dir/it'\\''s' && env CI=1 SPECCTX_RERUN=1 sh -c 'x'\n");
  });

  test("a timeout reads as a timeout", () => {
    const text = formatMismatch({ id: "a/1.1", file: "f", line: 1, evidence: "e", expected: 0, outcome: { exit: null, timedOut: true, output: "" }, command: "x", cwd: ".", timeoutS: 5 });
    expect(text).toContain("  actual timed out after 5s\n");
  });
});

describe("the first failure of a mismatch", () => {
  const many = (n: number, set: Record<number, string> = {}): string[] => Array.from({ length: n }, (_, i) => set[i + 1] ?? `line ${i + 1}`);
  const report = (output: string[]): string[] =>
    formatMismatch({ id: "a/1.1", file: "f", line: 1, evidence: "e", expected: 0, outcome: { exit: 1, timedOut: false, output: output.join("\n") + "\n" }, command: "x", cwd: ".", timeoutS: 5 }).split("\n");
  /** the report with no block: 5 facts, the header of the tail, the tail, the line to reproduce, and the end */
  const plain = (output: string[]): string[] => ["a/1.1: mismatch", "  at f:1", "  evidence e", "  expected exit 0", "  actual exit 1", "  output (last 20 lines):", ...output.slice(-20).map((l) => `    ${l}`), "  reproduce: cd '.' && env CI=1 SPECCTX_RERUN=1 sh -c 'x'", ""];
  const withBlock = (output: string[], from: number, to: number): string[] => {
    const p = plain(output);
    return [...p.slice(0, 5), `  first failure (lines ${from} to ${to} of ${output.length}):`, ...output.slice(from - 1, to).map((l, i) => `    ${from + i} | ${l}`), ...p.slice(5)];
  };

  test("SCN-VER-017-1 the lines around the first failure stand above the last 20 lines", () => {
    // bun prints the error above the first mark, and repeats the mark at the end with no error
    const out = many(100, { 40: "error: no lane: {}", 45: "(fail) a [0.47ms]", 60: "(fail) b [0.14ms]", 95: "(fail) a [0.47ms]" });
    expect(report(out)).toEqual(withBlock(out, 5, 65));
    expect(report(out)).toContain("    40 | error: no lane: {}");
  });

  test("SCN-VER-017-1 a failure at the start of the output", () => {
    const out = many(100, { 3: "fail: x" });
    expect(report(out)).toEqual(withBlock(out, 1, 23));
  });

  test("SCN-VER-017-2 no line prints twice", () => {
    const late = many(100, { 90: "(fail) a" });
    expect(report(late)).toEqual(withBlock(late, 50, 80));
    const near = many(100, { 78: "(fail) a" });
    expect(report(near)).toEqual(withBlock(near, 38, 80));
  });

  test("SCN-VER-017-3 with nothing to add the report keeps its bytes", () => {
    for (const out of [many(100), many(20, { 1: "(fail) a" }), many(3, { 2: "FAIL b" }), many(100, { 40: "2 tests failed" })]) expect(report(out)).toEqual(plain(out));
  });

  test("SCN-VER-017-4 color codes before the mark", () => {
    // vitest prints the error below the mark, with color under CI=1
    const mark = "\x1b[41m\x1b[1m FAIL \x1b[22m\x1b[49m a.test.ts\x1b[2m > \x1b[22ma";
    const out = many(100, { 30: mark, 31: "\x1b[31m\x1b[1mError\x1b[22m: no lane: {}\x1b[39m" });
    expect(report(out)).toEqual(withBlock(out, 1, 50));
    expect(report(out)).toContain(`    30 | ${mark}`);
  });

  test("a group line of bun does not start a line of the block", () => {
    const out = many(100, { 30: "::group::a.test.ts:", 45: "(fail) a" });
    expect(report(out)).toContain("    30 | ::group::a.test.ts:");
  });
});
