// REQ-CHK-018 REQ-CHK-011 the validator as findings of `check --strict`. One fault prints once, under one rule (D6).
import type { Finding } from "../check/check.ts";
import { proposalOnly } from "../planning/state.ts";
import type { Issue } from "./blocks.ts";
import { NO_DELTAS } from "./change.ts";
import { M } from "./messages.ts";
import { validateRepo } from "./run.ts";

/** REQ-CHK-012 owns the length WARNING of an ADDED or MODIFIED block. */
function lengthOwned(i: Issue): boolean {
  return i.level === "WARNING" && /^(ADDED|MODIFIED) "/.test(i.message) && i.message.endsWith(M.REQUIREMENT_TOO_LONG);
}

/** The file that a finding of an item points at. A change issue names its path under `specs/`, or the change folder. */
function fileOf(type: "spec" | "change", id: string, path: string): string {
  if (type === "spec") return `openspec/specs/${id}/spec.md`;
  const base = `openspec/changes/${id}`;
  if (path === "tasks.md" || path === ".openspec.yaml") return `${base}/${path}`;
  if (path === "file") return `${base}/.openspec.yaml`;
  return `${base}/specs/${path}`;
}

export interface Leveled {
  finding: Finding;
  level: "ERROR" | "WARNING";
}

/**
 * REQ-CHK-018 one pass of the validator, as findings with their level.
 * REQ-CHK-011 the placeholder Purpose becomes `placeholder-purpose`, read by the same section finder as the validator.
 * The baseline key of `invalid-spec` is the file and the detail, so the detail starts with the path of the issue (073/D5).
 */
export function validatorFindings(root: string): Leveled[] {
  const out: Leveled[] = [];
  for (const item of validateRepo(root, true)) {
    for (const i of item.issues) {
      if (i.level === "INFO" || lengthOwned(i)) continue;
      // REQ-CHK-029 the owner reads the proposal first, so a missing delta is no fault yet. The validator keeps its verdict for `archive` and `upstream`.
      if (item.type === "change" && i.message.startsWith(NO_DELTAS) && proposalOnly(root, item.id)) continue;
      const file = fileOf(item.type, item.id, i.path);
      if (item.type === "spec" && i.message === M.PURPOSE_IS_PLACEHOLDER) {
        out.push({ level: "WARNING", finding: { file, line: i.line ?? 1, rule: "placeholder-purpose", id: item.id } });
        continue;
      }
      out.push({ level: i.level, finding: { file, line: i.line ?? 1, rule: "invalid-spec", id: `${item.type}/${item.id}`, detail: `${i.path}: ${i.message.split("\n")[0]!.trim()}` } });
    }
  }
  return out;
}

export const validateFindings = (root: string): Finding[] => validatorFindings(root).map((l) => l.finding);
