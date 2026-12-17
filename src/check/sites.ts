// REQ-CHK-022 REQ-CHK-023 one definition site for each ID, over the built-in and the declared kinds.
import type { Config } from "../config.ts";
import { changeFolder, changeRules, type ChangeRules } from "../index/changepath.ts";
import type { Entry } from "../index/types.ts";
import type { Finding } from "./check.ts";

/**
 * REQ-CHK-022 `duplicate-id` for every later site of an ID of a defining kind. The first site by file and line stays.
 * An archived copy is history. A MODIFIED or REMOVED block of an active change is an edit, not a site.
 * REQ-CHK-023 `duplicate-task-id` is the same walk over kind `task`, outside archived changes (078/D7).
 */
export function siteFindings(entries: Entry[], defining: ReadonlySet<string>, rules: ChangeRules): Finding[] {
  const first = new Map<string, Entry>();
  const out: Finding[] = [];
  const sorted = [...entries].sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
  for (const e of sorted) {
    let rule: string;
    if (e.kind === "task") {
      if (e.change === "main" || changeFolder(e.file, rules)?.archived) continue;
      rule = "duplicate-task-id";
    } else if (defining.has(e.kind)) {
      if (e.status === "archived" || e.status === "modified" || e.status === "removed") continue;
      rule = "duplicate-id";
    } else continue;
    const key = `${rule} ${e.id}`;
    const f = first.get(key);
    if (!f) first.set(key, e);
    else out.push({ file: e.file, line: e.line, rule, id: e.id, detail: `first at ${f.file}:${f.line}` });
  }
  return out;
}

/** REQ-CHK-024 one advisory line for each declared kind with no entry. The count is over the entries in memory. */
export function kindWarnings(cfg: Config, entries: readonly Entry[]): string[] {
  const seen = new Set(entries.map((e) => e.kind));
  return cfg.ids.kinds.filter((k) => !seen.has(k.name)).map((k) => `kind-without-entry ${k.name}`);
}

export const rulesOf = (cfg: Config): ChangeRules => changeRules(cfg.scan.changes);
