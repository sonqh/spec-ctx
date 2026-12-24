// REQ-LOOP-031 REQ-LOOP-035 who holds a lane, what stops it, and its state (095/D5, 095/D6).
// The facts come from the files here, the other worktrees, and the unmerged branches. It fetches and writes nothing.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { evidenceInvalid } from "../check/integrity.ts";
import type { Config } from "../config.ts";
import { catObjects, clonePlaces, headHere, treeEntries, type Place } from "../git/refs.ts";
import { newestQuestion, printName, readQuestions, type StoredQuestion } from "../handoff/questions.ts";
import { changeFolder } from "../index/changepath.ts";
import { changeKey, matchesChange } from "../index/scan.ts";
import { canStop, loopSeen } from "../journal/waiting.ts";
import { readRecord } from "../tasks/evidence.ts";
import { runCommand } from "../runcmd.ts";
import { cmpStr } from "../util/pystr.ts";
import { parseVerify } from "../verify/parse.ts";
import { overlapOf, parsePlan, waitsFor, type AfterItem, type Plan, type PlanLane, type PlanTask } from "./plan.ts";

const CHANGES = "openspec/changes";

/** Another place that runs or closed an open task of one lane. */
export interface Holder {
  /** `worktree <path>` or `branch <name>` */
  label: string;
  /** the task that runs there, or null */
  running: string | null;
  /** the open tasks of the lane that are closed there */
  closed: string[];
  /** true when the commit of the place closes each open task */
  committed: boolean;
  /** true when the files of a worktree close each open task and the commit does not */
  uncommitted: boolean;
  /** what `git merge` takes: a branch name, or a short commit */
  merge: string;
  /** `branch <name>` or `commit <sha>`, as a lane that waits for the merge names it */
  from: string;
  /** REQ-LOOP-038 the files of the lane in the plan of the place. The files on disk win over the commit. */
  files: string[];
}

/** REQ-LOOP-038 the files that one plan gives to a held lane. Each list stands alone, because a lane can name no path (103/D1). */
export interface Hold {
  /** the lane ID in that plan */
  id: string;
  /** the lane that holds them, or null for a task of another worktree that is no open task here */
  lane: Lane | null;
  /** `worktree <path>`, when `lane` is null */
  place: string | null;
  files: string[];
}

export interface Lane {
  /** `<change key>/<group>` */
  id: string;
  /** the change folder name */
  change: string;
  group: string;
  title: string;
  /** true when the change is active in this worktree */
  here: boolean;
  /** for a change that is not here, the place that the plan comes from. Else null. */
  only: string | null;
  /** the resolved items that the lane waits for */
  after: string[];
  files: string[];
  tasks: PlanTask[];
  /** the tasks that are open here. All tasks of a change that is not here. */
  open: PlanTask[];
  /** the current task of this worktree when it is an open task of the lane */
  current: string | null;
  holders: Holder[];
}

export interface Stop {
  kind: "approval" | "question" | "order" | "overlap";
  /** the lane or the item that stops it, or null for the approval and a question */
  lane: string | null;
  why: string;
  /** true when `why` names the command that ends the wait (REQ-LOOP-040) */
  repair?: boolean;
}

export type LaneState = "done" | "merge" | "running" | "waiting" | "ready";

export interface StateOf {
  state: LaneState;
  where: string[];
  why: string | null;
  /** what `git merge` takes, for the state `merge` */
  merge: string | null;
}

export interface LaneFacts {
  /** REQ-LOOP-038 lane by lane, then the tasks of other worktrees that are no open task here */
  holds: Hold[];
  /** the changes that are active here, then the changes that only another place has. Plan order. */
  lanes: Lane[];
  /** the lane of this ID. A change that is active here wins over one that is not. */
  get(id: string): Lane | undefined;
  stops: Map<Lane, Stop[]>;
  /** REQ-LOOP-034 the place of each change that is not here, also of one with no task yet */
  foreign: Map<string, string>;
  /** the other worktrees of this clone */
  trees: { label: string; dir: string }[];
  /** REQ-LOOP-041 the questions that are open only in another worktree */
  questions: { label: string; questions: StoredQuestion[] }[];
}

/** The lane of a task ID such as `095/2.1` or `095/2.1.3` is `095/2`, the group of parsePlan. */
export function laneIdOf(task: string): string {
  return task.replace(/(\/[^./]+)\..*$/, "$1");
}

