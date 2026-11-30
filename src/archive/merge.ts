// REQ-CLI-014 the merge of one delta spec into one main spec, after `buildUpdatedSpec` of OpenSpec 2.2.0.
// It is a pure function of two strings. It reads no file and writes none.
import { fenceMask } from "../check/length.ts";
import { type Block, findSection, foldName, normalize, normalizeName, parseSections, readBlocks, REQUIREMENT_HEADER, REQUIREMENTS_SECTION } from "../validate/blocks.ts";
import { dropMessage, frontmatterEnd, readDelta, scenarioBalance, scenarioDiff } from "../validate/delta.ts";
import { MIN_PURPOSE } from "../validate/messages.ts";

export class MergeError extends Error {}

export interface Counts {
  added: number;
  modified: number;
  removed: number;
  renamed: number;
}

export interface MergeInput {
  /** The capability path, such as `check` or `area/check`. */
  cap: string;
  /** The change name, for the placeholder Purpose of a new capability. */
  changeName: string;
  delta: string;
  /** The main spec, or null when the capability is new. */
  main: string | null;
  /** REQ-CHK-021 the retired IDs of decisions/retired-ids.md. A MODIFIED block may omit such a scenario. */
  retired?: ReadonlySet<string>;
}

export interface MergeResult {
  rebuilt: string;
  counts: Counts;
  warnings: string[];
  isNew: boolean;
}

const PLACEHOLDER_PREFIX = "TBD - created by archiving change ";
const PLACEHOLDER_SUFFIX = ". Update Purpose after archive.";

/** Blank out `<!-- ... -->` spans and keep the line count. An unclosed comment runs to the end. */
function maskHtmlComments(text: string): string {
  const blank = (t: string): string => t.replace(/[^\n]/g, " ");
  let out = "";
  let at = 0;
  for (;;) {
    const open = text.indexOf("<!--", at);
    if (open === -1) return out + text.slice(at);
    out += text.slice(at, open);
    let close = -1;
    for (let i = open + 4; i < text.length; i++) {
      if (text.startsWith("-->", i)) { close = i + 3; break; }
      if (text.startsWith("--!>", i)) { close = i + 4; break; }
    }
    if (close === -1) return out + blank(text.slice(open));
    out += blank(text.slice(open, close));
    at = close;
  }
}

