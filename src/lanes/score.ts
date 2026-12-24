// REQ-LOOP-037 the score of one plan (098/D1 to D4). It reads the plan only: no git, no disk, and no other change.
import { matchesChange } from "../index/scan.ts";
import { overlapOf, waitsFor, type AfterItem, type Plan, type PlanLane } from "./plan.ts";

/** One lane of the longest chain. */
export interface Link {
  group: string;
  /** the lane of the chain before it, or null for the first one */
  before: string | null;
  /** the common paths of the two lanes */
  shared: string[];
  /** the lanes of the two that name no file, so they overlap with every lane */
  noFile: string[];
}

export interface Score {
  lanes: number;
  /** the largest number of lanes that run at the same time */
  peak: number;
  /** the tasks of the longest chain */
  steps: number;
  tasks: number;
  chain: Link[];
}

interface Run {
  lane: PlanLane;
  start: number;
  end: number;
}

/** The group of this plan that an item names, or null for an item of another change, which counts as done (098/D3). */
function groupOf(change: string, item: AfterItem): string | null {
  if (item.kind === "group") return item.group;
  if (!matchesChange(change, item.change)) return null;
  // a lane that waits for its own change never starts, as with a group that the plan does not have
  return item.kind === "lane" ? item.group : "";
}

/**
 * Run the plan with enough agents and one step for each task (098/D1). Lanes start in the order of the plan.
 * The result is null when a lane never starts, or when the plan has no lane. The score is of this order, not the best one.
 */
export function scorePlan(plan: Plan, change: string): Score | null {
  if (plan.lanes.length === 0) return null;
  const waits = new Map(plan.lanes.map((l) => [l, waitsFor(plan, l).map((i) => groupOf(change, i)).filter((g): g is string => g !== null)]));
  const runs = new Map<string, Run>();
  let peak = 0;
  let now = 0;
  while (runs.size < plan.lanes.length) {
    const running = [...runs.values()].filter((r) => r.end > now);
    for (const lane of plan.lanes) {
      if (runs.has(lane.group)) continue;
      const ordered = waits.get(lane)!.every((g) => (runs.get(g)?.end ?? Infinity) <= now);
      if (!ordered || running.some((r) => overlapOf(lane.files, r.lane.files))) continue;
      const run = { lane, start: now, end: now + lane.tasks.length };
      runs.set(lane.group, run);
      running.push(run);
    }
    if (running.length === 0) return null;
    peak = Math.max(peak, running.length);
    now = Math.min(...running.map((r) => r.end));
  }

  // from here on the runs are in the order of the plan
  const all = plan.lanes.map((l) => runs.get(l.group)!);
  const steps = Math.max(...all.map((r) => r.end));
  const chain: Link[] = [];
  let at = all.find((r) => r.end === steps);
  while (at) {
    const { lane, start } = at;
    const shared = (r: Run): string[] => overlapOf(lane.files, r.lane.files) ?? [];
    // a lane held this one back when it ended at the start of this one, and the order or a file keeps them apart
    const held = all.filter((r) => r.end === start && (waits.get(lane)!.includes(r.lane.group) || overlapOf(lane.files, r.lane.files)));
    const before = held.find((r) => shared(r).length > 0) ?? held[0];
    chain.unshift({
      group: lane.group,
      before: before?.lane.group ?? null,
      shared: before ? shared(before) : [],
      noFile: before ? [before.lane, lane].filter((l) => l.files.length === 0).map((l) => l.group) : [],
    });
    at = before;
  }
  return { lanes: all.length, peak, steps, tasks: all.reduce((n, r) => n + r.lane.tasks.length, 0), chain };
}

/** The sentence for people. It holds no title and no path, so it is safe in a quoted command (098/D5). */
export function scoreText(s: Score): string {
  return `It has ${s.lanes} lane${s.lanes === 1 ? "" : "s"}. At most ${s.peak} can run at the same time, and ${s.steps} of ${s.tasks} tasks run one after the other.`;
}

/** Why a lane of the chain comes after the one before it, or null for the first lane (098/D4). */
export function linkText(l: Link): string | null {
  if (l.before === null) return null;
  if (l.shared.length) return `shares ${l.shared.join(", ")} with lane ${l.before}`;
  const why = l.noFile.length === 0 ? "they share no file" : l.noFile.length === 1 ? `lane ${l.noFile[0]} names no file` : `lanes ${l.noFile.join(" and ")} name no file`;
  return `waits for lane ${l.before}, and ${why}`;
}
