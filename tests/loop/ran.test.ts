// Covers: REQ-LEARN-003, SCN-LEARN-003-4
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync } from "node:fs";
import { readRan, writeRan } from "../../src/loop/ran.ts";
import { Project } from "../helpers.ts";

let p: Project;
let clock = 0;
let lines: string[] = [];
const warn = (l: string): void => void lines.push(l);
const oldNow = process.env.SPECCTX_NOW;
const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 0, 1) + clock++ * 60_000).toISOString());

beforeEach(() => {
  p = new Project(null);
  clock = 0;
  lines = [];
  tick();
});
afterEach(() => {
  p.cleanup();
  if (oldNow === undefined) delete process.env.SPECCTX_NOW;
  else process.env.SPECCTX_NOW = oldNow;
});

describe("the records of the skills", () => {
  test("each call writes a file of its own, also at one time with one text", () => {
    const r = { moment: "plan", name: "architect", result: "2 faults, both fixed" } as const;
    const [a, b] = [writeRan(p.root, "002-b", r), writeRan(p.root, "002-b", r)];
    expect(a.path).toMatch(/^\.ctx\/ran\/002\/plan-[0-9a-f]{6}\.json$/);
    expect(b.path).not.toBe(a.path);
    expect(JSON.parse(p.read(a.path))).toEqual({ at: process.env.SPECCTX_NOW, change: "002-b", ...r });
  });

  test("SCN-LEARN-003-4 the reader gives the records of the change, oldest first", () => {
    const one = writeRan(p.root, "001-a", { moment: "review", name: "x", result: "ok" });
    tick();
    const two = writeRan(p.root, "001-a", { moment: "plan", name: "y", result: "ok" });
    writeRan(p.root, "002-b", { moment: "plan", name: "z", result: "ok" });
    expect(readRan(p.root, "001-a", warn)).toEqual([one, two]);
    expect(readRan(p.root, "003-c", warn)).toEqual([]);
    // a dropped 001-a leaves its records, and a new 001-b takes the number
    expect(readRan(p.root, "001-b", warn)).toEqual([]);
    expect(lines).toEqual([]);
  });

  test("an empty result writes no file", () => {
    expect(() => writeRan(p.root, "001-a", { moment: "plan", name: "x", result: " \n " })).toThrow("the result must not be empty");
    expect(existsSync(p.path(".ctx"))).toBe(false);
  });

  test("a damaged file gives one line, and the others still count", () => {
    const good = writeRan(p.root, "001-a", { moment: "plan", name: "x", result: "ok" });
    p.write(".ctx/ran/001/plan-aaaaaa.json", '{"at":"x"}');
    p.write(".ctx/ran/001/plan-bbbbbb.json", "{");
    expect(readRan(p.root, "001-a", warn)).toEqual([good]);
    expect(lines.sort()).toEqual(["plan-aaaaaa", "plan-bbbbbb"].map((n) => `.ctx/ran/001/${n}.json does not hold the record of a skill`));
  });
});