/** One change as one place holds it. */
interface ChangeView {
  archived: boolean;
  plan: Plan;
}

/** The files of a worktree, or of one commit. */
interface View {
  changes: Map<string, ChangeView>;
  /** the time of the evidence of a task, or undefined when there is no valid one (REQ-CHK-026) */
  evidence: (key: string, num: string) => string | undefined;
}

const NO_PLAN: Plan = { lanes: [], afterLines: [] };

/** REQ-LOOP-031 REQ-LOOP-040 the text of an evidence file, parsed, or null when it proves no pass of the task (103/D5) */
function validEvidence(text: string | null, id: string): { at?: unknown; verified_at?: unknown } | null {
  if (text === null) return null;
  try {
    const ev = JSON.parse(text) as { at?: unknown; verified_at?: unknown };
    return evidenceInvalid(ev, id) ? null : ev;
  } catch {
    return null;
  }
}

/** The time of valid evidence, or undefined. */
function evidenceAt(text: string | null, id: string): string | undefined {
  const ev = validEvidence(text, id);
  if (!ev) return undefined;
  const at = typeof ev.verified_at === "string" ? ev.verified_at : ev.at;
  return typeof at === "string" ? at : "";
}

/** The evidence of a worktree on disk. */
const diskEvidence = (dir: string): View["evidence"] => (key, num) => evidenceAt(read(join(dir, ".ctx/evidence", key, `${num}.json`)), `${key}/${num}`);

/** REQ-LOOP-040 the first ticked task that has a Verify command and no valid evidence, or null */
function unproven(evidence: View["evidence"], change: string, lanes: { tasks: PlanTask[] }[]): string | null {
  const key = changeKey(change);
  const t = lanes.flatMap((l) => l.tasks).find((x) => x.done && parseVerify(x.body).command !== null && evidence(key, x.num) === undefined);
  return t ? `${key}/${t.num}` : null;
}

function read(path: string): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

function folders(dir: string): string[] {
  let names: string[];
  try {
    names = readdirSync(dir).sort(cmpStr);
  } catch {
    return [];
  }
  return names.filter((n) => {
    if (n === "archive" || n.startsWith(".")) return false;
    try {
      return statSync(join(dir, n)).isDirectory();
    } catch {
      return false;
    }
  });
}

/** The change name of a folder under `archive/`, without the date. */
function archivedName(folder: string): string {
  return changeFolder(`${CHANGES}/archive/${folder}/x.md`)?.name ?? folder;
}

/** The changes of one worktree on disk. An active folder wins over an archived one with its name. */
function diskView(dir: string, pattern: string, wanted: Set<string>): View {
  const changes = new Map<string, ChangeView>();
  const plan = (rel: string): Plan => {
    const text = read(join(dir, rel, "tasks.md"));
    return text === null ? NO_PLAN : parsePlan(text, pattern);
  };
  for (const name of folders(join(dir, CHANGES))) changes.set(name, { archived: false, plan: plan(`${CHANGES}/${name}`) });
  for (const folder of folders(join(dir, CHANGES, "archive"))) {
    const name = archivedName(folder);
    // an old archived plan matters only for a change that is active here
    if (!changes.has(name)) changes.set(name, { archived: true, plan: wanted.has(name) ? plan(`${CHANGES}/archive/${folder}`) : NO_PLAN });
  }
  return { changes, evidence: diskEvidence(dir) };
}

/**
 * The same facts of several commits (095/D6). Three calls of `git cat-file --batch` read them all: the change
 * folders, then the trees of the changes and the evidence, then the files. The result is null when git failed.
 * A commit with a listed object that git cannot give has no view.
 */