/** The text under `## Purpose` of a delta, or undefined when it is absent or only a comment or a fence. */
export function extractPurpose(content: string): string | undefined {
  const lines = normalize(content).split("\n");
  lines.fill("", 0, frontmatterEnd(lines));
  const masked = maskHtmlComments(lines.join("\n")).split("\n");
  const mask = fenceMask(masked);
  const start = masked.findIndex((l, i) => !mask[i] && /^##\s+Purpose(?:[ \t]+#+)?\s*$/i.test(l));
  if (start === -1) return undefined;
  let end = masked.length;
  for (let i = start + 1; i < masked.length; i++) if (!mask[i] && /^##\s+/.test(masked[i]!)) { end = i; break; }
  const prose = masked.slice(start + 1, end).filter((_, o) => !mask[start + 1 + o]).join("\n").trim();
  if (!prose) return undefined;
  return lines.slice(start + 1, end).join("\n").trim() || undefined;
}

/** The skeleton of a new capability. */
export function skeleton(cap: string, changeName: string, purpose?: string): string {
  const body = purpose?.trim() || `${PLACEHOLDER_PREFIX}${changeName}${PLACEHOLDER_SUFFIX}`;
  return `# ${cap} Specification\n\n## Purpose\n\n${body}\n\n## Requirements\n`;
}

/** The Purpose that a skeleton reads back, or null when the carried text would leave the spec unreadable. */
function readableOverview(text: string): string | null {
  if (text.includes("<!--")) return null;
  const lines = text.split("\n");
  const mask = fenceMask(lines);
  const sections = parseSections(lines, mask);
  const purpose = findSection(sections, "Purpose")?.content.trim();
  if (!purpose || !findSection(sections, "Requirements")) return null;
  const purposeLines = purpose.split("\n");
  const pm = fenceMask(purposeLines);
  if (purposeLines.some((l, i) => !pm[i] && (REQUIREMENT_HEADER.test(l) || /^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\s+Requirements/i.test(l)))) return null;
  return purpose;
}

interface Parts {
  before: string;
  headerLine: string;
  preamble: string;
  blocks: Block[];
  after: string;
}

/** The main spec split around `## Requirements`. */
function splitMain(content: string): Parts {
  const text = normalize(content);
  const lines = text.split("\n");
  const mask = fenceMask(lines);
  const at = lines.findIndex((l, i) => !mask[i] && REQUIREMENTS_SECTION.test(l));
  if (at === -1) {
    const before = text.trimEnd();
    return { before: before ? before + "\n\n" : "", headerLine: "## Requirements", preamble: "", blocks: [], after: "\n" };
  }
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i++) if (!mask[i] && /^##\s+/.test(lines[i]!)) { end = i; break; }
  const { blocks, preamble } = readBlocks(lines, mask, at + 1, end);
  const before = lines.slice(0, at).join("\n");
  const after = lines.slice(end).join("\n");
  return {
    before: before.trimEnd() ? before + "\n" : before,
    headerLine: lines[at]!,
    preamble: preamble.map((p) => p.text).join("\n").trimEnd(),
    blocks,
    after: after.startsWith("\n") ? after : "\n" + after,
  };
}

function collapseBlankRuns(content: string): string {
  const lines = content.split("\n");
  const mask = fenceMask(lines);
  const kept: string[] = [];
  let run = 0;
  lines.forEach((l, i) => {
    if (mask[i]) { run = 0; kept.push(l); return; }
    if (l === "") {
      run++;
      if (run > 1) return;
      kept.push(l);
      return;
    }
    run = 0;
    kept.push(l);
  });
  return kept.join("\n");
}

const sameRaw = (a: string, b: string): boolean => a.replace(/\r\n?/g, "\n").trim() === b.replace(/\r\n?/g, "\n").trim();

/** The dominant line ending of a file, or undefined when it has no line break. CRLF wins a tie. */
function lineEnding(content: string): "\r\n" | "\n" | undefined {
  const crlf = content.match(/\r\n/g)?.length ?? 0;
  const lf = content.match(/(?<!\r)\n/g)?.length ?? 0;
  if (crlf === 0 && lf === 0) return undefined;
  return crlf >= lf ? "\r\n" : "\n";
}

/** REQ-CLI-014 apply RENAMED, REMOVED, MODIFIED, then ADDED to the main spec, by normalized name. */
export function mergeSpec(input: MergeInput): MergeResult {
  const { cap, changeName, delta, main } = input;
  const warnings: string[] = [];
  const plan = readDelta(delta);
  if (plan.unpaired.length) {
    const first = plan.unpaired[0]!;
    throw new MergeError(`${cap} validation failed - RENAMED entry on line ${first.line} has no matching ${first.side === "FROM" ? "TO" : "FROM"}: for header "### Requirement: ${first.name}". Write each rename as a FROM: line followed immediately by its TO: line.`);
  }
  const once = (names: string[], label: string, what: (n: string) => string = (n) => n): Set<string> => {
    const seen = new Set<string>();
    for (const n of names) {
      const k = normalizeName(n);
      if (seen.has(k)) throw new MergeError(`${cap} validation failed - duplicate ${what(label)} for header "### Requirement: ${n}"`);
      seen.add(k);
    }
    return seen;
  };
  const addedNames = once(plan.added.map((b) => b.name), "requirement in ADDED");
  const modifiedNames = once(plan.modified.map((b) => b.name), "requirement in MODIFIED");
  const removedNames = once(plan.removed, "requirement in REMOVED");
  once(plan.renamed.map((r) => r.from), "FROM in RENAMED");
  once(plan.renamed.map((r) => r.to), "TO in RENAMED");
  for (const { from, to } of plan.renamed) {
    const fromKey = normalizeName(from);
    const toKey = normalizeName(to);
    const hit = [...removedNames].find((r) => foldName(r) === foldName(fromKey));
    if (hit !== undefined) {
      throw new MergeError(`${cap} validation failed - requirement present in multiple sections (RENAMED and REMOVED) for header "### Requirement: ${from}"${hit === fromKey ? "" : ` (REMOVED spells it "${hit}")`}`);
    }
    if (modifiedNames.has(fromKey)) throw new MergeError(`${cap} validation failed - when a rename exists, MODIFIED must reference the NEW header "### Requirement: ${to}"`);
    if (addedNames.has(toKey)) throw new MergeError(`${cap} validation failed - RENAMED TO header collides with ADDED for "### Requirement: ${to}"`);
  }
  const conflicts: { name: string; a: string; b: string }[] = [];
  for (const n of modifiedNames) {
    if (removedNames.has(n)) conflicts.push({ name: n, a: "MODIFIED", b: "REMOVED" });
    if (addedNames.has(n)) conflicts.push({ name: n, a: "MODIFIED", b: "ADDED" });
  }
  for (const n of addedNames) if (removedNames.has(n)) conflicts.push({ name: n, a: "ADDED", b: "REMOVED" });
  if (conflicts.length) throw new MergeError(`${cap} validation failed - requirement present in multiple sections (${conflicts[0]!.a} and ${conflicts[0]!.b}) for header "### Requirement: ${conflicts[0]!.name}"`);
  if (plan.added.length + plan.modified.length + plan.removed.length + plan.renamed.length === 0) {
    throw new MergeError(`Delta parsing found no operations for ${cap}. Provide ADDED/MODIFIED/REMOVED/RENAMED sections in change spec.`);
  }

  const deltaPurpose = extractPurpose(delta);
  let target: string;
  let isNew = false;
  if (main !== null) {
    target = main;
    const existing = extractPurpose(main);
    if (deltaPurpose && existing && existing !== deltaPurpose) warnings.push(`${cap} - delta Purpose ignored; ${cap} already has one. Edit the main spec directly to change it.`);
  } else {
    if (plan.modified.length || plan.renamed.length) {
      throw new MergeError(`${cap}: target spec does not exist; only ADDED requirements are allowed for new specs. MODIFIED and RENAMED operations require an existing spec.`);
    }
    if (plan.removed.length) warnings.push(`${cap} - ${plan.removed.length} REMOVED requirement(s) ignored for new spec (nothing to remove).`);
    isNew = true;
    target = skeleton(cap, changeName, deltaPurpose);
    if (deltaPurpose) {
      const overview = readableOverview(target);
      if (!overview) {
        target = skeleton(cap, changeName);
        warnings.push(`${cap} - delta Purpose ignored (it would leave the new spec unreadable); wrote the placeholder Purpose instead.`);
      } else if (overview.length < MIN_PURPOSE) {
        warnings.push(`${cap} - carried Purpose is under ${MIN_PURPOSE} characters; validation reports it as too brief.`);
      }
    }
  }

  const parts = splitMain(target);
  const byName = new Map<string, Block>();
  for (const b of parts.blocks) byName.set(normalizeName(b.name), b);
  const order = parts.blocks.map((b) => normalizeName(b.name));
  const counts: Counts = { added: 0, modified: 0, removed: 0, renamed: 0 };

  for (const r of plan.renamed) {
    const from = normalizeName(r.from);
    const to = normalizeName(r.to);
    if (!byName.has(from)) {
      if (byName.has(to)) {
        const near = [...byName.keys()].find((k) => k !== to && foldName(k) === foldName(from));
        if (near !== undefined) throw new MergeError(`${cap} RENAMED failed for header "### Requirement: ${r.from}" - source not found, but "### Requirement: ${byName.get(near)!.name}" exists; fix the header to match it exactly`);
        continue;
      }
      throw new MergeError(`${cap} RENAMED failed for header "### Requirement: ${r.from}" - source not found`);
    }
    if (byName.has(to)) throw new MergeError(`${cap} RENAMED failed for header "### Requirement: ${r.to}" - target already exists`);
    const near = [...byName.keys()].find((k) => k !== from && foldName(k) === foldName(to));
    if (near !== undefined) throw new MergeError(`${cap} RENAMED failed for header "### Requirement: ${r.to}" - "### Requirement: ${byName.get(near)!.name}" already exists and differs only in case or spacing; choose a distinct name`);
    const block = byName.get(from)!;
    const raw = block.raw.split("\n");
    raw[0] = `### Requirement: ${to}`;
    byName.delete(from);
    byName.set(to, { line: block.line, name: to, raw: raw.join("\n") });
    const at = order.indexOf(from);
    if (at >= 0) order[at] = to;
    counts.renamed++;
  }

  for (const name of plan.removed) {
    const key = normalizeName(name);
    if (!byName.has(key)) {
      if (!isNew) {
        const near = [...byName.keys()].find((k) => foldName(k) === foldName(key));
        if (near !== undefined) throw new MergeError(`${cap} REMOVED failed for header "### Requirement: ${name}" - not found, but "### Requirement: ${byName.get(near)!.name}" exists; fix the header to match it exactly`);
        warnings.push(`${cap} - REMOVED requirement "${name}" is not in the current spec; treating it as already removed.`);
      }
      continue;
    }
    byName.delete(key);
    counts.removed++;
  }

  for (const mod of plan.modified) {
    const key = normalizeName(mod.name);
    const current = byName.get(key);
    if (!current) throw new MergeError(`${cap} MODIFIED failed for header "### Requirement: ${mod.name}" - not found`);
    const header = REQUIREMENT_HEADER.exec(mod.raw.split("\n")[0]!);
    if (!header || normalizeName(header[1]!) !== key) throw new MergeError(`${cap} MODIFIED failed for header "### Requirement: ${mod.name}" - header mismatch in content`);
    const diff = scenarioDiff(current, mod, input.retired);
    for (const s of diff.dropped) warnings.push(dropMessage(mod.name, s));
    if (diff.missing.length) {
      throw new MergeError(`${cap} MODIFIED failed for header "### Requirement: ${mod.name}" - current spec contains scenario(s) not present in the modified block: ${diff.missing.map((n) => `"${n}"`).join(", ")}. ${scenarioBalance(diff)} Refresh the change spec before archiving to avoid dropping scenarios.`);
    }
    if (!sameRaw(current.raw, mod.raw)) counts.modified++;
    byName.set(key, mod);
  }

  for (const add of plan.added) {
    const key = normalizeName(add.name);
    const existing = byName.get(key);
    if (existing) {
      if (sameRaw(existing.raw, add.raw)) continue;
      throw new MergeError(`${cap} ADDED failed for header "### Requirement: ${add.name}" - already exists`);
    }
    const near = [...byName.keys()].find((k) => foldName(k) === foldName(key));
    if (near !== undefined) throw new MergeError(`${cap} ADDED failed for header "### Requirement: ${add.name}" - "### Requirement: ${byName.get(near)!.name}" already exists and differs only in case or spacing; use MODIFIED with that exact header to change it, or choose a distinct name`);
    byName.set(key, add);
    counts.added++;
  }

  const kept: Block[] = [];
  const seen = new Set<string>();
  parts.blocks.forEach((_, i) => {
    const key = order[i]!;
    const replacement = byName.get(key);
    if (replacement) {
      kept.push(replacement);
      seen.add(key);
    }
  });
  for (const [key, block] of byName) if (!seen.has(key)) kept.push(block);

  const body = [parts.preamble.trim() ? parts.preamble.trimEnd() : ""].filter(Boolean).concat(kept.map((b) => b.raw)).join("\n\n").trimEnd();
  const rebuilt = collapseBlankRuns([parts.before.trimEnd(), parts.headerLine, body, parts.after.trim()].filter((s) => s !== "").join("\n\n")).trimEnd() + "\n";
  const ending = main === null ? undefined : lineEnding(main);
  return { rebuilt: ending === "\r\n" ? rebuilt.replace(/\n/g, "\r\n") : rebuilt, counts, warnings, isNew };
}
