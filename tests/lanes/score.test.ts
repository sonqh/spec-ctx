// Covers: REQ-LOOP-037, SCN-LOOP-037-1, SCN-LOOP-037-2, SCN-LOOP-037-3, SCN-LOOP-037-4, SCN-LOOP-037-5
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parsePlan } from "../../src/lanes/plan.ts";
import { linkText, scorePlan, scoreText, type Score } from "../../src/lanes/score.ts";
import { REPO } from "../helpers.ts";

/** one group: its `After:` value or null, then the files of each task */
const group = (n: number, after: string | null, ...tasks: string[]): string =>
  [`## ${n}. Lane ${n}`, "", ...(after === null ? [] : [`After: ${after}`, ""]), ...tasks.map((f, i) => `- [ ] ${n}.${i + 1} Edit ${f && `\`${f}\``}`), ""].join("\n");
const score = (...groups: string[]): Score | null => scorePlan(parsePlan(groups.join("\n")), "001-a");
const chain = (s: Score | null): string[] => s!.chain.map((l) => l.group);

describe("score of a plan", () => {
  test("SCN-LOOP-037-1 the plan of 096", () => {
    const archive = join(REPO, "openspec/changes/archive");
    const folder = readdirSync(archive).find((n) => n.endsWith("-096-agents-learn"))!;
    const s = scorePlan(parsePlan(readFileSync(join(archive, folder, "tasks.md"), "utf8")), "096-agents-learn")!;
    expect(s).toMatchObject({ lanes: 8, peak: 2, steps: 11, tasks: 16 });
  });

  test("SCN-LOOP-037-2 no After line gives one chain", () => {
    const s = score(group(1, null, "a.ts", "a.ts"), group(2, null, "b.ts", "b.ts"), group(3, null, "c.ts", "c.ts"));
    expect(s).toMatchObject({ lanes: 3, peak: 1, steps: 6, tasks: 6 });
    expect(chain(s)).toEqual(["1", "2", "3"]);
    expect(scoreText(s!)).toBe("It has 3 lanes. At most 1 can run at the same time, and 6 of 6 tasks run one after the other.");
  });

  test("SCN-LOOP-037-3 a shared file forces the wait, and the chain names it", () => {
    const s = score(group(1, null, "a.ts"), group(2, "1", "b.ts"), group(3, "1", "b.ts"));
    expect(s).toMatchObject({ peak: 1, steps: 3 });
    expect(s!.chain).toEqual([
      { group: "1", before: null, shared: [], noFile: [] },
      { group: "2", before: "1", shared: [], noFile: [] },
      { group: "3", before: "2", shared: ["b.ts"], noFile: [] },
    ]);
    expect(s!.chain.map(linkText)).toEqual([null, "waits for lane 1, and they share no file", "shares b.ts with lane 2"]);
  });

  test("SCN-LOOP-037-3 of two lanes that held it back, the chain takes the one with the common file", () => {
    const s = score(group(1, null, "a.ts"), group(2, "none", "b.ts"), group(3, "1, 2", "b.ts"));
    expect(s).toMatchObject({ peak: 2, steps: 2 });
    expect(chain(s)).toEqual(["2", "3"]);
    // with no common file, the order of the plan decides
    expect(chain(score(group(1, null, "a.ts"), group(2, "none", "b.ts"), group(3, "1, 2", "c.ts")))).toEqual(["1", "3"]);
  });

  test("the chain ends with the first lane that finishes last, and an earlier end holds nothing back", () => {
    const s = score(group(1, null, "a.ts"), group(2, "none", "b.ts", "b.ts"), group(3, "1, 2", "a.ts"), group(4, "2", "d.ts"));
    // lane 1 shares a file with lane 3, but it ended one step before lane 3 started
    expect(s).toMatchObject({ peak: 2, steps: 3 });
    expect(chain(s)).toEqual(["2", "3"]);
  });

  test("SCN-LOOP-037-4 a lane with no file runs alone, and the chain says so", () => {
    const s = score(group(1, "none", "a.ts"), group(2, "none", ""));
    expect(s).toMatchObject({ peak: 1, steps: 2 });
    expect(s!.chain.map(linkText)).toEqual([null, "waits for lane 1, and lane 2 names no file"]);
    expect(linkText(score(group(1, "none", ""), group(2, "none", "a.ts"))!.chain[1]!)).toBe("waits for lane 1, and lane 1 names no file");
    expect(linkText(score(group(1, "none", ""), group(2, "none", ""))!.chain[1]!)).toBe("waits for lane 1, and lanes 1 and 2 name no file");
  });

  test("SCN-LOOP-037-5 an item of another change counts as done, and an item of this change counts as a group", () => {
    const s = score(group(1, null, "a.ts"), group(2, "006", "b.ts"), group(3, "001/1", "c.ts"), group(4, "001-a/3, 007/9", "d.ts"));
    expect(s).toMatchObject({ peak: 2, steps: 3 });
    expect(chain(s)).toEqual(["1", "3", "4"]);
  });

  test("SCN-LOOP-037-5 an order that never ends gives no score", () => {
    expect(score(group(1, "2", "a.ts"), group(2, "1", "b.ts"))).toBeNull();
    // the rest of the plan can run, and two lanes still wait for each other
    expect(score(group(1, null, "a.ts"), group(2, "3", "b.ts"), group(3, "2", "c.ts"))).toBeNull();
    expect(score(group(1, null, "a.ts"), group(2, "9", "b.ts"))).toBeNull();
    expect(score(group(1, null, "a.ts"), group(2, "001", "b.ts"))).toBeNull();
    expect(score()).toBeNull();
  });

  test("a closed task counts, so the score is the one of the plan", () => {
    const text = [group(1, null, "a.ts", "a.ts"), group(2, "none", "b.ts")].join("\n");
    expect(scorePlan(parsePlan(text.replace("- [ ] 1.1", "- [x] 1.1")), "001-a")).toEqual(scorePlan(parsePlan(text), "001-a"));
  });
});
