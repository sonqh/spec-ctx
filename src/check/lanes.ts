// REQ-CHK-027 REQ-CHK-028 REQ-LOOP-043 the order and the overlap of the lanes (095/D2, 095/D3, 111/D3).
// It reads the files of this worktree only. It reads no git.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../config.ts";
import { changeKey, matchesChange } from "../index/scan.ts";
import type { Entry } from "../index/types.ts";
import { commonPaths, overlapOf, parsePlan, waitsFor, type AfterItem, type Plan, type PlanLane, type PlanTask } from "../lanes/plan.ts";
import { folders } from "../lanes/state.ts";
import { cmpStr } from "../util/pystr.ts";
import type { Finding } from "./check.ts";

const CHANGES = "openspec/changes";

interface Node {
  /** `<change key>/<group>` */
  id: string;
  change: string;
  lane: PlanLane;
  file: string;
  /** the lanes that this lane waits for, each with the item that names it */
  next: { to: Node; item: string }[];
  /** the changes that an item of this lane names */
  names: string[];
}

interface Graph {
  /** the active changes with a `tasks.md`, in name order */
  plans: Map<string, Plan>;
  nodes: Node[];
  /** the change folder of each name under `archive/`, without the date */
  archived: string[];
}

const textOf = (item: AfterItem): string => (item.kind === "group" ? item.group : item.kind === "lane" ? `${item.change}/${item.group}` : item.change);

/** The change that an item names, or undefined when it is not active here. */
function changeOfItem(g: Graph, own: string, item: AfterItem): string | undefined {
  if (item.kind === "group") return own;
  return [...g.plans.keys()].find((c) => c === item.change) ?? [...g.plans.keys()].find((c) => matchesChange(c, item.change));
}

function readGraph(root: string, cfg: Config): Graph {
  const plans = new Map<string, Plan>();
  for (const change of folders(join(root, CHANGES))) {
    let text = "";
    try {
      text = readFileSync(join(root, CHANGES, change, "tasks.md"), "utf8");
    } catch {
      // a change with no tasks.md has no lane, and another change can still name it
    }
    plans.set(change, parsePlan(text, cfg.ids.task_pattern));
  }
  const archived = folders(join(root, CHANGES, "archive")).map((n) => n.replace(/^\d{4}-\d{2}-\d{2}-/, ""));
  const g: Graph = { plans, nodes: [], archived };
  const of = new Map<PlanLane, Node>();
  for (const [change, plan] of plans) {
    for (const lane of plan.lanes) {
      const node: Node = { id: `${changeKey(change)}/${lane.group}`, change, lane, file: `${CHANGES}/${change}/tasks.md`, next: [], names: [] };
      of.set(lane, node);
      g.nodes.push(node);
    }
  }
  for (const node of g.nodes) {
    for (const item of waitsFor(plans.get(node.change)!, node.lane)) {
      const change = changeOfItem(g, node.change, item);
      if (change === undefined) continue;
      if (item.kind !== "group") node.names.push(change);
      for (const lane of plans.get(change)!.lanes) {
        if (item.kind === "change" || lane.group === item.group) node.next.push({ to: of.get(lane)!, item: textOf(item) });
      }
    }
  }
  return g;
}

const isOpen = (n: Node): boolean => n.lane.tasks.some((t) => !t.done);

/** The lanes that a lane waits for, directly or through other lanes. With `openOnly`, a closed lane holds no lane back. */
function waited(from: Node, openOnly = false): Set<Node> {
  const out = new Set<Node>();
  const todo = [from];
  while (todo.length) {
    for (const { to } of todo.pop()!.next) {
      if (out.has(to) || (openOnly && !isOpen(to))) continue;
      out.add(to);
      todo.push(to);
    }
  }
  return out;
}

/** The shortest path from a lane back to itself, or null. */
function cycleOf(start: Node): { path: Node[]; item: string } | null {
  const queue = start.next.map((e) => ({ at: e.to, path: [start, e.to], item: e.item }));
  const seen = new Set<Node>();
  for (let i = 0; i < queue.length; i++) {
    const { at, path, item } = queue[i]!;
    if (at === start) return { path, item };
    if (seen.has(at)) continue;
    seen.add(at);
    for (const e of at.next) queue.push({ at: e.to, path: [...path, e.to], item });
  }
  return null;
}

/** REQ-CHK-027 bad-after: a wrong line, an item that names no group here, or a cycle. */
export function orderFindings(root: string, cfg: Config): Finding[] {
  const g = readGraph(root, cfg);
  const out: Finding[] = [];
  const afterLine = (change: string, group: string): number => g.plans.get(change)!.afterLines.find((a) => a.ok && a.group === group)!.line;
  for (const [change, plan] of g.plans) {
    const file = `${CHANGES}/${change}/tasks.md`;
    for (const a of plan.afterLines) if (!a.ok) out.push({ file, line: a.line, rule: "bad-after", id: a.raw });
    for (const lane of plan.lanes) {
      for (const item of lane.after ?? []) {
        if (item.kind === "change") continue;
        const target = changeOfItem(g, change, item);
        if (target !== undefined && !g.plans.get(target)!.lanes.some((l) => l.group === item.group)) {
          out.push({ file, line: afterLine(change, lane.group), rule: "bad-after", id: textOf(item) });
        }
      }
    }
  }
  // the default order has no cycle, so each cycle holds a lane with an After line
  const told = new Set<Node>();
  for (const node of g.nodes) {
    if (!node.lane.after || told.has(node)) continue;
    const c = cycleOf(node);
    if (!c) continue;
    for (const n of c.path) told.add(n);
    out.push({ file: node.file, line: afterLine(node.change, node.lane.group), rule: "bad-after", id: c.item, detail: `cycle ${c.path.map((n) => n.id).join(" -> ")}` });
  }
  return out;
}