function commitViews(root: string, prefix: string, shas: string[], pattern: string, wanted: Map<string, Set<string>>): Map<string, View | null> | null {
  const names = new Set(wanted.keys());
  const lists = catObjects(root, shas.flatMap((s) => [`${s}:${prefix}${CHANGES}`, `${s}:${prefix}${CHANGES}/archive`]));
  if (!lists) return null;
  const bytes = (sha: string): number => sha.length / 2;

  // the folders that hold a plan we read, and the evidence folders
  const dirs: { sha: string; name: string; archived: boolean; oid: string }[] = [];
  shas.forEach((sha, i) => {
    const active = new Set<string>();
    for (const [at, archived] of [[2 * i, false], [2 * i + 1, true]] as const) {
      const tree = lists[at];
      if (!tree) continue;
      for (const e of treeEntries(tree, bytes(sha))) {
        if (!e.dir || (!archived && e.name === "archive")) continue;
        const name = archived ? archivedName(e.name) : e.name;
        if (archived && active.has(name)) continue;
        if (!archived) active.add(name);
        dirs.push({ sha, name, archived, oid: e.oid });
      }
    }
  });
  const read = dirs.filter((d) => !d.archived || names.has(d.name));
  // the open tasks of each key that is active here. A key that only a commit has wants all its evidence.
  const openNums = new Map<string, Set<string>>();
  for (const [name, nums] of wanted) openNums.set(changeKey(name), new Set([...(openNums.get(changeKey(name)) ?? []), ...nums]));
  const evidenceSpecs = shas.flatMap((sha) => {
    const keys = new Set([...names, ...dirs.filter((d) => d.sha === sha && !d.archived).map((d) => d.name)].map(changeKey));
    return [...keys].map((key) => ({ sha, key, spec: `${sha}:${prefix}.ctx/evidence/${key}` }));
  });
  const trees = catObjects(root, [...read.map((d) => d.oid), ...evidenceSpecs.map((e) => e.spec)]);
  if (!trees) return null;

  const broken = new Set<string>();
  const blobs: { sha: string; oid: string; take: (text: string) => void }[] = [];
  const changes = new Map(shas.map((s) => [s, new Map<string, ChangeView>()]));
  const evidence = new Map(shas.map((s) => [s, new Map<string, string>()]));
  for (const d of dirs) changes.get(d.sha)!.set(d.name, { archived: d.archived, plan: NO_PLAN });
  read.forEach((d, i) => {
    const tree = trees[i];
    if (!tree) return broken.add(d.sha);
    const file = treeEntries(tree, bytes(d.sha)).find((e) => e.name === "tasks.md" && !e.dir);
    if (file) blobs.push({ sha: d.sha, oid: file.oid, take: (text) => (changes.get(d.sha)!.get(d.name)!.plan = parsePlan(text, pattern)) });
  });
  evidenceSpecs.forEach(({ sha, key }, i) => {
    const tree = trees[read.length + i];
    if (!tree) return;
    for (const e of treeEntries(tree, bytes(sha))) {
      const num = e.name.replace(/\.json$/, "");
      if (!e.dir && (openNums.get(key)?.has(num) ?? true)) {
        blobs.push({ sha, oid: e.oid, take: (text) => {
          const at = evidenceAt(text, `${key}/${num}`);
          if (at !== undefined) evidence.get(sha)!.set(`${key}/${num}`, at);
        } });
      }
    }
  });
  const oids = [...new Set(blobs.map((b) => b.oid))];
  const contents = catObjects(root, oids);
  if (!contents) return null;
  const byOid = new Map(oids.map((o, i) => [o, contents[i]]));
  for (const b of blobs) {
    const content = byOid.get(b.oid);
    if (!content) broken.add(b.sha);
    else b.take(content.toString("utf8"));
  }
  return new Map(shas.map((s) => [s, broken.has(s) ? null : { changes: changes.get(s)!, evidence: (key, num) => evidence.get(s)!.get(`${key}/${num}`) }]));
}

/** One place with what its files and its commit say. */
interface Seen {
  place: Place;
  disk: View | null;
  /** the commit, or null when git cannot read it */
  head: View | null;
  /** the current task of a worktree */
  current: string | null;
  /** the start of that task, or null */
  started: string | null;
}

/** REQ-LOOP-033 a damaged current.json counts as no current task. */
function currentOf(dir: string): { current: string | null; started: string | null } {
  const text = (v: unknown): string | null => (typeof v === "string" ? v : null);
  try {
    const v = JSON.parse(readFileSync(join(dir, ".ctx/current.json"), "utf8")) as { task?: unknown; started_at?: unknown };
    return { current: text(v.task), started: text(v.started_at) };
  } catch {
    return { current: null, started: null };
  }
}

