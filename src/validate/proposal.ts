// REQ-CHK-019 the proposal rules of OpenSpec 2.2.0 for one proposal.md: the Why section and the What Changes section.
import { fenceMask } from "../check/length.ts";
import { findSection, type Issue, normalize, parseSections } from "./blocks.ts";

const MIN_WHY = 50;
const MAX_WHY = 1000;
const GUIDE_SECTIONS = 'Missing required sections. Expected headers: "## Why" and "## What Changes". Ensure deltas are documented in specs/ using delta headers.';

/**
 * The issues of one proposal. A missing or empty `## Why` or `## What Changes` is one issue and stops the rest, as in OpenSpec.
 * `archive` prints each issue as a warning. It never refuses on them.
 */
export function validateProposal(content: string): Issue[] {
  const lines = normalize(content).split("\n");
  const sections = parseSections(lines, fenceMask(lines));
  const why = findSection(sections, "Why")?.content ?? "";
  const what = findSection(sections, "What Changes")?.content ?? "";
  if (!why) return [{ level: "ERROR", path: "file", message: `Change must have a Why section. ${GUIDE_SECTIONS}` }];
  if (!what) return [{ level: "ERROR", path: "file", message: `Change must have a What Changes section. ${GUIDE_SECTIONS}` }];
  const out: Issue[] = [];
  if (why.length < MIN_WHY) out.push({ level: "ERROR", path: "why", message: `Why section must be at least ${MIN_WHY} characters` });
  if (why.length > MAX_WHY) out.push({ level: "ERROR", path: "why", message: `Why section should not exceed ${MAX_WHY} characters` });
  return out;
}
