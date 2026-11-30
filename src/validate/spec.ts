// REQ-CHK-015 the rules of OpenSpec 2.2.0 for one main spec. It returns the ERROR and WARNING issues of validateSpec.
import { fenceMask, MAX_REQUIREMENT_CHARS, requirementText } from "../check/length.ts";
import { isPlaceholderPurpose, purposeOf } from "../check/purpose.ts";
import {
  bodyOf, containsShallOrMust, findSection, type Issue, missingShallMessage, normalize, normalizeName, parseSections, readBlocks,
  REQUIREMENT_HEADER, REQUIREMENTS_SECTION, type Section, stepIssues,
} from "./blocks.ts";
import { M, MIN_PURPOSE } from "./messages.ts";

/** The text of a requirement section: its body, or its title when the body is empty. */
function sectionText(s: Section): string {
  return requirementText(s.content.split("\n")) || s.title.trim();
}

/** Structure issues: a delta header in a main spec, a requirement outside `## Requirements`, a duplicate name. */
export function structureIssues(lines: string[], mask: boolean[]): Issue[] {
  const out: Issue[] = [];
  const at = lines.findIndex((l, i) => !mask[i] && REQUIREMENTS_SECTION.test(l));
  let end = lines.length;
  if (at !== -1) for (let i = at + 1; i < lines.length; i++) if (!mask[i] && /^##\s+/.test(lines[i]!)) { end = i; break; }
  const seen = new Map<string, number>();
  for (let i = 0; i < lines.length; i++) {
    if (mask[i]) continue;
    const t = lines[i]!.trim();
    if (!t) continue;
    if (/^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\s+Requirements(?:[ \t]+#+)?\s*$/i.test(lines[i]!)) {
      out.push({ level: "ERROR", path: "file", line: i + 1, message: `Main spec contains delta header "${t}". Delta headers are only valid inside openspec/changes/<name>/specs/<capability-path>/spec.md and truncate the parsed ## Requirements section.` });
      continue;
    }
    const m = REQUIREMENT_HEADER.exec(lines[i]!);
    if (!m) continue;
    if (!(at !== -1 && i > at && i < end)) {
      out.push({ level: "ERROR", path: "file", line: i + 1, message: `Requirement header "${t}" appears outside the main ## Requirements section. Main specs only parse requirements inside that section, so this requirement is currently invisible to validate, list, and archive.` });
      continue;
    }
    const name = normalizeName(m[1]!);
    const prev = seen.get(name);
    if (prev !== undefined) out.push({ level: "ERROR", path: "file", line: i + 1, message: `Requirement header "${t}" duplicates the requirement declared on line ${prev}. Requirement names must be unique so spec updates cannot discard one block while updating another.` });
    else seen.set(name, i + 1);
  }
  return out;
}

export function validateMainSpec(content: string): Issue[] {
  const text = normalize(content);
  const lines = text.split("\n");
  const mask = fenceMask(lines);
  const sections = parseSections(lines, mask);
  const purpose = findSection(sections, "Purpose")?.content ?? "";
  const reqSection = findSection(sections, "Requirements");
  // a missing or empty section stops the parse, and the one error carries the guide
  if (!purpose) return [{ level: "ERROR", path: "file", message: `${M.NO_PURPOSE}. ${M.GUIDE_MISSING_SPEC_SECTIONS}` }];
  if (!reqSection) return [{ level: "ERROR", path: "file", message: `${M.NO_REQUIREMENTS_SECTION}. ${M.GUIDE_MISSING_SPEC_SECTIONS}` }];
  const issues: Issue[] = [];
  const reqs = reqSection.children.map((c) => ({
    name: normalizeName(c.title.replace(/^Requirement:\s*/i, "")),
    text: sectionText(c),
    scenarios: c.children.filter((s) => s.content.trim().length > 0).length,
  }));
  if (reqs.length < 1) issues.push({ level: "ERROR", path: "requirements", message: M.NO_REQUIREMENTS });
  reqs.forEach((r, i) => {
    if (r.scenarios < 1) issues.push({ level: "ERROR", path: `requirements.${i}.scenarios`, message: M.REQUIREMENT_NO_SCENARIOS });
  });
  issues.push(...structureIssues(lines, mask));
  const overview = purpose.trim();
  // the Purpose of REQ-CHK-011 is read through purposeOf, so the check and the validator agree on the line
  const p = purposeOf(text);
  if (isPlaceholderPurpose(overview)) issues.push({ level: "WARNING", path: "overview", ...(p ? { line: p.line } : {}), message: M.PURPOSE_IS_PLACEHOLDER });
  else if (overview.length < MIN_PURPOSE) issues.push({ level: "WARNING", path: "overview", message: M.PURPOSE_TOO_BRIEF });
  reqs.forEach((r, i) => {
    if (r.text.length > MAX_REQUIREMENT_CHARS) issues.push({ level: "WARNING", path: `requirements[${i}]`, message: M.REQUIREMENT_TOO_LONG });
    if (r.scenarios === 0) issues.push({ level: "WARNING", path: `requirements[${i}].scenarios`, message: `${M.REQUIREMENT_NO_SCENARIOS}. ${M.GUIDE_SCENARIO_FORMAT}` });
  });
  // the body keyword and the scenario steps, read from the blocks of `## Requirements`
  const at = lines.findIndex((l, i) => !mask[i] && REQUIREMENTS_SECTION.test(l));
  if (at !== -1) {
    let end = lines.length;
    for (let i = at + 1; i < lines.length; i++) if (!mask[i] && /^##\s+/.test(lines[i]!)) { end = i; break; }
    readBlocks(lines, mask, at + 1, end).blocks.forEach((b, i) => {
      const body = bodyOf(b.raw);
      if (!body) issues.push({ level: "ERROR", path: `requirements[${i}]`, message: missingShallMessage(`Requirement "${b.name}"`, b.name) });
      else if (!containsShallOrMust(body)) issues.push({ level: "WARNING", path: `requirements[${i}]`, message: missingShallMessage(`Requirement "${b.name}"`, b.name, true) });
      issues.push(...stepIssues(b.raw, `Requirement "${b.name}"`, `requirements[${i}].scenarios`));
    });
  }
  return issues;
}