function seePlaces(root: string, pattern: string, wanted: Map<string, Set<string>>, warn: (line: string) => void): Seen[] {
  const { places, prefix } = clonePlaces(root, warn);
  if (places.length === 0) return [];
  const shas = [...new Set(places.map((p) => p.sha).filter(Boolean))];
  let heads = commitViews(root, prefix, shas, pattern, wanted);
  // one bad object fails the whole call, so read the commits one by one
  heads ??= new Map(shas.map((s) => [s, commitViews(root, prefix, [s], pattern, wanted)?.get(s) ?? null]));
  const names = new Set(wanted.keys());
  return places.map((place) => {
    const head = place.sha ? (heads.get(place.sha) ?? null) : null;
    if (place.sha && !head) warn(`specctx: cannot read ${place.label}. The result does not include all of it.`);
    return { place, head, disk: place.dir ? diskView(place.dir, pattern, names) : null, ...(place.dir ? currentOf(place.dir) : { current: null, started: null }) };
  });
}

/** The same requirements, in any order. */
const sameReqs = (a: string[], b: string[]): boolean => [...new Set(a)].sort(cmpStr).join() === [...new Set(b)].sort(cmpStr).join();

/** The task of a view with the change folder, the number, and the cited requirements of this one (REQ-LOOP-031). */
function match(view: View | null, change: string, t: PlanTask): { done: boolean; archived: boolean } | null {
  const c = view?.changes.get(change);
  const task = c?.plan.lanes.find((l) => l.group === t.group)?.tasks.find((x) => x.num === t.num);
  return task && sameReqs(task.reqs, t.reqs) ? { done: task.done, archived: c!.archived } : null;
}

const laneIn = (view: View | null, change: string, group: string): PlanLane | undefined => view?.changes.get(change)?.plan.lanes.find((l) => l.group === group);

/** true when the view closed the task. An archived change closed each task. */
function closedIn(view: View | null, change: string, t: PlanTask, reopened: string | undefined): boolean {
  const m = match(view, change, t);
  if (!m) return false;
  if (m.archived) return true;
  if (!m.done) return false;
  const at = view!.evidence(changeKey(change), t.num);
  return at !== undefined && !(reopened !== undefined && at < reopened);
}

/** REQ-LOOP-031 what one place does with the open tasks of a lane, or null when it does not hold it. */
function holder(s: Seen, change: string, group: string, open: PlanTask[], reopened: Map<string, string>): Holder | null {
  const key = changeKey(change);
  const at = (t: PlanTask): string | undefined => reopened.get(`${key}/${t.num}`);
  const head = (t: PlanTask): boolean => closedIn(s.head, change, t, at(t));
  // for a commit that HEAD here contains, only work with no commit counts
  const disk = (t: PlanTask): boolean => closedIn(s.disk, change, t, at(t)) && !(s.place.contained && head(t));
  const commit = (t: PlanTask): boolean => !s.place.contained && head(t);
  const running = open.find((t) => s.current === `${key}/${t.num}` && match(s.disk, change, t)?.archived === false);
  const closed = open.filter((t) => disk(t) || commit(t));
  if (!running && closed.length === 0) return null;
  const committed = open.length > 0 && open.every(commit);
  const { label, merge, sha } = s.place;
  return {
    label,
    running: running ? `${key}/${running.num}` : null,
    closed: closed.map((t) => `${key}/${t.num}`),
    committed,
    uncommitted: !committed && s.disk !== null && open.length > 0 && open.every((t) => closedIn(s.disk, change, t, at(t))),
    merge,
    from: merge === sha.slice(0, 7) ? `commit ${merge}` : `branch ${merge}`,
    files: (laneIn(s.disk, change, group) ?? laneIn(s.head, change, group))?.files ?? [],
  };
}

/** REQ-LOOP-035 the plan stop of a change, as `next` reads it (034/D1, 048/D4). Null when the change may start. */
function approvalStop(questions: StoredQuestion[], change: string, started: boolean): Stop | null {
  const newest = newestQuestion(questions.filter((q) => q.stage === "plan" && q.task === change && q.status === "resolved"));
  if (newest?.verdict === "rejected") return { kind: "approval", lane: null, why: `the plan was rejected in question ${newest.n}` };
  if (started || newest?.verdict === "approved") return null;
  return { kind: "approval", lane: null, why: "waits for the plan approval" };
}

/** REQ-LOOP-041 the first open question on one of these tasks, or undefined. */
const askedOn = (questions: StoredQuestion[], key: string, tasks: PlanTask[]): StoredQuestion | undefined =>
  questions.find((q) => q.status === "open" && tasks.some((t) => q.task === `${key}/${t.num}`));

/** REQ-LOOP-041 a question on the whole change that is not its archive question. The approval stop tells a plan question. */
const askedAbout = (questions: StoredQuestion[], change: string): StoredQuestion | undefined =>
  questions.find((q) => q.status === "open" && q.stage !== "plan" && q.stage !== "archive" && (q.task === change || q.task === changeKey(change)));

