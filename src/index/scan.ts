// REQ-IDX-001 scan of specs, changes, decisions, code, and tests.
import { lstatSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { underOpenspec, type Config, type IdKind } from "../config.ts";
import { changeFolder, changeRules, DEFAULT_RULES, type ChangeRules } from "./changepath.ts";
import { msOf } from "./clock.ts";
import { anyMatch, globBase, globRe } from "../util/glob.ts";
import { sha256 } from "../util/hash.ts";
import { ADR, ANY, REQ, SCN } from "../ids/grammar.ts";
import { cmpStr, pyStrip, splitLines, squash } from "../util/pystr.ts";
import { nameOf } from "./names.ts";
import type { Entry, Problem, Scanned, Status } from "./types.ts";

// Every pattern is ASCII only. `[ \t\n\r\f\v]` is the ASCII whitespace class of the Python oracle.
const S = "[ \\t\\n\\r\\f\\v]";
export const ID_RE = new RegExp(`\\b(${ANY})\\b`, "g");
const SCN_RE = new RegExp(`\\b${SCN}\\b`, "g");
// REQ-IDX-006 the ID is bare or in square brackets, the form OpenSpec reads since PR #1979 (027/D1).
// Group 1 is the bare ID, group 2 the bracketed ID, group 3 the title.
const REQ_HDR = new RegExp(`^### Requirement:${S}*(?:(${REQ})|\\[(${REQ})\\](?=${S}|$))?${S}*(.*)$`, "s");
const SCN_HDR = new RegExp(`^#### Scenario:${S}*(?:(${SCN})|\\[(${SCN})\\](?=${S}|$))?${S}*(.*)$`, "s");
const ADR_HDR = new RegExp(`^# (${ADR})${S}+(.*)$`, "s");
const REFS_RE = new RegExp(`^Refs:${S}*(.+)$`, "s");
const TASK_REQ = new RegExp(`\\[(${REQ}(?:${S}*,${S}*${REQ})*)\\]`, "g");
// REQ-IDX-008 the first marker and ID start the tag. Every REQ ID to the end of the line counts, with word boundaries (045/D5).
const CODE_TAG = new RegExp(`(?://|#|/\\*|\\*)${S}*(${REQ})\\b`);
const CODE_SPAN = /`([^`]+)`/g;
// REQ-IDX-007 the rest of the line after Covers:, and each REQ ID in it with word boundaries (042/D4)
const COVER_TAG = /Covers:(.*)$/s;
const REQ_ID = new RegExp(`\\b${REQ}\\b`, "g");
const SENTENCE_END = new RegExp(`(?<=[.!?])${S}`);
const COMMA = new RegExp(`${S}*,${S}*`);
const SKIP_DIRS = new Set(["node_modules", ".git", ".ctx"]);

export type FileKind = "md" | "src";
export interface ScanFile {
  path: string; // relative, forward slashes
  kind: FileKind;
  /** REQ-IDX-004 the file is a symlink. Absent for a plain file. */
  link?: true;
}

/** REQ-IDX-017 one declared kind with its header pattern and the files that define it. */
export interface KindScan {
  name: string;
  site: IdKind["site"];
  /** the header level, 1 for a title site */
  level: number;
  /** groups __a (bare token), __b (bracketed token), __t (title). `full` tests the token. */
  header: RegExp;
  /** REQ-IDX-016 the user pattern alone, as a whole match. It never runs inside a larger regex (091/D8). */
  full: RegExp;
  /** null means every scanned markdown file */
  files: RegExp[] | null;
  /** REQ-IDX-027 a citation in a code or test file links to the ID */
  code: boolean;
}

// REQ-IDX-016 a candidate ID in a header: no whitespace, no colon, no comma, no square bracket.
const TOKEN = `[^ \\t\\n\\r\\f\\v:,\\[\\]]+`;
// REQ-IDX-018 a candidate ID after `Refs:` in a design decision
const REF_TOKEN = /[^ \t\n\r\f\v,;()[\]]+/g;
// REQ-IDX-027 a candidate ID in a source line: a whole run of letters, digits, `_`, and `-`
const CITE_TOKEN = /[A-Za-z0-9_-]+/g;

/** REQ-IDX-017 the header pattern of a declared kind. The header takes any token, and `full` tests it alone. */
function kindScan(k: IdKind): KindScan {
  const label = k.label === null ? "" : `(?:${k.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${S}*)?`;
  const header = new RegExp(`^#{${k.level}}${S}+${label}(?:(?<__a>${TOKEN})|\\[(?<__b>${TOKEN})\\](?=${S}|$))(?=${S}|:|$)${S}*:?${S}*(?<__t>.*)$`, "s");
  return { name: k.name, site: k.site, level: k.level, header, full: new RegExp(`^(?:${k.pattern})$`), files: k.files.length ? k.files.map(globRe) : null, code: k.code === true };
}

