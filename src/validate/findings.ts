// REQ-CHK-018 REQ-CHK-011 the validator as findings of `check --strict`. One fault prints once, under one rule (D6).
import type { Finding } from "../check/check.ts";
import { placeholderPurposeWarnings } from "../check/purpose.ts";
import type { Issue } from "./blocks.ts";
import { M } from "./messages.ts";
import { validateRepo } from "./run.ts";

/** REQ-CHK-011 the placeholder Purpose owns this WARNING. REQ-CHK-012 owns the length WARNING of an ADDED or MODIFIED block. */
function ownedElsewhere(i: Issue): boolean {
  if (i.level !== "WARNING") return false;
  if (i.message === M.PURPOSE_IS_PLACEHOLDER) return true;
  return /^(ADDED|MODIFIED) "/.test(i.message) && i.message.endsWith(M.REQUIREMENT_TOO_LONG);
}

/** The file that a finding of an item points at. A change issue names its path under `specs/`, or the change folder. */
function fileOf(type: "spec" | "change", id: string, path: string): string {
  if (type === "spec") return `openspec/specs/${id}/spec.md`;
  const base = `openspec/changes/${id}`;
  if (path === "tasks.md" || path === ".openspec.yaml") return `${base}/${path}`;
  if (path === "file") return `${base}/.openspec.yaml`;
  return `${base}/specs/${path}`;
}

/** REQ-CHK-018 one `invalid-spec` finding for each ERROR or WARNING of the validator that no other rule owns. */
export function invalidSpecFindings(root: string): Finding[] {
  const out: Finding[] = [];
  for (const item of validateRepo(root, true)) {
    for (const i of item.issues) {
      if (i.level === "INFO" || ownedElsewhere(i)) continue;
      out.push({ file: fileOf(item.type, item.id, i.path), line: i.line ?? 1, rule: "invalid-spec", id: `${item.type}/${item.id}`, detail: i.message.split("\n")[0]!.trim() });
    }
  }
  return out;
}

/** REQ-CHK-011 in strict mode a placeholder Purpose is a hard finding, as it was for `openspec validate --strict`. */
export function placeholderFindings(root: string): Finding[] {
  return placeholderPurposeWarnings(root).map((w) => {
    const [, cap, at] = w.split(" ");
    const m = /^(.*):(\d+)$/.exec(at!)!;
    return { file: m[1]!, line: Number(m[2]), rule: "placeholder-purpose", id: cap! };
  });
}

export const validateFindings = (root: string): Finding[] => [...invalidSpecFindings(root), ...placeholderFindings(root)];
