// REQ-LOOP-029 REQ-LOOP-030 the lanes of one tasks.md, their order, and their files (095/D1 to D3).
// It reads a text. It reads no git, no disk, and no index.
import { codeSpans } from "../verify/parse.ts";
import { cmpStr, splitLines } from "../util/pystr.ts";
import { REQ } from "../ids/grammar.ts";

export interface PlanTask {
  /** the number on the line, such as `2.1` */
  num: string;
  group: string;
  /** the line in the file, from 1 */
  line: number;
  done: boolean;
  reqs: string[];
  /** the text after the number */
  body: string;
  /** the paths that the line names, in its order. `.` is the whole project. */
  files: string[];
}

export type AfterItem =
  | { kind: "group"; group: string }
  | { kind: "lane"; change: string; group: string }
  | { kind: "change"; change: string };

/** One line that starts with `After:`, in the right place or not. */
export interface AfterLine {
  line: number;
  raw: string;
  /** the group of the heading above it, or null */
  group: string | null;
  /** true when the line has the form and the place of REQ-LOOP-029. Only such a line counts. */
  ok: boolean;
}

export interface PlanLane {
  group: string;
  /** the text of the group heading, or the empty string */
  title: string;
  tasks: PlanTask[];
  /** the paths of the task lines, sorted. `.` is the whole project. */
  files: string[];
  /** the items of the `After:` line, or null for the default order */
  after: AfterItem[] | null;
}

export interface Plan {
  /** in the order of their first task */
  lanes: PlanLane[];
  afterLines: AfterLine[];
}

export const DEFAULT_TASK_PATTERN = "\\d+\\.\\d+";

const REQS = new RegExp(`\\[(${REQ}(?:\\s*,\\s*${REQ})*)\\]`, "g");
const HEADING = /^##\s+(\d+)\.?(?:\s+(.*?))?\s*$/;
const AFTER_LIKE = /^\s*after\s*:/i;
const VERSION = /^v?\d+(\.(\d+|x))+([-+][0-9A-Za-z.-]+)?$/;

/**
 * One item of an `After:` line, or null. Digits with a leading zero, or three digits and more, are a change key.
 * Other digits are a group number of the same plan.
 */
export function afterItem(text: string): AfterItem | null {
  const lane = /^([^\s,/]+)\/(\d+)$/.exec(text);
  if (lane) return { kind: "lane", change: lane[1]!, group: lane[2]! };
  if (text === "none" || !/^[^\s,/]+$/.test(text)) return null;
  if (/^[1-9]\d?$/.test(text)) return { kind: "group", group: text };
  return { kind: "change", change: text };
}

/** The items of one `After:` line, or null when it has another form. */
function afterList(line: string): AfterItem[] | null {
  const m = /^After: +(\S.*?)\s*$/.exec(line);
  if (!m) return null;
  if (m[1] === "none") return [];
  const items = m[1]!.split(",").map((x) => afterItem(x.trim()));
  return items.every((i) => i !== null) ? (items as AfterItem[]) : null;
}

/** The path that a code span names, or null. A span with `*` is the folder before it. */
function pathOf(span: string): string | null {
  if (/\s/.test(span) || !(span.includes("/") || span.includes(".")) || VERSION.test(span)) return null;
  let p = span;
  const star = p.indexOf("*");
  if (star >= 0) p = p.slice(0, p.lastIndexOf("/", star) + 1) || ".";
  while (p.startsWith("./")) p = p.slice(2);
  p = p.replace(/\/+$/, "");
  return p === "" ? "." : p;
}

/** The paths of one task line. The spans after `Verify:` are the command. */
function pathsOf(body: string): string[] {
  const at = body.indexOf("Verify:");
  const spans = codeSpans(at < 0 ? body : body.slice(0, at));
  return spans.map(pathOf).filter((p): p is string => p !== null);
}

export function parsePlan(text: string, taskPattern: string = DEFAULT_TASK_PATTERN): Plan {
  const taskRe = new RegExp(`^\\s*- \\[([ xX]?)\\]\\s*(${taskPattern})\\s+(.*)$`);
  const lanes = new Map<string, PlanLane>();
  const afters = new Map<string, AfterItem[]>();
  const titles = new Map<string, string>();
  const afterLines: AfterLine[] = [];
  const seen = new Set<string>();
  // the group of the last heading, and true until its first task
  let heading: string | null = null;
  let open = false;
  let fenced = false;
  splitLines(text).forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      return;
    }
    if (fenced) return;
    if (line.startsWith("## ")) {
      const h = HEADING.exec(line);
      heading = h ? h[1]! : null;
      open = heading !== null;
      if (h) titles.set(h[1]!, h[2] ?? "");
      return;
    }
    if (AFTER_LIKE.test(line)) {
      const items = open && heading !== null && !seen.has(heading) ? afterList(line) : null;
      if (heading !== null && open) seen.add(heading);
      if (items) afters.set(heading!, items);
      afterLines.push({ line: i + 1, raw: line.trim(), group: heading, ok: items !== null });
      return;
    }
    const m = taskRe.exec(line);
    if (!m) return;
    open = false;
    const [, box, num] = m as unknown as [string, string, string];
    // the task pattern can hold groups of its own, so the text is the last group, as in the scan
    const body = m[m.length - 1]!;
    const group = num.split(".")[0]!;
    let lane = lanes.get(group);
    if (!lane) lanes.set(group, (lane = { group, title: "", tasks: [], files: [], after: null }));
    const reqs = [...body.matchAll(REQS)].flatMap((g) => g[1]!.split(",").map((r) => r.trim()));
    lane.tasks.push({ num, group, line: i + 1, done: box.toLowerCase() === "x", reqs, body: body.trim(), files: pathsOf(body) });
  });
  for (const l of lanes.values()) {
    l.title = titles.get(l.group) ?? "";
    l.after = afters.get(l.group) ?? null;
    l.files = [...new Set(l.tasks.flatMap((t) => t.files))].sort(cmpStr);
  }
  return { lanes: [...lanes.values()], afterLines };
}

/** REQ-LOOP-029 what a lane waits for: its `After:` line, or all groups before it in the file. */
export function waitsFor(plan: Plan, lane: PlanLane): AfterItem[] {
  if (lane.after) return lane.after;
  return plan.lanes.slice(0, plan.lanes.indexOf(lane)).map((l) => ({ kind: "group", group: l.group }));
}

const under = (folder: string, path: string): boolean => folder === "." || path === folder || path.startsWith(`${folder}/`);

/** REQ-LOOP-043 the paths that make the files of two tasks overlap. Of a folder and a path in it, it takes the folder (111/D4). */
export const commonPaths = (a: string[], b: string[]): string[] => a.flatMap((x) => b.flatMap((y) => (under(x, y) ? [x] : under(y, x) ? [y] : [])));

/**
 * REQ-LOOP-030 what two lanes share, from the files of each. Null when they share nothing.
 * An empty list means that one of them names no path, so it overlaps with every lane.
 */
export function overlapOf(a: string[], b: string[]): string[] | null {
  if (a.length === 0 || b.length === 0) return [];
  const out = new Set<string>();
  for (const x of a) {
    for (const y of b) {
      if (under(x, y)) out.add(y);
      else if (under(y, x)) out.add(x);
    }
  }
  return out.size ? [...out].sort(cmpStr) : null;
}
