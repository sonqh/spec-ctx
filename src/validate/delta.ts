// REQ-CHK-016 the rules of OpenSpec 2.2.0 for one delta spec of an active change. It returns the issues of validateChangeDeltaSpecs for that file.
import { fenceMask } from "../check/length.ts";
import {
  bodyOf, containsShallOrMust, countScenarios, emptyScenarioHint, foldName, type Issue, missingShallMessage, normalize, normalizeName,
  readBlocks, type Block, REQUIREMENT_HEADER, REQUIREMENTS_SECTION, scenarioBlocks, stepIssues, stripClosingSequence,
} from "./blocks.ts";
import { M, MAX_REQUIREMENT_TEXT } from "./messages.ts";

interface Body {
  lines: string[];
  mask: boolean[];
  start: number;
}
interface Top {
  title: string;
  body: Body;
}

const DELTA_TITLES = new Set(["added requirements", "modified requirements", "removed requirements", "renamed requirements"]);

export interface Unpaired {
  side: "FROM" | "TO";
  name: string;
  line: number;
}

export function frontmatterEnd(lines: string[]): number {
  if (lines[0]!.trimEnd() !== "---") return 0;
  let sawKey = false;
  let sawComment = false;
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i]!;
    if (/^#{2,6}(?:\s|$)/.test(l) || REQUIREMENT_HEADER.test(l)) return 0;
    if (l.trimEnd() === "---") return sawKey || !sawComment ? i + 1 : 0;
    if (sawKey || !l.trim()) continue;
    if (l.trimStart().startsWith("#")) {
      sawComment = true;
      continue;
    }
    if (!/^(?:"[^"]+"|'[^']+'|[\p{L}\p{N}_.-]+)\s*:(?:\s|$)/u.test(l)) return 0;
    sawKey = true;
  }
  return 0;
}