const answerTo = (q: StoredQuestion, all: StoredQuestion[], place = ""): Stop => ({ kind: "question", lane: null, why: `waits for the answer to question ${printName(q, all)}${place}` });

const idOf = (change: string, group: string): string => `${changeKey(change)}/${group}`;

/** REQ-LOOP-035 true when the lane holds its files back. `task start` names the same lanes (REQ-LOOP-033). */
export function holdsFiles(l: Lane): boolean {
  return l.here ? l.holders.length > 0 || l.current !== null : l.holders.some((h) => h.running !== null);
}

/** Read all facts once. `warn` gets one line for each place that git cannot read. */
export function readLanes(root: string, cfg: Config, warn: (line: string) => void): LaneFacts {
  const pattern = cfg.ids.task_pattern;
  const local = folders(join(root, CHANGES));
  const archived = folders(join(root, CHANGES, "archive")).map(archivedName);
  const plans = new Map(local.map((c) => {
    const text = read(join(root, CHANGES, c, "tasks.md"));
    return [c, text === null ? NO_PLAN : parsePlan(text, pattern)];
  }));
  const wanted = new Map([...plans].map(([c, p]) => [c, new Set(p.lanes.flatMap((l) => l.tasks.filter((t) => !t.done).map((t) => t.num)))]));
  const seen = seePlaces(root, pattern, wanted, warn);
  const { current } = currentOf(root);
  const reopened = new Map<string, string>();
  for (const [change, nums] of wanted) {
    for (const num of nums) {
      const id = idOf(change, num);
      const rec = readRecord(root, { id });
      if (rec) reopened.set(id, rec.at);
    }
  }

  const lanes: Lane[] = [];
  const plan = new Map<Lane, AfterItem[]>();
  const add = (change: string, p: Plan, only: string | null): void => {
    const here = only === null;
    for (const l of p.lanes) {
      const open = here ? l.tasks.filter((t) => !t.done) : l.tasks;
      const items = waitsFor(p, l);
      const lane: Lane = {
        id: idOf(change, l.group),
        change,
        group: l.group,
        title: l.title,
        here,
        only,
        after: items.map((i) => (i.kind === "group" ? idOf(change, i.group) : i.kind === "lane" ? idOf(i.change, i.group) : i.change)),
        files: l.files,
        tasks: l.tasks,
        open,
        current: here ? (open.map((t) => `${changeKey(change)}/${t.num}`).find((id) => id === current) ?? null) : null,
        holders: open.length ? seen.map((s) => holder(s, change, l.group, open, here ? reopened : new Map())).filter((h): h is Holder => h !== null) : [],
      };
      lanes.push(lane);
      plan.set(lane, items);
    }
  };
  for (const [change, p] of plans) add(change, p, null);

  // a change that only another place has (095/D6). One that is archived here is done.
  const foreign = new Map<string, { plan: Plan; from: string }>();
  for (const s of seen) {
    for (const view of [s.disk, s.head]) {
      for (const [name, c] of view?.changes ?? []) {
        // a change that a contained commit has and this worktree does not have is old
        if (c.archived || plans.has(name) || archived.includes(name) || (s.place.contained && s.head?.changes.has(name))) continue;
        if (!foreign.has(name)) foreign.set(name, { plan: c.plan, from: s.place.label });
      }
    }
  }
  for (const change of [...foreign.keys()].sort(cmpStr)) add(change, foreign.get(change)!.plan, foreign.get(change)!.from);

  const get = (id: string): Lane | undefined => lanes.find((l) => l.id === id);

  const questions = readQuestions(root);
  // REQ-LOOP-041 an agent asks in its own worktree, and the work waits here too. An answer in any place ends the question.
  const asked = seen.flatMap((s): { label: string; all: StoredQuestion[] }[] => {
    if (s.place.dir === null) return [];
    try {
      return [{ label: s.place.label, all: readQuestions(s.place.dir) }];
    } catch (e) {
      warn(`specctx: cannot read the questions of ${s.place.label}: ${(e as Error).message}.`);
      return [];
    }
  });
  const known = new Set([...questions, ...asked.flatMap((o) => o.all.filter((q) => q.status === "resolved"))].map((q) => q.key));
  const elsewhere = asked.map(({ label, all }) => ({ label, questions: all.filter((q) => q.status === "open" && !known.has(q.key)) }));
  /**
   * REQ-LOOP-041 the question that holds a lane: on the change, or on its next open task or a task before it. A current
   * task waits only for its own question, so a question on a later task does not stop it.
   */
  const questionStop = (lane: Lane): Stop | null => {
    const key = changeKey(lane.change);
    const about = askedAbout(questions, lane.change);
    if (about) return answerTo(about, questions);
    const at = lane.current ?? `${key}/${lane.open[0]!.num}`;
    const until = lane.tasks.findIndex((t) => `${key}/${t.num}` === at) + 1;
    const own = askedOn(questions, key, lane.tasks.slice(lane.current === null ? 0 : until - 1, until));
    if (own) return answerTo(own, questions);
    for (const o of elsewhere) {
      const q = askedAbout(o.questions, lane.change) ?? askedOn(o.questions, key, lane.open.filter((t) => `${key}/${t.num}` === at));
      if (q) return answerTo(q, o.questions, ` in ${o.label}`);
    }
    return null;
  };
  const evidenceHere = diskEvidence(root);
  // REQ-LOOP-035 a lane holds its files back while it runs or waits for a merge. A change on a branch only holds nothing.
  const holds = lanes.filter(holdsFiles).flatMap((lane): Hold[] => [
    ...(lane.here ? [lane.files] : []),
    ...lane.holders.filter((h) => lane.here || h.running !== null).map((h) => h.files),
  ].map((files) => ({ id: lane.id, lane, place: null, files })));
  // REQ-LOOP-038 a current task that is no open task here holds the files that the plan of its worktree names (103/D2)
  for (const s of seen) {
    if (s.current === null) continue;
    const num = s.current.slice(s.current.indexOf("/") + 1);
    for (const [change, c] of s.disk?.changes ?? []) {
      if (c.archived || changeKey(change) !== s.current.split("/")[0]) continue;
      const there = c.plan.lanes.find((l) => l.tasks.some((t) => t.num === num));
      if (!there || (archived.includes(change) && !plans.has(change))) continue;
      const id = idOf(change, there.group);
      if (lanes.some((l) => l.id === id && l.change === change && l.holders.some((h) => h.label === s.place.label && h.running === s.current))) continue;
      const task = there.tasks.find((t) => t.num === num)!;
      const mine = plans.get(change)?.lanes.flatMap((l) => l.tasks).find((t) => t.num === num);
      if (mine?.done && sameReqs(mine.reqs, task.reqs)) {
        // closed here. `at` is the close, and a later reverify does not move it.
        const at = validEvidence(read(join(root, ".ctx/evidence", `${s.current}.json`)), s.current)?.at;
        if (s.started === null || (typeof at === "string" && s.started <= at)) continue;
      }
      holds.push({ id, lane: null, place: s.place.label, files: there.files });
    }
  }
  // a change with no task is still in planning, so it is not finished
  const finished = (change: string): boolean => {
    const { lanes: ls } = plans.get(change)!;
    return ls.length > 0 && ls.every((l) => l.tasks.every((t) => t.done));
  };
  /** why one item of an `After:` line still holds, or null */
  const orderStop = (change: string, item: AfterItem): Stop | null => {
    const name = item.kind === "group" ? change : [...plans.keys()].find((c) => matchesChange(c, item.change));
    const label = item.kind === "group" ? idOf(change, item.group) : item.kind === "lane" ? idOf(item.change, item.group) : item.change;
    const holds: Stop = { kind: "order", lane: label, why: `waits for ${label}` };
    if (name === undefined) {
      const done = item.kind !== "group" && archived.some((a) => matchesChange(a, item.change));
      return done ? null : { ...holds, why: `waits for ${label}, which this worktree does not have` };
    }
    // REQ-LOOP-040 a tick alone never frees another change. In one plan `next` repairs it first (103/D6).
    if (item.kind !== "group") {
      const id = unproven(evidenceHere, name, itemLanes(plans.get(name)!, item));
      if (id) return { ...holds, repair: true, why: `waits for ${id}, which has no valid evidence here. Run ${runCommand(cfg.cli.run, `next --change ${changeKey(name)}`)}` };
    }
    const lane = item.kind === "change" ? null : plans.get(name)!.lanes.find((l) => l.group === item.group);
    if (item.kind === "change" ? !finished(name) : !lane?.tasks.every((t) => t.done)) return holds;
    // REQ-LOOP-041 the answer can open a closed task again
    const asked = askedOn(questions, changeKey(name), itemLanes(plans.get(name)!, item).flatMap((l) => l.tasks)) ?? (item.kind === "group" ? undefined : askedAbout(questions, name));
    return asked ? answerTo(asked, questions) : null;
  };
  const overlapStops = (lane: Lane): Stop[] => {
    const told = new Set<Lane | Hold>();
    return holds.flatMap((h): Stop[] => {
      const from = h.lane ?? h;
      if (from === lane || told.has(from)) return [];
      const shared = overlapOf(lane.files, h.files);
      if (!shared) return [];
      told.add(from);
      const why = shared.length ? `shares ${shared[0]} with ${h.id}`
        : lane.files.length === 0 ? `its tasks name no file, so it overlaps ${h.id}`
          : `the tasks of ${h.id} name no file, so it overlaps`;
      // `lane` stays null for a task that is not open here, so no reader takes the holder of the lane here for it
      return [h.lane ? { kind: "overlap", lane: h.id, why } : { kind: "overlap", lane: null, why: `${why}. Lane ${h.id} runs in ${h.place}` }];
    });
  };
  const stops = new Map(lanes.map((lane): [Lane, Stop[]] => {
    if (!lane.here || lane.open.length === 0) return [lane, []];
    const p = plans.get(lane.change)!;
    const started = p.lanes.some((l) => l.tasks.some((t) => t.done)) || (current !== null && current.split("/")[0] === changeKey(lane.change));
    const approval = approvalStop(questions, lane.change, started);
    const order = plan.get(lane)!.map((i) => orderStop(lane.change, i)).filter((s): s is Stop => s !== null);
    const question = questionStop(lane);
    return [lane, [...(approval ? [approval] : []), ...(question ? [question] : []), ...order, ...overlapStops(lane)]];
  }));
  return { holds, lanes, get, stops, foreign: new Map([...foreign].map(([name, f]) => [name, f.from])),
    trees: seen.flatMap((s) => (s.place.dir === null ? [] : [{ label: s.place.label, dir: s.place.dir }])), questions: elsewhere };
}