const BUILTIN_FULL = new RegExp(`^(?:${ANY})$`);

/** REQ-IDX-017 the built-in ID shapes that no declared kind takes: REQ, SCN, ADR, a task, a decision, a change, a capability. */
function reservedRe(taskPattern: string): RegExp {
  return new RegExp(`^(?:${ANY}|change/.+|cap/.+|[^/\\s]+/D\\d+|[^/\\s]+/(?:${taskPattern}))$`);
}

export interface Scanner {
  root: string;
  md: RegExp[];
  src: RegExp[];
  tests: RegExp[];
  ignore: RegExp[];
  bases: string[];
  /** REQ-IDX-015 one rule for each `[scan] changes` glob */
  changes: ChangeRules;
  taskRe: RegExp;
  /** REQ-IDX-017 the declared kinds. Empty when the config declares none. */
  kinds: KindScan[];
  /** REQ-IDX-017 the built-in shapes that a declared kind never takes */
  reserved: RegExp;
  /** REQ-IDX-021 scanned files whose symlink target is under openspec/. The build fills it before the scan. */
  kindSkip: Set<string>;
}

/** REQ-IDX-018 the whole of one ID of a built-in or a declared kind, for a Refs target. Each pattern runs alone. */
export function isId(sc: Scanner, ref: string): boolean {
  return BUILTIN_FULL.test(ref) || sc.kinds.some((k) => k.full.test(ref));
}

/** REQ-IDX-018 the IDs in the text after `Refs:`, in order. With no declared kind this is the built-in match alone. */
export function refIds(sc: Scanner, text: string): string[] {
  const hits: [number, string][] = [...text.matchAll(ID_RE)].map((x) => [x.index!, x[1]!]);
  if (sc.kinds.length) {
    for (const t of text.matchAll(REF_TOKEN)) {
      const tok = t[0].replace(/[.:]+$/, "");
      if (!BUILTIN_FULL.test(tok) && sc.kinds.some((k) => k.full.test(tok))) hits.push([t.index!, tok]);
    }
    hits.sort((a, b) => a[0] - b[0]);
  }
  return hits.map((h) => h[1]);
}

export function scanner(root: string, cfg: Config): Scanner {
  const s = cfg.scan;
  const all = [...s.specs, ...s.changes, ...s.decisions, ...s.code, ...s.tests];
  return {
    root,
    md: [...s.specs, ...s.changes, ...s.decisions].map(globRe),
    src: [...s.code, ...s.tests].map(globRe),
    tests: s.tests.map(globRe),
    ignore: s.ignore.map(globRe),
    changes: changeRules(s.changes),
    bases: [...new Set(all.map(globBase))].sort(cmpStr),
    kinds: cfg.ids.kinds.map(kindScan),
    reserved: reservedRe(cfg.ids.task_pattern),
    kindSkip: new Set(),
    taskRe: new RegExp(`^${S}*- \\[([ xX]?)\\]${S}*(${cfg.ids.task_pattern})${S}+(.*)$`, "s"),
  };
}

