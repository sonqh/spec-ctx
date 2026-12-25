// REQ-QRY-003 REQ-QRY-036 REQ-QRY-043 canonical text with one provenance line per block, in a fixed order, within a budget.
import { statSync } from "node:fs";
import { isAbsolute, join, normalize } from "node:path";
import { canon, ownChangeFirst, poolOf } from "../index/canonical.ts";
import { blockRange, readText } from "../index/scan.ts";
import type { Entry } from "../index/types.ts";
import { Trust, provenanceClass, taggedReq } from "./trust.ts";
import { cmpStr, cmpTuple, cpLen, pyStrip, splitLines } from "../util/pystr.ts";
import type { ChangeRules } from "../index/changepath.ts";
import { deltaReqs, mainIndex, type MainIndex } from "./deltas.ts";
import { folderOf } from "./links.ts";
import { runCommand } from "../runcmd.ts";
import { KIND_RANK, mainVersion, walkFound, type Hit } from "./related.ts";
import { wordScores } from "./rank.ts";

export class Lines {
  private cache = new Map<string, string[]>();
  private root: string;
  constructor(root: string) {
    this.root = root;
  }
  get(rpath: string): string[] {
    let l = this.cache.get(rpath);
    if (!l) this.cache.set(rpath, (l = splitLines(readText(join(this.root, rpath)))));
    return l;
  }
}

/** Markdown text of an entry. Code and test entries print no body, only their provenance line. */
export function blockText(e: Entry, files: Lines): string {
  // REQ-QRY-009 a capability or a change prints its provenance line only
  if (e.kind === "code" || e.kind === "test" || e.kind === "cap" || e.kind === "change") return "";
  const lines = files.get(e.file);
  const start = e.line - 1;
  if (e.kind === "task") return pyStrip(lines[start] ?? "") + "\n";
  if (e.kind === "decision") {
    const out = [lines[start] ?? ""];
    for (const line of lines.slice(start + 1)) {
      if (!pyStrip(line) || line.startsWith("- ") || line.startsWith("#")) break;
      out.push(line);
    }
    return rstrip(out.join("\n")) + "\n";
  }
  const [s, end] = blockRange(lines, start);
  return rstrip(lines.slice(s, end).join("\n")) + "\n";
}

function rstrip(s: string): string {
  const t = pyStrip("x" + s);
  return t.slice(1);
}

export function provenance(e: Entry, reason: string, trust = ""): string {
  return `-- ${e.id} | ${e.file}:${e.line} | ${e.status} | ${reason}${trust}\n`;
}

/** REQ-JRN-002 the ID of a provenance line, or null. It anchors on the start of `provenance()` (057/D3). */
export function parseProvenance(line: string): string | null {
  const m = /^-- (\S+) \| /.exec(line);
  return m ? m[1]! : null;
}

/** REQ-QRY-004 the canonical blocks of requirements, joined by one blank line, with no provenance line. */
export function reqBlocks(root: string, reqs: Entry[]): string {
  const files = new Lines(root);
  return reqs.map((e) => blockText(e, files)).join("\n");
}

// REQ-QRY-019 the completeness fields. complete says that no card and no body dropped, not that the text fits.
/** REQ-QRY-026 one printed block of the bundle, in print order */
export interface BlockInfo {
  id: string;
  file: string;
  line: number;
  status: string;
  reason: string;
  provenance: string;
  evidence: string | null;
}

export interface BundleResult {
  text: string;
  /** The IDs that lost their card, in print order. */
  omitted: string[];
  /** REQ-QRY-020 the IDs whose card ends with the marker, in print order. */
  body_omitted: string[];
  /** The code point length of text, with the trailer lines. */
  chars: number;
  /** null in block mode, where no budget applies (050/D6). */
  budget: number | null;
  complete: boolean;
  /** REQ-QRY-026 the code point length of the printed blocks, the figure of the budget */
  used: number;
  /** REQ-QRY-026 the printed blocks in print order, empty in block mode */
  blocks: BlockInfo[];
}

/** REQ-QRY-012 the budget class of a block (046/D7). A lower class keeps its place first. */
function budgetClass(e: Entry, requested: boolean, hit: Hit | undefined): number {
  if (requested) return 0;
  if (!hit || hit.depth >= 2) return 3;
  if (e.kind === "code" || e.kind === "test") return 1;
  if (e.kind === "decision" && e.status === "archived") return 3;
  return 2;
}