/** REQ-CHK-027 the plain-mode and strict-mode warning: "unseen-after <item> <file>:<line>" */
function unseenWarnings(g: Graph): string[] {
  const out: string[] = [];
  for (const node of g.nodes) {
    for (const item of node.lane.after ?? []) {
      if (item.kind === "group" || changeOfItem(g, node.change, item) !== undefined) continue;
      if (g.archived.some((a) => matchesChange(a, item.change))) continue;
      const line = g.plans.get(node.change)!.afterLines.find((a) => a.ok && a.group === node.lane.group)!.line;
      out.push(`unseen-after ${textOf(item)} ${node.file}:${line}`);
    }
  }
  return out;
}

/** The pairs of open lanes with no order between them, in the order of the plans. `openOnly` is for `waited`. */
function unorderedPairs(g: Graph, openOnly = false): [Node, Node][] {
  const open = g.nodes.filter(isOpen);
  const before = new Map(open.map((n) => [n, waited(n, openOnly)]));
  return open.flatMap((a, i) => open.slice(i + 1).filter((b) => !before.get(a)!.has(b) && !before.get(b)!.has(a)).map((b): [Node, Node] => [a, b]));
}

/** REQ-CHK-028 lane-overlap: two open lanes of one change with no order between them name a common path. */
function laneOverlaps(g: Graph): string[] {
  const out: string[] = [];
  for (const [a, b] of unorderedPairs(g)) {
    if (a.change !== b.change) continue;
    // an empty list means that one lane names no path, so the two name no common path
    const shared = overlapOf(a.lane.files, b.lane.files);
    if (!shared?.length) continue;
    out.push(`lane-overlap ${a.id},${b.id} ${b.file}:${b.lane.tasks.find((t) => !t.done)!.line} share ${shared.join(", ")}`);
  }
  return out;
}

/**
 * REQ-LOOP-043 the text of `lanes` on the files that keep two open lanes here from running at the same time: one line for
 * each file, with the tasks that name it (111/D1). With `change`, one of the two lanes is in it. No such lanes give no line.
 * It asks what can run now, so an order through a closed lane does not count. `check` keeps the order of the plan (111/D2).
 */
export function sharedFiles(root: string, cfg: Config, change?: string): string[] {
  const g = readGraph(root, cfg);
  const named = new Map<string, Set<PlanTask>>();
  const alone = new Set<Node>();
  for (const [a, b] of unorderedPairs(g, true)) {
    if (change !== undefined && !matchesChange(a.change, change) && !matchesChange(b.change, change)) continue;
    for (const n of [a, b]) if (!n.lane.files.length) alone.add(n);
    for (const t of a.lane.tasks) {
      for (const u of b.lane.tasks) {
        for (const path of commonPaths(t.files, u.files)) named.set(path, (named.get(path) ?? new Set<PlanTask>()).add(t).add(u));
      }
    }
  }
  const out: string[] = [];
  if (named.size) out.push("Lanes that share a file do not run at the same time. The shared files and their tasks:");
  for (const path of [...named.keys()].sort(cmpStr)) {
    // a task that names the folder meets each task of the line. Two tasks that name paths in it need not meet (111/D4).
    const ids = (whole: boolean): string =>
      g.nodes.flatMap((n) => n.lane.tasks.filter((t) => named.get(path)!.has(t) && t.files.includes(path) === whole).map((t) => `${changeKey(n.change)}/${t.num}`)).join(", ");
    out.push(`  ${path === "." ? "the whole project" : path}  ${[ids(true), ids(false)].filter(Boolean).join(" with ")}`);
  }
  const ids = g.nodes.filter((n) => alone.has(n)).map((n) => n.id);
  if (ids.length === 1) out.push(`Lane ${ids[0]} names no file, so it runs alone.`);
  if (ids.length > 1) out.push(`Lanes ${ids.join(", ")} name no file, so each one runs alone.`);
  return out;
}

/** true when each lane of `later` waits for the change `first` */
function ordered(g: Graph, later: string, first: string): boolean {
  const lanes = g.nodes.filter((n) => n.change === later);
  return lanes.length > 0 && lanes.every((n) => [n, ...waited(n)].some((m) => m.names.includes(first)));
}

/** REQ-CHK-028 shared-req: two changes with no order between them modify or remove one requirement. */
function sharedReqs(g: Graph, entries: readonly Entry[]): string[] {
  const sites = new Map<string, Map<string, Entry>>();
  for (const e of entries) {
    if (e.kind !== "req" || (e.status !== "modified" && e.status !== "removed") || !g.plans.has(e.change)) continue;
    const of = sites.get(e.id) ?? new Map<string, Entry>();
    sites.set(e.id, of);
    if (!of.has(e.change)) of.set(e.change, e);
  }
  const out: string[] = [];
  for (const id of [...sites.keys()].sort(cmpStr)) {
    const changes = [...sites.get(id)!.keys()].sort(cmpStr);
    changes.forEach((a, i) => {
      for (const b of changes.slice(i + 1)) {
        if (ordered(g, a, b) || ordered(g, b, a)) continue;
        const e = sites.get(id)!.get(b)!;
        out.push(`shared-req ${id} ${e.file}:${e.line} ${a} ${b}`);
      }
    });
  }
  return out;
}

/** REQ-CHK-027 REQ-CHK-028 the advisory lines. None sets the exit code. The overlap rules are strict mode only. */
export function laneWarnings(root: string, cfg: Config, entries: readonly Entry[], strict: boolean): string[] {
  const g = readGraph(root, cfg);
  return [...unseenWarnings(g), ...(strict ? [...laneOverlaps(g), ...sharedReqs(g, entries)] : [])];
}
