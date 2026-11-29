// REQ-CHK-015 REQ-CHK-016 the shared reader of the validator: sections, requirement blocks, scenario blocks, and the step check.
// The fence rule is fenceMask of src/check/length.ts and the body rule is requirementText there, so the validator has no second copy (D4).
import { fenceMask, requirementText } from "../check/length.ts";


export type Level = "ERROR" | "WARNING" | "INFO";
export interface Issue {
  level: Level;
  path: string;
  message: string;
  line?: number;
}

/** Strip a BOM and fold line ends, as OpenSpec does before any parse. */
export const normalize = (content: string): string => content.replace(/^﻿/, "").replace(/\r\n?/g, "\n");

export const stripClosingSequence = (title: string): string => title.replace(/[ \t]+#+[ \t]*$/, "").trim();
export const normalizeName = stripClosingSequence;
export const foldName = (name: string): string => normalizeName(name).toLowerCase().replace(/\s+/g, " ");

export const REQUIREMENT_HEADER = /^###\s*Requirement:\s*(.+)\s*$/i;
export const REQUIREMENTS_SECTION = /^##\s+Requirements(?:[ \t]+#+)?\s*$/i;

export interface Section {
  level: number;
  title: string;
  content: string;
  children: Section[];
}

/** The header tree of a file. A header inside a fence is text. */
export function parseSections(lines: string[], mask: boolean[]): Section[] {
  const sections: Section[] = [];
  const stack: Section[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (mask[i]) continue;
    const h = /^(#{1,6})\s+(.+)$/.exec(lines[i]!);
    if (!h) continue;
    const level = h[1]!.length;
    const content: string[] = [];
    for (let j = i + 1; j < lines.length; j++) {
      const n = mask[j] ? null : /^(#{1,6})\s+/.exec(lines[j]!);
      if (n && n[1]!.length <= level) break;
      content.push(lines[j]!);
    }
    const s: Section = { level, title: stripClosingSequence(h[2]!), content: content.join("\n").trim(), children: [] };
    while (stack.length && stack[stack.length - 1]!.level >= level) stack.pop();
    if (!stack.length) sections.push(s);
    else stack[stack.length - 1]!.children.push(s);
    stack.push(s);
  }
  return sections;
}

export function findSection(sections: Section[], title: string): Section | undefined {
  for (const s of sections) {
    if (s.title.toLowerCase() === title.toLowerCase()) return s;
    const c = findSection(s.children, title);
    if (c) return c;
  }
  return undefined;
}

export interface Block {
  /** 1-based line of the header. */
  line: number;
  name: string;
  /** The header line and the lines to the next requirement header, trimmed at the end. */
  raw: string;
}

/**
 * The requirement blocks of lines[start, end), outside fences. A block ends at the next requirement header or `## ` header.
 * `preamble` holds the lines before the first block, with their 1-based line numbers.
 */
export function readBlocks(lines: string[], mask: boolean[], start: number, end: number): { blocks: Block[]; preamble: { line: number; text: string }[] } {
  const isReq = (i: number): boolean => !mask[i] && REQUIREMENT_HEADER.test(lines[i]!);
  const isTop = (i: number): boolean => !mask[i] && /^##\s+/.test(lines[i]!);
  const preamble: { line: number; text: string }[] = [];
  let i = start;
  while (i < end && !isReq(i)) {
    preamble.push({ line: i + 1, text: lines[i]! });
    i++;
  }
  const blocks: Block[] = [];
  while (i < end) {
    if (!isReq(i)) {
      i++;
      continue;
    }
    const at = i;
    const name = normalizeName(REQUIREMENT_HEADER.exec(lines[i]!)![1]!);
    const body = [lines[i]!];
    i++;
    while (i < end && !isReq(i) && !isTop(i)) body.push(lines[i++]!);
    blocks.push({ line: at + 1, name, raw: body.join("\n").trimEnd() });
  }
  return { blocks, preamble };
}

export const bodyOf = (raw: string): string => requirementText(raw.split("\n").slice(1));
export const containsShallOrMust = (text: string): boolean => /\b(SHALL|MUST)\b/.test(text);

export function missingShallMessage(prefix: string, blockName: string, guidanceOnly = false): string {
  const base = `${prefix} ${guidanceOnly ? "should" : "must"} contain SHALL or MUST`;
  const suffix = guidanceOnly ? " (RFC 2119 best practice for English specs)" : "";
  if (containsShallOrMust(blockName)) {
    return `${base} in the requirement body, not only in the header. Move the SHALL/MUST statement to the line immediately after the "### Requirement: ..." header.${suffix}`;
  }
  return `${base}${suffix}`;
}

const SCENARIO_HEADER = /^####\s+/;
const SCENARIO_BODY_END = /^#{1,4}\s/;

/** The bodies of the `#### ` children of a requirement body, outside fences. */
function scenarioBodies(bodyLines: string[]): string[] {
  const mask = fenceMask(bodyLines);
  const out: string[] = [];
  for (let i = 0; i < bodyLines.length; i++) {
    if (mask[i] || !SCENARIO_HEADER.test(bodyLines[i]!)) continue;
    let end = i + 1;
    while (end < bodyLines.length && (mask[end] || !SCENARIO_BODY_END.test(bodyLines[end]!))) end++;
    out.push(bodyLines.slice(i + 1, end).join("\n"));
  }
  return out;
}

/** A scenario counts when its body has text. */
export const countScenarios = (raw: string): number => scenarioBodies(raw.split("\n").slice(1)).filter((b) => b.trim().length > 0).length;

export function emptyScenarioHint(raw: string): string {
  const empty = scenarioBodies(raw.split("\n").slice(1)).filter((b) => b.trim().length === 0).length;
  return empty === 0 ? "" : ' (a scenario header with no body under it does not count; add its steps, e.g. "- **WHEN** ..." and "- **THEN** ...")';
}

export const scenarioName = (headerText: string): string => headerText.replace(/[ \t]+#+[ \t]*$/, "").replace(/^Scenario:\s*/i, "").trim();

export interface ScenarioBlock {
  name: string;
  raw: string;
}

/** Every `#### ` child of a requirement block, header line included, in document order. */
export function scenarioBlocks(raw: string): ScenarioBlock[] {
  const lines = normalize(raw).split("\n");
  const mask = fenceMask(lines);
  const out: ScenarioBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    if (mask[i] || !SCENARIO_HEADER.test(lines[i]!)) {
      i++;
      continue;
    }
    const start = i;
    const name = scenarioName(lines[i]!.replace(SCENARIO_HEADER, ""));
    i++;
    while (i < lines.length && (mask[i] || !SCENARIO_HEADER.test(lines[i]!))) i++;
    out.push({ name, raw: lines.slice(start, i).join("\n").trimEnd() });
  }
  return out;
}

function stepCoverage(raw: string): { trigger: boolean; outcome: boolean } {
  const lines = normalize(raw).split("\n");
  const mask = fenceMask(lines);
  let trigger = false;
  let outcome = false;
  for (let i = 1; i < lines.length; i++) {
    if (mask[i]) continue;
    const l = lines[i]!;
    if (/(?:\*\*|__)(?:WHEN|GIVEN):?(?:\*\*|__)/i.test(l) || /\b(?:WHEN|GIVEN)\b/.test(l)) trigger = true;
    if (/(?:\*\*|__)THEN:?(?:\*\*|__)/i.test(l) || /\bTHEN\b/.test(l)) outcome = true;
  }
  return { trigger, outcome };
}

/** A labeled scenario with a body, and no trigger or no outcome, is a WARNING. */
export function stepIssues(raw: string, label: string, path: string): Issue[] {
  const out: Issue[] = [];
  for (const s of scenarioBlocks(raw)) {
    const [header, ...rest] = s.raw.split("\n");
    if (rest.join("\n").trim().length === 0) continue;
    if (!/^Scenario:\s*/i.test(header!.replace(SCENARIO_HEADER, ""))) continue;
    const { trigger, outcome } = stepCoverage(s.raw);
    if (trigger && outcome) continue;
    const missing = [!trigger && "a WHEN/GIVEN step", !outcome && "a THEN step"].filter((p) => p !== false).join(" and ");
    out.push({
      level: "WARNING",
      path,
      message: `${label}: scenario "${s.name}" is missing ${missing}. A scenario needs a trigger and an outcome, e.g. "- **WHEN** an invoice is voided" and "- **THEN** a credit note is issued".`,
    });
  }
  return out;
}