export interface BundleOpts {
  all?: boolean;
  /** 047/D5 the task entry that the caller found. It wins over a task with the same ID that canon() holds. */
  task?: Entry;
  /** REQ-IDX-015 the change rules of `[scan] changes`. The default reads `openspec/changes`. */
  rules?: ChangeRules;
  /** REQ-QRY-041 the requested task and the requirements that its line cites, with no walk (106/D1) */
  directOnly?: boolean;
  /** REQ-CLI-010 the prefix of the command that a note names. The default is `specctx`. */
  run?: string;
}

/**
 * REQ-QRY-041 the one version of a cited requirement (106/D3). The change of an active task comes first, then the
 * main spec, then the canonical copy.
 */
function oneVersion(entries: Entry[], ids: Map<string, Entry>, id: string, task: Entry, rules?: ChangeRules): Entry {
  const folder = task.file.includes("/archive/") ? undefined : folderOf(task.file, rules);
  const copies = entries.filter((e) => e.kind === "req" && e.id === id && e.status !== "removed");
  return copies.find((e) => folder && e.file.startsWith(`${folder}/`)) ?? copies.find((e) => e.change === "main") ?? ids.get(id)!;
}

/** REQ-QRY-041 the note of a direct only run, or an empty string. It names the cited IDs that the index lacks (106/D4). */
function directNote(ids: Map<string, Entry>, task: Entry, run: string): string {
  const missing = [...new Set(task.refs)].filter((r) => ids.get(r)?.kind !== "req").sort(cmpStr);
  if (missing.length) {
    const head = missing.slice(0, -1).join(", ");
    const names = head ? `${head}${missing.length > 2 ? "," : ""} and ${missing.at(-1)}` : missing[0];
    return `note: ${task.id} cites ${names}, which the index does not hold. Run ${runCommand(run, "check --strict")}.\n`;
  }
  return task.refs.length ? "" : `note: ${task.id} cites no requirement that the index holds. With --direct-only, only the task prints. Add a [REQ-...] citation.\n`;
}

/** REQ-QRY-043 the place of each requirement of the change, by the words that it shares with the uncited tasks. Equal scores go by ID. */
function wordOrder(found: Map<string, Hit>, ids: Map<string, Entry>, uncited: Entry[], files: Lines): Map<string, number> {
  const own = [...found].filter(([x, h]) => ids.get(x)?.kind === "req" && /^delta (?:in|of) /.test(h.reason)).map(([x]) => ids.get(x)!);
  const body = (e: Entry): string => blockText(e, files).split("\n").slice(1).join("\n");
  const scores = wordScores(own.map((e) => ({ title: e.title, text: body(e) })), uncited.map((t) => t.title.split("Verify:")[0]).join("\n"));
  const sorted = own.map((e, k) => ({ id: e.id, score: scores[k]! })).sort((a, b) => b.score - a.score || cmpStr(a.id, b.id));
  return new Map(sorted.map((x, k) => [x.id, k]));
}

/**
 * REQ-QRY-022 the note of an uncited task. `ranked` is the count of the requirements that REQ-QRY-043 put in order. A
 * project with no requirement ID has nothing to cite.
 */
function uncitedNote(entries: Entry[], task: string, ranked: number): string {
  const from = ranked > 1
    ? "The requirements of its change print in the order of the words that they share with the task. This order is a guess."
    : "The blocks come from its change and the paths it names.";
  const ask = entries.some((e) => e.kind === "req" && !e.named) ? " Add a [REQ-...] citation." : "";
  return `note: ${task} cites no requirement that the index holds. ${from}${ask}\n`;
}

/** REQ-QRY-041 the blocks of the cited requirements of one task, in ID order, all in class 0. */
function citedBlocks(entries: Entry[], ids: Map<string, Entry>, task: Entry, rules?: ChangeRules): [Entry, string, number][] {
  const cited = [...new Set(task.refs)].filter((r) => ids.get(r)?.kind === "req").sort(cmpStr);
  return cited.map((r) => [oneVersion(entries, ids, r, task, rules), `ref from ${task.id}`, 0]);
}

/**
 * REQ-QRY-016 REQ-QRY-017 the requirements that the task cites or that the file tags, and the code and test
 * entries of each, from one pass over the pool (047/D3, 047/D7). The entries get depth 1.
 */