/** REQ-LOOP-041 a question on the change or on a task of it that is open only in another worktree. A plan or archive question is none. */
export function questionElsewhere(facts: LaneFacts, change: string): { label: string; n: string; text: string } | null {
  for (const o of facts.questions) {
    const q = askedAbout(o.questions, change) ?? o.questions.find((x) => x.task.startsWith(`${changeKey(change)}/`));
    if (q) return { label: o.label, n: printName(q, o.questions), text: q.text };
  }
  return null;
}

/** REQ-LOOP-031 the other places that hold the lane. `next`, `task start`, and `lanes` all ask this (095/D5). */
export function holdersOf(facts: LaneFacts, id: string): Holder[] {
  return facts.get(id)?.holders ?? [];
}

/**
 * REQ-LOOP-035 what stops the lane here: the approval, then a question, then the order, then each overlap.
 * `task start` refuses only the kind `overlap` (REQ-LOOP-033). The lane itself never stops it.
 */
export function stopsOf(facts: LaneFacts, id: string): Stop[] {
  const lane = facts.get(id);
  return (lane && facts.stops.get(lane)) ?? [];
}

/**
 * REQ-LOOP-038 the lanes behind an overlap stop of a lane. The ID in the stop is not enough, because two changes can
 * have one key.
 */
