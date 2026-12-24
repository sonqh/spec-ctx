// Covers: REQ-GOV-032
import { describe, expect, test } from "vitest";
import { takeLane, type Decision, type Io, type Run } from "./worker.ts";

const start: Decision = { action: "start", state: "next", task: "001/2.1", command: "task start 001/2.1", reason: null };
const refused = (err: string): Run => ({ code: 1, out: "", err });
const ok: Run = { code: 0, out: "bundle", err: "" };

/** fake commands: each start takes the next result, and after the last one it passes */
function fake(results: Run[], next: Decision = start): { io: Io; waits: number[]; starts: () => number } {
  const waits: number[] = [];
  let n = 0;
  return { io: { next: async () => next, start: async () => results[n++] ?? ok, wait: async (ms) => void waits.push(ms) }, waits, starts: () => n };
}

describe("a worker that takes a lane", () => {
  test("SCN-GOV-032-1 each worker waits a different time after a lost start", async () => {
    const lost = [refused("a"), refused("b"), refused("c")];
    const waits: number[][] = [];
    for (const worker of [0, 1, 2]) {
      const f = fake(lost);
      expect(await takeLane(f.io, worker)).toBe("001/2.1");
      expect(f.starts()).toBe(4);
      waits.push(f.waits.filter((ms) => ms > 0));
    }
    expect(waits).toEqual([[], [100, 100, 100], [200, 200, 200]]);
  });

  test("SCN-GOV-032-2 the worker gives up after 20 lost starts and names each reason once", async () => {
    const held = refused("specctx: cannot read branch x.\nspecctx: task 001/2.1 does not start.\nRun specctx next for a free lane.\n");
    const f = fake([...Array<Run>(12).fill(held), ...Array<Run>(9).fill({ code: 3, out: "", err: "" })]);
    await expect(takeLane(f.io, 1)).rejects.toThrow(/^20 starts lost: 12x exit 1 specctx: cannot read branch x\. specctx: task 001\/2\.1 does not start\.; 8x exit 3 no stderr$/);
    expect(f.starts()).toBe(20);
  });

  test("SCN-GOV-032-1 the next try starts after the end of the wait", async () => {
    const log: string[] = [];
    const io: Io = {
      next: async () => start,
      start: async () => (log.push("start"), log.length === 1 ? refused("a") : ok),
      wait: (ms) => new Promise((done) => setTimeout(() => done(void log.push(`waited ${ms}`)), 5)),
    };
    await takeLane(io, 2);
    expect(log).toEqual(["start", "waited 200", "start"]);
  });

  test("a stop of next is an error at once", async () => {
    const f = fake([], { ...start, action: "stop", state: "lanes_busy" });
    await expect(takeLane(f.io, 0)).rejects.toThrow("no lane: ");
    expect(f.starts()).toBe(0);
  });
});