function reach(entries: Entry[], ids: Map<string, Entry>, wanted: string[], all: boolean): { cited: string[]; lines: Map<string, Hit> } {
  const cited: string[] = [];
  const tagged: string[] = [];
  const add = (list: string[], r: string): void => {
    if (ids.get(r)?.kind === "req" && !cited.includes(r) && !tagged.includes(r)) list.push(r);
  };
  const pool = poolOf(entries, all);
  for (const i of wanted) {
    const e = ids.get(i);
    if (e?.kind === "task") for (const r of e.refs) add(cited, r);
    // a requested input that is no ID is a path. Only the tags of the file count, not a mention in a task line.
    else if (!e) for (const x of pool) if (x.file === i && (x.kind === "code" || x.kind === "test")) for (const r of x.refs) add(tagged, r);
  }
  const lines = new Map<string, Hit>();
  if (!cited.length && !tagged.length) return { cited, lines };
  const want = new Set([...cited, ...tagged]);
  const back = new Map<string, Entry[]>();
  for (const x of pool) {
    if (x.kind !== "code" && x.kind !== "test") continue;
    for (const r of x.refs) {
      if (!want.has(r)) continue;
      let l = back.get(r);
      if (!l) back.set(r, (l = []));
      l.push(x);
    }
  }
  for (const r of [...cited, ...tagged]) {
    for (const x of (back.get(r) ?? []).sort((a, b) => cmpStr(a.id, b.id))) {
      if (!lines.has(x.id)) lines.set(x.id, { reason: `${x.kind === "code" ? "implements" : "covers"} ${r}`, depth: 1 });
    }
  }
  return { cited, lines };
}