export function heldBy(facts: LaneFacts, id: string, stop: Stop): Lane[] {
  const lane = facts.get(id);
  if (!lane || stop.kind !== "overlap" || stop.lane === null) return [];
  return [...new Set(facts.holds.flatMap((h) => (h.id === stop.lane && h.lane !== null && h.lane !== lane && overlapOf(lane.files, h.files) ? [h.lane] : [])))];
}

/** REQ-LOOP-035 the one state of a lane. Pass the lane when two changes on other branches can have one key. */
export function stateOf(facts: LaneFacts, of: Lane | string): StateOf {
  const lane = typeof of === "string" ? facts.get(of)! : of;
  const is = (state: LaneState, where: string[] = [], why: string | null = null, merge: string | null = null): StateOf => ({ state, where, why, merge });
  if (lane.here && lane.open.length === 0) return is("done");
  const committed = lane.holders.find((h) => h.committed);
  if (committed) return is("merge", [committed.from], null, committed.merge);
  const stop = facts.stops.get(lane)?.[0];
  // REQ-LOOP-041 the agent here waits for the answer too
  if (!lane.holders.length && lane.current !== null && stop?.kind === "question") return is("waiting", [], stop.why);
  if (lane.holders.length || lane.current !== null) {
    const where = [...lane.holders.map((h) => h.label), ...(lane.current !== null ? ["here"] : [])];
    return is("running", where, lane.holders.some((h) => h.uncommitted) ? "finished, not committed" : null);
  }
  if (lane.only !== null) return is("waiting", [], `only in ${lane.only}`);
  return stop ? is("waiting", [], stop.why) : is("ready");
}