function splitTop(lines: string[], mask: boolean[]): Top[] {
  const heads: { title: string; index: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (mask[i]) continue;
    const m = /^(##)\s+(.+)$/.exec(lines[i]!);
    if (m) heads.push({ title: stripClosingSequence(m[2]!), index: i });
  }
  return heads.map((h, k) => {
    const end = heads[k + 1]?.index ?? lines.length;
    return { title: h.title, body: { lines: lines.slice(h.index + 1, end), mask: mask.slice(h.index + 1, end), start: h.index + 2 } };
  });
}

const bodiesOf = (tops: Top[], title: string): Top[] => tops.filter((t) => t.title.toLowerCase() === title);

function blocksOf(b: Body): Block[] {
  return readBlocks(b.lines, b.mask, 0, b.lines.length).blocks.map((x) => ({ ...x, line: b.start + x.line - 1 }));
}

function removedNames(b: Body): string[] {
  const out: string[] = [];
  b.lines.forEach((l, i) => {
    if (b.mask[i]) return;
    const m = REQUIREMENT_HEADER.exec(l);
    if (m) return void out.push(normalizeName(m[1]!));
    const bullet = /^\s*[-*+]\s*`?###\s*Requirement:\s*(.+?)`?\s*$/.exec(l);
    if (bullet) out.push(normalizeName(bullet[1]!));
  });
  return out;
}

/** The FROM and TO pairs of one RENAMED body, and the lines that never formed a pair. REQ-CHK-016 the one reader of RENAMED pairs (D4). */
function renamedPairs(b: Body, unpaired: Unpaired[]): { from: string; to: string }[] {
  const pairs: { from: string; to: string }[] = [];
  let pending: { name: string; line: number } | undefined;
  b.lines.forEach((l, i) => {
    if (b.mask[i]) return;
    const from = /^\s*[-*+]?\s*FROM:\s*`?###\s*Requirement:\s*(.+?)`?\s*$/.exec(l);
    const to = /^\s*[-*+]?\s*TO:\s*`?###\s*Requirement:\s*(.+?)`?\s*$/.exec(l);
    if (from) {
      if (pending) unpaired.push({ side: "FROM", name: pending.name, line: pending.line });
      pending = { name: normalizeName(from[1]!), line: b.start + i };
    } else if (to) {
      const name = normalizeName(to[1]!);
      if (!pending) return void unpaired.push({ side: "TO", name, line: b.start + i });
      pairs.push({ from: pending.name, to: name });
      pending = undefined;
    }
  });
  if (pending) unpaired.push({ side: "FROM", name: pending.name, line: pending.line });
  return pairs;
}

/** The RENAMED pairs of a delta file, for callers that need only the pairs. */
export function readRenamed(content: string): { pairs: { from: string; to: string }[]; unpaired: Unpaired[] } {
  const lines = normalize(content).split("\n");
  lines.fill("", 0, frontmatterEnd(lines));
  const unpaired: Unpaired[] = [];
  const pairs = bodiesOf(splitTop(lines, fenceMask(lines)), "renamed requirements").flatMap((t) => renamedPairs(t.body, unpaired));
  return { pairs, unpaired };
}

export interface DeltaPlan {
  added: Block[];
  modified: Block[];
  removed: string[];
  renamed: { from: string; to: string }[];
  unpaired: Unpaired[];
}

/** REQ-CLI-014 the operations of one delta file, in document order. The merge of `archive` reads this and the validator reads the same blocks. */
export function readDelta(content: string): DeltaPlan {
  const lines = normalize(content).split("\n");
  lines.fill("", 0, frontmatterEnd(lines));
  const tops = splitTop(lines, fenceMask(lines));
  const pick = (t: string): Top[] => bodiesOf(tops, t);
  const unpaired: Unpaired[] = [];
  const renamed = pick("renamed requirements").flatMap((t) => renamedPairs(t.body, unpaired));
  unpaired.sort((a, b) => a.line - b.line);
  return {
    added: pick("added requirements").flatMap((t) => blocksOf(t.body)),
    modified: pick("modified requirements").flatMap((t) => blocksOf(t.body)),
    removed: pick("removed requirements").flatMap((t) => removedNames(t.body)),
    renamed,
    unpaired,
  };
}

function maskComments(lines: string[], mask: boolean[]): string[] {
  const text = lines.map((l, i) => (mask[i] ? "" : l)).join("\n").replace(/<!--[\s\S]*?(?:--!?>|$)/g, (m) => m.replace(/[^\n]/g, " ")).split("\n");
  return lines.map((l, i) => (mask[i] ? l : text[i]!));
}

interface Lost {
  section: string | null;
  line: number;
}

function unapplied(lines: string[], mask: boolean[], tops: Top[]): Lost[] {
  const masked = maskComments(lines, mask);
  const firstText = (from: number, to: number, skip?: RegExp): number => {
    for (let i = from; i < to; i++) if (masked[i]!.trim() && !skip?.test(masked[i]!)) return i;
    return -1;
  };
  const found: Lost[] = [];
  const pre = firstText(0, tops.length ? tops[0]!.body.start - 2 : lines.length, /^#\s/);
  if (pre !== -1) found.push({ section: null, line: pre + 1 });
  for (const { title, body } of tops) {
    const folded = title.toLowerCase();
    const start = body.start - 1;
    if (folded === "added requirements" || folded === "modified requirements") {
      const block = body.lines.findIndex((l, i) => !body.mask[i] && REQUIREMENT_HEADER.test(l));
      const first = firstText(start, start + (block === -1 ? body.lines.length : block), /^###\s/);
      if (first !== -1) found.push({ section: title, line: first + 1 });
    } else if (!DELTA_TITLES.has(folded)) {
      if (folded === "purpose" && masked[start - 1]!.trim()) continue;
      if (firstText(start, start + body.lines.length) !== -1) found.push({ section: title, line: start });
    }
  }
  return found;
}

function describeLost(l: Lost): string {
  const text = l.section === null ? 'text above the first "## " section' : DELTA_TITLES.has(l.section.toLowerCase()) ? `text before the first requirement in "## ${l.section}"` : `section "## ${l.section}"`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const unrecognized = (s: string | null): boolean => s !== null && /\brequirements?$/i.test(s) && !DELTA_TITLES.has(s.toLowerCase());

function orphans(lines: string[], mask: boolean[]): { name: string; section: string | null; line: number }[] {
  const masked = maskComments(lines, mask);
  const out: { name: string; section: string | null; line: number }[] = [];
  let section: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    if (mask[i]) continue;
    const s = /^(##)\s+(.+)$/.exec(lines[i]!);
    if (s) {
      section = stripClosingSequence(s[2]!);
      continue;
    }
    if (section !== null && DELTA_TITLES.has(section.toLowerCase())) continue;
    const h = REQUIREMENT_HEADER.exec(masked[i]!);
    if (h) out.push({ name: normalizeName(h[1]!), section, line: i + 1 });
  }
  return out;
}

/** The blocks of the `## Requirements` section of a main spec, by name. */
export function mainBlocks(content: string): Map<string, Block> {
  const lines = normalize(content).split("\n");
  const mask = fenceMask(lines);
  const out = new Map<string, Block>();
  const at = lines.findIndex((l, i) => !mask[i] && REQUIREMENTS_SECTION.test(l));
  if (at === -1) return out;
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i++) if (!mask[i] && /^##\s+/.test(lines[i]!)) { end = i; break; }
  for (const b of readBlocks(lines, mask, at + 1, end).blocks) out.set(normalizeName(b.name), b);
  return out;
}

/** REQ-CHK-021 the warning for a retired scenario that a MODIFIED block drops. `name` is the requirement name, `scn` a scenario title. */
export const dropMessage = (name: string, scn: string): string => `MODIFIED "${name}" drops retired ${scenarioIdOf(scn) ?? scn}`;
/** REQ-CHK-021 true for a message that dropMessage made. `check` leaves it out of its findings. */
export const isDropMessage = (message: string): boolean => /^MODIFIED ".*" drops retired /.test(message);

/** REQ-CHK-020 the whole ID at the start of a scenario title, with or without brackets. `-1` never stands for `-10`. */
const SCENARIO_ID = /^\[?(SCN-[A-Z0-9]+-\d+-\d+)(?:\]|(?=\s|$))/;
export const scenarioIdOf = (name: string): string | null => SCENARIO_ID.exec(name)?.[1] ?? null;

/**
 * REQ-CHK-020 REQ-CHK-021 the scenarios of a main block that the replacement lacks. A scenario matches by its whole ID.
 * A title with no ID, or an ID that two scenarios of one block share, matches by the full title.
 * A scenario whose ID is in `retired` is no loss. It goes to `dropped`.
 */
export function scenarioDiff(current: Block, incoming: Block, retired: ReadonlySet<string> = new Set()): { missing: string[]; added: string[]; dropped: string[]; currentCount: number; incomingCount: number } {
  const cur = scenarioBlocks(current.raw).map((s) => s.name);
  const inc = scenarioBlocks(incoming.raw).map((s) => s.name);
  const keys = (names: string[]): string[] => {
    const ids = names.map(scenarioIdOf);
    const count = new Map<string, number>();
    for (const i of ids) if (i !== null) count.set(i, (count.get(i) ?? 0) + 1);
    return names.map((n, k) => (ids[k] !== null && count.get(ids[k]!) === 1 ? `id:${ids[k]}` : `title:${n}`));
  };
  const unmatched = (names: string[], against: string[]): string[] => {
    const nk = keys(names);
    const left = new Map<string, number>();
    for (const k of keys(against)) left.set(k, (left.get(k) ?? 0) + 1);
    const out: string[] = [];
    names.forEach((n, i) => {
      const k = left.get(nk[i]!) ?? 0;
      if (k > 0) left.set(nk[i]!, k - 1);
      else out.push(n);
    });
    return out;
  };
  const gone = unmatched(cur, inc);
  const isRetired = (n: string): boolean => { const id = scenarioIdOf(n); return id !== null && retired.has(id); };
  return { missing: gone.filter((n) => !isRetired(n)), dropped: gone.filter(isRetired), added: unmatched(inc, cur), currentCount: cur.length, incomingCount: inc.length };
}

export function scenarioBalance(d: { added: string[]; currentCount: number; incomingCount: number }): string {
  const count = (v: number): string => `${v} ${v === 1 ? "scenario" : "scenarios"}`;
  const scale = `The modified block has ${count(d.incomingCount)}; the current spec has ${count(d.currentCount)}.`;
  if (d.added.length === 0) return `${scale} It adds none.`;
  const listed = d.added.slice(0, 3).map((n) => `"${n}"`).join(", ");
  const rest = d.added.length - 3;
  return `${scale} It adds ${count(d.added.length)} not in the current spec: ${rest > 0 ? `${listed} and ${rest} more` : listed}.`;
}

function sectionList(sections: string[]): string {
  if (sections.length <= 1) return sections[0] ?? "";
  if (sections.length === 2) return `${sections[0]} and ${sections[1]}`;
  return `${sections.slice(0, -1).join(", ")} and ${sections[sections.length - 1]}`;
}

export interface DeltaResult {
  issues: Issue[];
  /** The count of ADDED, MODIFIED, REMOVED, and RENAMED entries. */
  deltas: number;
}

/** REQ-CHK-016 one delta file. `entry` is its path under `specs/`. `main` is the content of the main spec of the capability, or null. */
export function validateDelta(content: string, entry: string, main: string | null, retired: ReadonlySet<string> = new Set()): DeltaResult {
  const issues: Issue[] = [];
  const lines = normalize(content).split("\n");
  lines.fill("", 0, frontmatterEnd(lines));
  const mask = fenceMask(lines);
  const tops = splitTop(lines, mask);
  const pick = (t: string): Top[] => bodiesOf(tops, t);
  const added = pick("added requirements").flatMap((t) => blocksOf(t.body));
  const modified = pick("modified requirements").flatMap((t) => blocksOf(t.body));
  const removed = pick("removed requirements").flatMap((t) => removedNames(t.body));
  const unpaired: Unpaired[] = [];
  const renamed = pick("renamed requirements").flatMap((t) => renamedPairs(t.body, unpaired));
  unpaired.sort((a, b) => a.line - b.line);
  for (const u of unpaired) {
    const missing = u.side === "FROM" ? "TO" : "FROM";
    issues.push({ level: "ERROR", path: entry, line: u.line, message: `RENAMED ${u.side}: "${u.name}" has no matching ${missing}: line. Write each rename as a FROM: line followed immediately by its TO: line.` });
  }
  for (const o of orphans(lines, mask)) {
    const where = o.section ? `under "## ${o.section}"` : 'above the first "## " section';
    issues.push({ level: unrecognized(o.section) ? "ERROR" : "WARNING", path: entry, line: o.line, message: `Requirement "${o.name}" is ${where}, which is not a delta section, so it is ignored. Move it under "## ADDED Requirements", "## MODIFIED Requirements", "## REMOVED Requirements", or "## RENAMED Requirements".` });
  }
  for (const l of unapplied(lines, mask, tops)) {
    issues.push({ level: "WARNING", path: entry, line: l.line, message: `${describeLost(l)} is not carried into the main spec by archive. Move it into a requirement, or into proposal.md or design.md.` });
  }
  const present: string[] = [];
  for (const [k, label] of [["added requirements", "## ADDED Requirements"], ["modified requirements", "## MODIFIED Requirements"], ["removed requirements", "## REMOVED Requirements"], ["renamed requirements", "## RENAMED Requirements"]] as const) {
    if (pick(k).length) present.push(label);
  }
  if (added.length + modified.length + removed.length + renamed.length === 0) {
    if (present.length) issues.push({ level: "ERROR", path: entry, message: `Delta sections ${sectionList(present)} were found, but no requirement entries parsed. Ensure each section includes at least one "### Requirement:" block (REMOVED may use bullet list syntax).` });
    else issues.push({ level: "ERROR", path: entry, message: 'No delta sections found. Add headers such as "## ADDED Requirements" or move non-delta notes outside specs/.' });
  }
  let deltas = 0;
  const addedNames = new Set<string>();
  const modifiedNames = new Set<string>();
  const removedSet = new Set<string>();
  const from = new Set<string>();
  const to = new Set<string>();
  const dup = (set: Set<string>, key: string, message: string): void => {
    if (set.has(key)) issues.push({ level: "ERROR", path: entry, message });
    else set.add(key);
  };
  const checkBlock = (kind: "ADDED" | "MODIFIED", b: Block): void => {
    const text = bodyOf(b.raw);
    if (!text) issues.push({ level: "ERROR", path: entry, message: containsShallOrMust(b.name) ? missingShallMessage(`${kind} "${b.name}"`, b.name) : `${kind} "${b.name}" is missing requirement text` });
    else if (!containsShallOrMust(text)) issues.push({ level: "WARNING", path: entry, message: missingShallMessage(`${kind} "${b.name}"`, b.name, true) });
    if (kind === "ADDED" && text && text.length > MAX_REQUIREMENT_TEXT) issues.push({ level: "WARNING", path: entry, message: `ADDED "${b.name}": ${M.REQUIREMENT_TOO_LONG}` });
    if (countScenarios(b.raw) < 1) issues.push({ level: "ERROR", path: entry, message: `${kind} "${b.name}" must include at least one scenario${emptyScenarioHint(b.raw)}` });
    issues.push(...stepIssues(b.raw, `${kind} "${b.name}"`, entry));
  };
  for (const b of added) {
    deltas++;
    dup(addedNames, normalizeName(b.name), `Duplicate requirement in ADDED: "${b.name}"`);
    checkBlock("ADDED", b);
  }
  for (const b of modified) {
    deltas++;
    dup(modifiedNames, normalizeName(b.name), `Duplicate requirement in MODIFIED: "${b.name}"`);
    checkBlock("MODIFIED", b);
  }
  if (main !== null && modified.length) issues.push(...mainIssues(modified, renamed, main, entry, retired));
  for (const n of removed) {
    deltas++;
    dup(removedSet, normalizeName(n), `Duplicate requirement in REMOVED: "${n}"`);
  }
  for (const r of renamed) {
    deltas++;
    dup(from, normalizeName(r.from), `Duplicate FROM in RENAMED: "${r.from}"`);
    dup(to, normalizeName(r.to), `Duplicate TO in RENAMED: "${r.to}"`);
  }
  for (const n of modifiedNames) {
    if (removedSet.has(n)) issues.push({ level: "ERROR", path: entry, message: `Requirement present in both MODIFIED and REMOVED: "${n}"` });
    if (addedNames.has(n)) issues.push({ level: "ERROR", path: entry, message: `Requirement present in both MODIFIED and ADDED: "${n}"` });
  }
  for (const n of addedNames) if (removedSet.has(n)) issues.push({ level: "ERROR", path: entry, message: `Requirement present in both ADDED and REMOVED: "${n}"` });
  for (const r of renamed) {
    const fk = normalizeName(r.from);
    const tk = normalizeName(r.to);
    if (modifiedNames.has(fk)) issues.push({ level: "ERROR", path: entry, message: `MODIFIED references old name from RENAMED. Use new header for "${r.to}"` });
    if (addedNames.has(tk)) issues.push({ level: "ERROR", path: entry, message: `RENAMED TO collides with ADDED for "${r.to}"` });
    const hit = [...removedSet].find((x) => foldName(x) === foldName(fk));
    if (hit !== undefined) issues.push({ level: "ERROR", path: entry, message: `Requirement present in both RENAMED and REMOVED: "${r.from}"` + (hit === fk ? "" : ` (REMOVED spells it "${hit}")`) });
  }
  return { issues, deltas };
}

/** A MODIFIED block against the main spec: a dropped scenario is an ERROR, a replacement that grows past the limit is a WARNING. */
function mainIssues(modified: Block[], renamed: { from: string; to: string }[], mainContent: string, entry: string, retired: ReadonlySet<string>): Issue[] {
  const current = mainBlocks(mainContent);
  const renamedFrom = new Map(renamed.map((r) => [normalizeName(r.to), normalizeName(r.from)]));
  const blockFor = (name: string): Block | undefined => {
    const seen = new Set<string>();
    let key: string | undefined = name;
    while (key !== undefined && !seen.has(key)) {
      const b = current.get(key);
      if (b) return b;
      seen.add(key);
      key = renamedFrom.get(key);
    }
    return undefined;
  };
  const away = new Set(renamed.map((r) => normalizeName(r.from)));
  const out: Issue[] = [];
  for (const b of modified) {
    const key = normalizeName(b.name);
    if (away.has(key)) continue;
    const cur = blockFor(key);
    if (!cur) continue;
    const next = bodyOf(b.raw);
    const curLen = bodyOf(cur.raw).length;
    if (next && next.length > MAX_REQUIREMENT_TEXT && next.length > curLen) out.push({ level: "WARNING", path: entry, message: `MODIFIED "${b.name}": ${M.REQUIREMENT_TOO_LONG}` });
    const d = scenarioDiff(cur, b, retired);
    // REQ-CHK-021 a retired scenario may go, with one warning for each
    for (const id of d.dropped) out.push({ level: "WARNING", path: entry, message: dropMessage(b.name, id) });
    if (d.missing.length === 0) continue;
    out.push({ level: "ERROR", path: entry, message: `MODIFIED "${b.name}" omits scenario(s) the current spec still has: ${d.missing.map((n) => `"${n}"`).join(", ")}. ${scenarioBalance(d)} Copy the omitted scenarios into the MODIFIED block (a MODIFIED requirement replaces the whole block, so archive refuses to drop them).` });
  }
  return out;
}