export function bundle(root: string, entries0: Entry[], wanted: string[], budget: number, depth0: number, opts: BundleOpts = {}): BundleResult {
  const all = !!opts.all;
  // REQ-QRY-041 depth 0 turns off the walk and its additions. The cited requirements come in below.
  const depth = opts.directOnly ? 0 : depth0;
  // 047/D5 the entry that the caller found stands for its ID. It goes last, so canon() holds it.
  const picked = opts.task && canon(entries0).get(opts.task.id) !== opts.task ? [...entries0.filter((e) => e !== opts.task), opts.task] : entries0;
  const entries = ownChangeFirst(picked, wanted, opts.rules);
  const ids = canon(entries);
  const files = new Lines(root);
  // REQ-QRY-022 REQ-QRY-036 REQ-QRY-043 the requested tasks that cite no requirement that the index holds. Depth 0 adds nothing for them.
  const uncited = depth < 1 ? [] : wanted.filter((w) => ids.get(w)?.kind === "task" && !ids.get(w)!.refs.some((x) => ids.get(x)?.kind === "req"));
  // block, reason, class. The array is in print order.
  const blocks: [Entry, string, number][] = [];
  for (const i of wanted) {
    // REQ-QRY-005 a path has no block of its own. Its links come from related below.
    if (!ids.has(i)) continue;
    const copies = [ids.get(i)!];
    if (all) copies.push(...entries.filter((e) => e.id === i && !e.canonical));
    for (const e of copies) blocks.push([e, "requested", 0]);
    // REQ-QRY-010 the main version of a modified requirement, also for a requested ID
    const m = all ? undefined : mainVersion(entries, i, opts.rules);
    if (m) blocks.push([m, `main version of ${i}`, 0]);
  }
  // REQ-QRY-018 the count of blocks that the loop above pushed. They print first and always stay.
  const pinned = blocks.length;
  // REQ-QRY-041 the caller takes one task input
  if (opts.directOnly) blocks.push(...citedBlocks(entries, ids, ids.get(wanted[0]!)!, opts.rules));
  const found = new Map<string, Hit>();
  for (const i of opts.directOnly ? [] : wanted) {
    // decisions that reference a requested ID are included at every depth, as depth 1.
    // REQ-QRY-016 They replace a deeper hit, which the walk for an earlier requested ID can leave (048/D1).
    for (const e of entries) {
      // REQ-QRY-014 a requested decision prints once, as requested (050/D10)
      if (e.kind !== "decision" || !e.refs.includes(i) || wanted.includes(e.id)) continue;
      const cur = found.get(e.id);
      if (!cur || cur.depth > 1) found.set(e.id, { reason: `decision for ${i}`, depth: 1 });
    }
    for (const [r, hit] of walkFound(entries, i, depth, all, opts.rules)) {
      if (!wanted.includes(r) && !found.has(r)) found.set(r, hit);
    }
  }
  // REQ-QRY-016 REQ-QRY-017 the cited requirements, their decisions, and the lines of the requirements of a task or a file
  const r = depth >= 1 ? reach(entries, ids, wanted, all) : { cited: [] as string[], lines: new Map<string, Hit>() };
  const citedSet = new Set(r.cited);
  for (const t of wanted) {
    const te = ids.get(t);
    if (te?.kind !== "task") continue;
    for (const c of te.refs) if (citedSet.has(c) && !wanted.includes(c) && !found.has(c)) found.set(c, { reason: `ref from ${t}`, depth: 1 });
  }
  // REQ-QRY-036 a task that cites no indexed requirement gets the main requirements of its change deltas. A card that the walk reached keeps its reason.
  if (uncited.length) {
    const reqIds = new Set(entries.filter((e) => e.kind === "req").map((e) => e.id));
    // one lazy read of the main specs for every task of this call
    let mainCache: MainIndex | undefined;
    const main = (): MainIndex => (mainCache ??= mainIndex(root, entries));
    for (const t of uncited) {
      for (const d of deltaReqs(root, entries, ids.get(t)!, reqIds, main, opts.rules)) {
        if (!wanted.includes(d) && !found.has(d)) found.set(d, { reason: `delta of ${t.split("/")[0]}`, depth: 1 });
      }
    }
  }
  for (const c of r.cited) {
    for (const e of entries) {
      if (e.kind !== "decision" || !e.refs.includes(c) || wanted.includes(e.id)) continue;
      const cur = found.get(e.id);
      if (!cur || cur.depth > 1) found.set(e.id, { reason: `decision for ${c}`, depth: 1 });
    }
  }
  for (const [id, hit] of r.lines) {
    const cur = found.get(id);
    if (!wanted.includes(id) && (!cur || cur.depth > 1)) found.set(id, hit);
  }
  const place = uncited.length ? wordOrder(found, ids, uncited.map((t) => ids.get(t)!), files) : new Map<string, number>();
  // scenarios print inside their requirement
  const tail = [...found.keys()].filter((x) => ids.has(x) && ids.get(x)!.kind !== "scn");
  const order = (x: string): [number, number, string] => [KIND_RANK[ids.get(x)!.kind] ?? 9, place.get(x) ?? place.size, x];
  tail.sort((a, b) => cmpTuple(order(a), order(b)));
  for (const r2 of tail) {
    const hit = found.get(r2)!;
    const e = ids.get(r2)!;
    const cls = citedSet.has(r2) ? 0 : budgetClass(e, false, hit);
    blocks.push([e, hit.reason, cls]);
    const m = all ? undefined : mainVersion(entries, r2, opts.rules);
    // REQ-QRY-043 the task builds the pending text, so the main text of a requirement that only the word order gives comes last
    if (m) blocks.push([m, `main version of ${r2}`, place.has(r2) && cls ? 3 : cls]);
  }
  // REQ-QRY-020 one state per block: 0 none, 1 card, 2 full. The fill sets it and the output reads it in print order.
  // REQ-QRY-023 REQ-QRY-024 REQ-QRY-025 the trust columns of each card (062/D1 to D5)
  const trust = new Trust(root, entries);
  const labels = (e: Entry, reason: string): { provenance: string; evidence: string | null } => {
    let prov: string = provenanceClass(reason);
    if (prov === "tagged" && (e.kind === "code" || e.kind === "test")) {
      const r = taggedReq(reason);
      if (r && trust.lineVerified(e.file, r)) prov = "verified";
    }
    let ev: string | null = null;
    if (e.kind === "task") ev = trust.taskState(e.id);
    // REQ-QRY-042 no task can cite a name, so a name has no evidence state
    else if (e.kind === "req" && !e.named) ev = trust.reqState(e.id);
    return { provenance: prov, evidence: ev };
  };
  const blk: Blk[] = blocks.map(([e, reason, cls]) => {
    const body = blockText(e, files);
    const l = labels(e, reason);
    const suffix = ` | ${l.provenance}` + (l.evidence ? ` | ${l.evidence}` : "");
    return { id: e.id, head: provenance(e, reason, suffix), body: body ? body + "\n" : "", cls, st: 0,
      info: { id: e.id, file: e.file, line: e.line, status: e.status, reason, ...l } };
  });
  // REQ-QRY-021 the files that a requested task names, as class 1 cards after the code and test lines (060/D4)
  const named: Blk[] = [];
  if (depth >= 1) {
    const taken = new Set(blocks.filter(([e]) => e.kind === "code" || e.kind === "test").map(([e]) => e.file));
    for (const t of wanted) {
      const te = ids.get(t);
      if (te?.kind !== "task") continue;
      for (const path of te.paths ?? []) {
        if (taken.has(path) || !isFile(root, path)) continue;
        taken.add(path);
        named.push({ id: path, head: `-- ${path} | ${path} | active | named by ${t} | declared\n`, body: "", cls: 5, st: 0,
          info: { id: path, file: path, line: 0, status: "active", reason: `named by ${t}`, provenance: "declared", evidence: null } });
      }
    }
  }
  // the pinned blocks can hold a change, whose rank is above test, so the search starts after them
  let at = blocks.findIndex(([e], k) => k >= pinned && (KIND_RANK[e.kind] ?? 9) > KIND_RANK.test!);
  if (at < 0) at = blk.length;
  blk.splice(Math.max(at, pinned), 0, ...named);
  // REQ-QRY-018 the pinned blocks always stay, with their bodies (050/D2, 050/D3)
  for (let k = 0; k < pinned; k++) blk[k]!.st = 2;
  let used = 0;
  for (let k = 0; k < pinned; k++) used += cpLen(render(blk[k]!));
  const cost = (b: Blk, st: number): number => cpLen(renderAs(b, st));
  // fill in seven steps, in print order inside each: cards of class 0, cards of class 1, bodies of class 0, cards of class 5, cards of class 7, cards of class 2, bodies of class 2
  const cards = (cls: number): void => {
    for (let k = pinned; k < blk.length; k++) {
      const b = blk[k]!;
      if (b.cls !== cls || b.st) continue;
      const st = b.body ? 1 : 2;
      const n = cost(b, st);
      if (used + n > budget) continue;
      b.st = st;
      used += n;
    }
  };
  const bodies = (cls: number): void => {
    for (let k = pinned; k < blk.length; k++) {
      const b = blk[k]!;
      if (b.cls !== cls || b.st !== 1) continue;
      const d = cost(b, 2) - cost(b, 1);
      if (used + d > budget) continue;
      b.st = 2;
      used += d;
    }
  };
  // REQ-QRY-027 the second and later line cards of a file are class 7, in print order. The named by cards are class 5 (064/D5).
  cards(0);
  const seen = new Set<string>();
  for (let k = pinned; k < blk.length; k++) {
    const b = blk[k]!;
    if (b.cls !== 1) continue;
    if (seen.has(b.info.file)) b.cls = 7;
    else seen.add(b.info.file);
  }
  cards(1);
  bodies(0);
  cards(5);
  cards(7);
  cards(2);
  bodies(2);
  // class 3 fills as a whole block
  for (let k = pinned; k < blk.length; k++) {
    const b = blk[k]!;
    if (b.cls !== 3) continue;
    const n = cost(b, 2);
    if (used + n > budget) continue;
    b.st = 2;
    used += n;
  }
  const omitted = blk.filter((b) => !b.st).map((b) => b.id);
  const bodyOmitted = blk.filter((b) => b.st === 1).map((b) => b.id);
  // REQ-QRY-022 the note of the first requested task with no requirement that the index holds. It prints after the pinned blocks.
  const note = opts.directOnly ? directNote(ids, ids.get(wanted[0]!)!, opts.run ?? "specctx") : uncited.length ? uncitedNote(entries, uncited[0]!, place.size) : "";
  const out = blk.map((b) => render(b));
  let text = out.slice(0, pinned).join("") + note + out.slice(pinned).join("");
  // the budget counts the blocks, so the figure of the over budget line is their length
  used = out.reduce((n, x) => n + cpLen(x), 0);
  if (omitted.length) text += `truncated: ${omitted.length} entries omitted: ${omitted.join(", ")}\n`;
  // REQ-QRY-018 the over budget line goes last, so the 0.4.1 output stays a prefix (050/D4)
  if (used > budget) text += `over budget: ${used} of ${budget} characters\n`;
  const printed = blk.filter((b) => b.st).map((b) => b.info);
  return { text, omitted, body_omitted: bodyOmitted, chars: cpLen(text), budget, complete: omitted.length === 0 && bodyOmitted.length === 0, used, blocks: printed };
}

/** REQ-QRY-020 a block with its head, its body, and its state: 0 none, 1 card, 2 full. */
interface Blk {
  id: string;
  head: string;
  body: string;
  cls: number;
  st: number;
  info: BlockInfo;
}

const MARKER = " | body omitted";

function renderAs(b: Blk, st: number): string {
  if (st === 0) return "";
  if (st === 1 && b.body) return b.head.slice(0, -1) + MARKER + "\n";
  return b.head + b.body;
}

function render(b: Blk): string {
  return renderAs(b, b.st);
}

/** REQ-QRY-021 true when the path is a file under the root. */
function isFile(root: string, path: string): boolean {
  const n = normalize(path);
  if (isAbsolute(n) || n.startsWith("..")) return false;
  try {
    return statSync(join(root, n)).isFile();
  } catch {
    return false;
  }
}