/** REQ-LOOP-032 REQ-LOOP-036 the ready lanes that can start at the same moment. Two lanes with one common file count once. */
export function startable(facts: LaneFacts, lanes: Lane[]): Lane[] {
  const free: Lane[] = [];
  for (const l of lanes) if (stateOf(facts, l).state === "ready" && !free.some((other) => overlapOf(l.files, other.files))) free.push(l);
  return free;
}

/** Another worktree whose agent waits for the work of this one. */
export interface Waiter {
  /** `worktree <path>` */
  label: string;
  /** the folder of the project there */
  dir: string;
  /** the time of its last `next` */
  since: string;
  /** true when it finished a lane with no commit, so a merge can fail there */
  uncommitted: boolean;
}

export interface MergeFirst {
  /** the lanes that can start here */
  lanes: Lane[];
  waiters: Waiter[];
  /** what `git merge` takes in the other worktree */
  merge: string;
  /** true when the tasks.md that closes the lanes differs from the commit here */
  uncommitted: boolean;
}

/** the lanes of a plan that an item of an `After:` line names */
const itemLanes = (plan: Plan, item: AfterItem): PlanLane[] => (item.kind === "change" ? plan.lanes : plan.lanes.filter((l) => l.group === item.group));

/** true when one view closed what an item of an `After:` line names */
function itemDone(view: View, change: string, item: AfterItem): boolean {
  const name = item.kind === "group" ? change : [...view.changes.keys()].find((c) => matchesChange(c, item.change));
  const c = name === undefined ? undefined : view.changes.get(name);
  if (!c) return false;
  if (c.archived) return true;
  const lanes = itemLanes(c.plan, item);
  if (item.kind !== "group" && unproven(view.evidence, name!, lanes)) return false;
  return lanes.length > 0 && lanes.every((l) => l.tasks.every((t) => t.done));
}

/**
 * REQ-LOOP-036 the merge that must come before this lane, or null. An agent in another worktree found no free lane,
 * and each lane that can start here needs work that only this worktree closed (097/D2, 097/D6). The stop comes once (097/D4).
 */
export function mergeFirst(root: string, cfg: Config, facts: LaneFacts, lane: Lane): MergeFirst | null {
  if (lane.tasks.some((t) => t.done)) return null;
  const lanes = startable(facts, facts.lanes.filter((l) => l.here && l.change === lane.change));
  if (lanes.length < 2 || !canStop(root)) return null;
  const pattern = cfg.ids.task_pattern;
  const plan = parsePlan(read(join(root, CHANGES, lane.change, "tasks.md")) ?? "", pattern);
  const items = lanes.map((l) => waitsFor(plan, plan.lanes.find((x) => x.group === l.group)!));
  const none = new Set<string>();
  const waiters: Waiter[] = [];
  for (const t of facts.trees) {
    const since = loopSeen(t.dir)?.waitsSince;
    if (!since) continue;
    const view = diskView(t.dir, pattern, none);
    if (view.changes.get(lane.change)?.archived !== false) continue;
    if (items.every((of) => of.some((i) => !itemDone(view, lane.change, i)))) {
      const uncommitted = facts.lanes.some((l) => l.holders.some((h) => h.label === t.label && h.uncommitted));
      waiters.push({ ...t, since, uncommitted });
    }
  }
  if (!waiters.length) return null;
  // the box of a closed task is in tasks.md. An item of another change can be in any of them. Git takes each path literally.
  const other = items.some((of) => of.some((i) => i.kind !== "group"));
  const head = headHere(root, other
    ? [...folders(join(root, CHANGES)).map((c) => `${CHANGES}/${c}/tasks.md`), `${CHANGES}/archive`]
    : [`${CHANGES}/${lane.change}/tasks.md`]);
  return head && { lanes, waiters, merge: head.merge, uncommitted: head.dirty };
}