function isDir(p: string): boolean {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

/** Files that match the scan globs, sorted by path. The walk reads no file contents. */
export function walk(sc: Scanner): ScanFile[] {
  const seen = new Map<string, FileKind>();
  const links = new Set<string>();
  const visit = (abs: string, rel: string): void => {
    let names: string[];
    try {
      names = readdirSync(abs).sort(cmpStr);
    } catch {
      return;
    }
    const pre = rel === "" ? "" : rel + "/";
    const dirs: string[] = [];
    for (const name of names) {
      const p = join(abs, name);
      let dir: boolean;
      let link = false;
      try {
        const st = lstatSync(p);
        link = st.isSymbolicLink();
        dir = link ? isDir(p) : st.isDirectory();
      } catch {
        continue;
      }
      if (dir) {
        // a link to a directory is listed but not followed, as os.walk does
        if (!link && !SKIP_DIRS.has(name) && !anyMatch(sc.ignore, `${pre}${name}/`)) dirs.push(name);
        continue;
      }
      const path = pre + name;
      if (seen.has(path) || anyMatch(sc.ignore, path)) continue;
      if (anyMatch(sc.md, path)) seen.set(path, "md");
      else if (anyMatch(sc.src, path)) seen.set(path, "src");
      else continue;
      if (link) links.add(path);
    }
    for (const d of dirs) visit(join(abs, d), pre + d);
  };
  for (const base of sc.bases) {
    const top = base ? join(sc.root, base) : sc.root;
    if (isDir(top)) visit(top, base);
  }
  return [...seen.keys()].sort(cmpStr).map((path) => (links.has(path) ? { path, kind: seen.get(path)!, link: true as const } : { path, kind: seen.get(path)! }));
}

/**
 * REQ-IDX-004 REQ-IDX-032 the scan record, from stat calls only. The digest covers the scan globs, the task pattern, and
 * the path, size, and mtime of each file, with the target of a symlink. So it also sees a renamed folder, a restored old
 * file, and a glob that gives a file another role (110/D1, 110/D2).
 */
export function scannedOf(root: string, cfg: Config, files: ScanFile[]): Scanned {
  let newest = 0;
  const facts = [JSON.stringify([cfg.scan, cfg.ids.task_pattern])];
  for (const f of files) {
    try {
      const st = statSync(join(root, f.path), { bigint: true });
      const ms = msOf(st.mtimeNs);
      if (ms > newest) newest = ms;
      facts.push([f.path, st.size, ms, f.link ? realpathSync(join(root, f.path)) : ""].join("\0"));
    } catch {
      // a file removed during the walk does not count
    }
  }
  return { count: files.length, digest: sha256(facts.join("\n")), newest_mtime_ms: newest };
}

/** REQ-IDX-004 a resolved path from the real root, with `/`. A path outside the root stays absolute. */
export function realRel(realRoot: string, abs: string): string {
  const r = abs.split("\\").join("/");
  const base = realRoot.split("\\").join("/").replace(/\/$/, "") + "/";
  return r.startsWith(base) ? r.slice(base.length) : r;
}

/**
 * REQ-IDX-004 the resolved target of each scanned file that a symlink reaches: a file link, or a file under a linked scan base.
 * It reads link targets only, never file contents. A file with no link is left out.
 */
export function linkTargets(sc: Scanner, files: ScanFile[]): [string, string][] {
  if (!sc.kinds.length) return [];
  let realRoot: string;
  try {
    realRoot = realpathSync(sc.root);
  } catch {
    return [];
  }
  const linkedBases = sc.bases.filter((b) => {
    if (!b) return false;
    try {
      return realRel(realRoot, realpathSync(join(sc.root, b))) !== b;
    } catch {
      return false;
    }
  });
  const out: [string, string][] = [];
  for (const f of files) {
    if (!f.link && !linkedBases.some((b) => f.path.startsWith(b + "/"))) continue;
    let target = "";
    try {
      target = realRel(realRoot, realpathSync(join(sc.root, f.path)));
    } catch {
      // a broken link has no target
    }
    out.push([f.path, target]);
  }
  return out;
}

/** REQ-IDX-015 the change name of a path, or `main`. The default rules read `openspec/changes`. */
export function changeOf(path: string, rules: ChangeRules = DEFAULT_RULES): string {
  return changeFolder(path, rules)?.name ?? "main";
}

/**
 * REQ-IDX-005 the change key: the leading digits of a folder like `003-distribution`,
 * else the full folder name. Task and decision IDs use the key (ADR-002, 008/D1).
 */
export function changeKey(change: string): string {
  const m = /^(\d+)-/.exec(change);
  return m ? m[1]! : change;
}

/** REQ-IDX-005 a key or a full folder name names the same change. */
export function matchesChange(folder: string, input: string): boolean {
  return folder === input || changeKey(folder) === input;
}

/**
 * REQ-IDX-005 resolve a key or a full folder name to the change folder.
 * An exact folder name wins. Unknown input returns undefined.
 */
export function resolveChange(entries: readonly { change: string }[], input: string): string | undefined {
  const folders = [...new Set(entries.map((e) => e.change).filter((c) => c !== "main"))];
  if (folders.includes(input)) return input;
  return folders.find((f) => changeKey(f) === input);
}

/** REQ-IDX-005 a task or decision ID may name its change by the full folder name: `003-distribution/3.3` is `003/3.3`. */
export function resolveTaskId(entries: readonly { change: string }[], id: string): string {
  const i = id.indexOf("/");
  if (i < 0) return id;
  const folder = resolveChange(entries, id.slice(0, i));
  return folder === undefined ? id : `${changeKey(folder)}${id.slice(i)}`;
}

export function readText(abs: string): string {
  return readFileSync(abs).toString("utf8");
}

function fenceToggle(line: string): boolean {
  const t = pyStrip(line);
  return t.startsWith("```") || t.startsWith("~~~");
}

/** Line range of a markdown block from its header to the next header of the same or a higher level. */
export function blockRange(lines: string[], start: number): [number, number] {
  const hdr = lines[start]!;
  const level = hdr.startsWith("#") ? hdr.length - hdr.replace(/^#+/, "").length : 6;
  let end = start + 1;
  let inFence = false;
  while (end < lines.length) {
    const line = lines[end]!;
    if (fenceToggle(line)) inFence = !inFence;
    else if (!inFence && line.startsWith("#")) {
      const lvl = line.length - line.replace(/^#+/, "").length;
      if (lvl <= level) break;
    }
    end++;
  }
  return [start, end];
}

interface Pending extends Entry {
  _lines?: string[];
}

function entry(e: Omit<Entry, "canonical" | "text"> & { text?: string }): Pending {
  return { text: "", canonical: false, ...e } as Pending;
}

/**
 * REQ-IDX-026 the count of lines in the YAML front matter, or 0. It opens on line 1, line 2 is not blank, and it needs a close.
 * A `---` line with no block after it is a horizontal rule.
 */
export function frontMatter(lines: string[]): number {
  if (!/^---[ \t]*$/.test(lines[0] ?? "") || !pyStrip(lines[1] ?? "")) return 0;
  const end = lines.findIndex((l, n) => n > 0 && /^---[ \t]*$/.test(l));
  return end < 0 ? 0 : end + 1;
}

/** REQ-IDX-017 the first declared kind whose site this line is. `i` counts from the end of the front matter. */
function kindHeader(sc: Scanner, rpath: string, line: string, i: number): { k: KindScan; m: RegExpExecArray } | null {
  if (!line.startsWith("#")) return null;
  // REQ-IDX-021 no declared kind defines an ID under openspec/, by its path or its symlink target (ADR-014)
  if (underOpenspec(rpath) || sc.kindSkip.has(rpath)) return null;
  for (const k of sc.kinds) {
    if (k.site === "title" && i > 3) continue;
    if (k.files && !anyMatch(k.files, rpath)) continue;
    const m = k.header.exec(line);
    if (!m) continue;
    // 078/D3 the built-in kinds come first. An ID of a built-in shape is never a declared kind (091/D8).
    const id = m.groups!.__a ?? m.groups!.__b!;
    if (sc.reserved.test(id)) return null;
    if (k.full.test(id)) return { k, m };
  }
  return null;
}

export function scanMarkdown(sc: Scanner, rpath: string, entries: Entry[], problems: Problem[], names: Entry[]): void {
  const lines = splitLines(readText(join(sc.root, rpath)));
  // REQ-IDX-015 a folder of a changes glob decides the status. Any other file keeps the path test.
  // `openspec/specs/` holds the current specs, so a capability can have the name `archive`.
  const cf = changeFolder(rpath, sc.changes);
  const change = cf?.name ?? "main";
  const status: Status = (cf ? cf.archived : rpath.includes("/archive/") && !rpath.startsWith("openspec/specs/")) ? "archived" : "active";
  const isDesign = rpath.endsWith("design.md");
  const isTasks = rpath.endsWith("tasks.md");
  let curReq: string | null = null;
  let curEntry: Pending | null = null;
  let inFence = false;
  let section = "";
  let decision: Pending | null = null;
  const decisions: Pending[] = [];
  const blocks: Pending[] = [];
  // REQ-IDX-026 the front matter is data, not markdown. The first 3 lines count from its end.
  const front = frontMatter(lines);
  for (let n = front; n < lines.length; n++) {
    const line = lines[n]!;
    const i = n + 1;
    if (fenceToggle(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (decision !== null) {
      // a decision bullet runs until a blank line, the next bullet, or a header
      if (pyStrip(line) && !line.startsWith("- ") && !line.startsWith("#")) {
        decision._lines!.push(pyStrip(line));
        continue;
      }
      decision = null;
    }
    // REQ-IDX-017 a header of a declared kind. The built-in headers above win.
    const ks = sc.kinds.length ? kindHeader(sc, rpath, line, i - front) : null;
    if (ks) {
      const id = ks.m.groups!.__a ?? ks.m.groups!.__b!;
      curReq = null;
      // a header of level 1 or 2 ends the section of a delta or a design, as the `## ` rule below does
      if (ks.k.level <= 2) section = "";
      // REQ-IDX-017 a declared entry follows the section rules of a REQ (091/D8)
      let st: Status = status;
      if (status === "active" && change !== "main") {
        if (section === "MODIFIED") st = "modified";
        else if (section === "REMOVED") st = "removed";
      }
      curEntry = entry({ id, kind: ks.k.name, file: rpath, line: i, title: pyStrip(ks.m.groups!.__t!), change, status: st, refs: [] });
      entries.push(curEntry);
      blocks.push(curEntry);
      continue;
    }
    if (line.startsWith("## ")) {
      // delta section of an active change: ADDED, MODIFIED, REMOVED, RENAMED. Also Decisions in design.md.
      section = pyStrip(line.slice(3)).split(" ")[0]!.toUpperCase();
      continue;
    }
    if (isDesign && section === "DECISIONS" && line.startsWith("- ")) {
      decision = entry({
        id: `${changeKey(change)}/D${decisions.length + 1}`, kind: "decision", file: rpath, line: i,
        title: "", change, status, refs: [],
      });
      decision._lines = [pyStrip(line.slice(2))];
      entries.push(decision);
      decisions.push(decision);
      continue;
    }
    let m = REQ_HDR.exec(line);
    if (m) {
      const rid = m[1] ?? m[2];
      const title = pyStrip(m[3]!);
      let st: Status = status;
      if (status === "active" && change !== "main") {
        // REQ-IDX-003 a MODIFIED block in an active change is the pending version of a main-spec ID
        if (section === "MODIFIED") st = "modified";
        else if (section === "REMOVED") st = "removed";
      }
      if (!rid) {
        // REQ-CHK-001 an archived header without an ID is history. adopt never writes it.
        if (status !== "archived") {
          problems.push([rpath, i, "missing-id", title]);
          const name = nameOf(rpath, title);
          if (name) {
            const e = entry({ id: name, kind: "req", file: rpath, line: i, title, change, status: st, refs: [], named: true });
            names.push(e);
            blocks.push(e);
          }
        }
        curReq = null;
        curEntry = null;
        continue;
      }
      curReq = rid;
      curEntry = entry({ id: rid, kind: "req", file: rpath, line: i, title, change, status: st, refs: [], scenarios: [] });
      entries.push(curEntry);
      blocks.push(curEntry);
      continue;
    }
    m = SCN_HDR.exec(line);
    if (m) {
      const sid = m[1] ?? m[2];
      const title = pyStrip(m[3]!);
      if (!sid) {
        if (status !== "archived") problems.push([rpath, i, "missing-id", title]);
        continue;
      }
      const st = curEntry ? curEntry.status : status;
      const e = entry({ id: sid, kind: "scn", file: rpath, line: i, title, change, status: st, refs: [] });
      if (curReq && sid.startsWith("SCN-" + curReq.slice(4))) {
        curEntry!.scenarios!.push(sid);
        e.refs.push(curReq);
      } else if (curReq) {
        problems.push([rpath, i, "scenario-id-mismatch", `${sid} under ${curReq}`]);
      }
      entries.push(e);
      blocks.push(e);
      continue;
    }
    m = ADR_HDR.exec(line);
    if (m && i - front <= 3) {
      curEntry = entry({ id: m[1]!, kind: "adr", file: rpath, line: i, title: pyStrip(m[2]!), change: "main", status: "active", refs: [] });
      entries.push(curEntry);
      blocks.push(curEntry);
      continue;
    }
    m = REFS_RE.exec(pyStrip(line));
    if (m && curEntry !== null) {
      for (const ref of pyStrip(m[1]!).split(COMMA)) {
        // REQ-IDX-028 `Refs: none` names no ID
        if (ref === "none" && pyStrip(m[1]!) === "none") continue;
        if (isId(sc, ref)) curEntry.refs.push(ref);
        else problems.push([rpath, i, "bad-ref", ref]);
      }
      continue;
    }
    m = sc.taskRe.exec(line);
    if (m && isTasks) {
      const box = m[1]!;
      const num = m[2]!;
      const body = m[m.length - 1]!;
      const tid = `${changeKey(change)}/${num}`;
      const reqs: string[] = [];
      for (const g of body.matchAll(TASK_REQ)) reqs.push(...g[1]!.split(COMMA));
      // REQ-CHK-001 an archived task is history: no citation finding
      if (status !== "archived") {
        if (reqs.length === 0) problems.push([rpath, i, "task-without-req", tid]);
        if (!body.includes("Verify:")) problems.push([rpath, i, "task-without-verify", tid]);
      }
      // the full task body is the title, so query output shows the Verify clause
      const t = entry({
        id: tid, kind: "task", file: rpath, line: i, title: pyStrip(body), change,
        status: pyStrip(box).toLowerCase() === "x" ? "done" : "open", refs: reqs,
      });
      // REQ-IDX-009 a task of any change records the paths that its line names in backticks
      const paths = taskPaths(body);
      if (paths.length) t.paths = paths;
      entries.push(t);
    }
  }
  // REQ-IDX-002 text holds the lower-cased body of each block
  for (const e of blocks) {
    // text is empty for adr and task entries
    if (e.kind === "adr") continue;
    const [s, end] = blockRange(lines, e.line - 1);
    e.text = squash(lines.slice(s + 1, end));
  }
  for (const e of decisions) {
    const body = e._lines!.join(" ");
    delete e._lines;
    e.title = body.split(SENTENCE_END)[0]!;
    e.text = squash([body]);
    if (body.includes("Refs:")) {
      const after = body.slice(body.indexOf("Refs:") + 5);
      e.refs = refIds(sc, after);
    }
  }
}

/** REQ-IDX-009 code spans with no space and no `*` that hold a `/` or a `.`. A leading `./` is dropped. */
export function taskPaths(body: string): string[] {
  const out = new Set<string>();
  for (const m of body.matchAll(CODE_SPAN)) {
    let t = m[1]!;
    if (/[ \t\n\r\f\v*]/.test(t) || !(t.includes("/") || t.includes("."))) continue;
    while (t.startsWith("./")) t = t.slice(2);
    if (t) out.add(t);
  }
  return [...out].sort(cmpStr);
}

export function isTestPath(sc: Scanner, rpath: string): boolean {
  const name = rpath.slice(rpath.lastIndexOf("/") + 1);
  return anyMatch(sc.tests, rpath) || rpath.includes("/tests/") || rpath.startsWith("tests/")
    || rpath.includes(".test.") || name.includes("test_");
}

export function scanSource(sc: Scanner, rpath: string, entries: Entry[], scnNamed: Set<string>): void {
  const isTest = isTestPath(sc, rpath);
  let content: string;
  try {
    content = readText(join(sc.root, rpath));
  } catch {
    return;
  }
  // REQ-CHK-002 a scenario is tested when a test file names it
  if (isTest) for (const m of content.matchAll(SCN_RE)) scnNamed.add(m[0]);
  const lines = splitLines(content);
  const citing = sc.kinds.filter((k) => k.code);
  // REQ-IDX-027 one entry for each file and ID, at the first line that cites it
  const cited = new Set<string>();
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n]!;
    const i = n + 1;
    if (citing.length) {
      for (const [id] of line.matchAll(CITE_TOKEN)) {
        if (cited.has(id) || sc.reserved.test(id) || !citing.some((k) => k.full.test(id))) continue;
        cited.add(id);
        entries.push(entry({ id: `${rpath}:${i}`, kind: isTest ? "test" : "code", file: rpath, line: i, title: pyStrip(line), change: "main", status: "active", refs: [id] }));
      }
    }
    if (isTest) {
      const m = COVER_TAG.exec(line);
      if (m) {
        // a Covers line never counts as a code tag, with or without a REQ ID
        const ids = [...new Set(m[1]!.match(REQ_ID) ?? [])];
        for (const rid of ids) {
          entries.push(entry({ id: `${rpath}:${i}`, kind: "test", file: rpath, line: i, title: pyStrip(line), change: "main", status: "active", refs: [rid] }));
        }
        continue;
      }
    }
    const m = CODE_TAG.exec(line);
    if (m && !line.includes("Covers:")) {
      const ids = [...new Set(line.slice(m.index).match(REQ_ID) ?? [])];
      for (const rid of ids) {
        entries.push(entry({ id: `${rpath}:${i}`, kind: "code", file: rpath, line: i, title: pyStrip(line), change: "main", status: "active", refs: [rid] }));
      }
    }
  }
}
