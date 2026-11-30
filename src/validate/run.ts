// REQ-CHK-017 the items of a repo and their verdicts: every main spec and every active change, as `validate --all` reads them.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { type Issue } from "./blocks.ts";
import { discoverSpecFiles, validateChange } from "./change.ts";
import { validateMainSpec } from "./spec.ts";
import { retiredIds } from "../check/check.ts";

export interface Item {
  id: string;
  type: "spec" | "change";
  valid: boolean;
  issues: Issue[];
}

const LEVEL = { ERROR: 0, WARNING: 1, INFO: 2 } as const;
const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** D2 the order of issues in a report and in a golden: path, then level (ERROR first), then message. */
export function sortIssues(issues: Issue[]): Issue[] {
  return [...issues].sort((a, b) => cmp(a.path, b.path) || LEVEL[a.level] - LEVEL[b.level] || cmp(a.message, b.message));
}

/** Strict mode fails on a WARNING too. INFO never fails. */
export const isValid = (issues: Issue[], strict: boolean): boolean => !issues.some((i) => i.level === "ERROR" || (strict && i.level === "WARNING"));

export function validateRepo(root: string, strict: boolean, retired: ReadonlySet<string> = retiredIds(root)): Item[] {
  const specs = join(root, "openspec", "specs");
  const changes = join(root, "openspec", "changes");
  const items: Item[] = [];
  for (const { id, file } of discoverSpecFiles(specs)) {
    const issues = sortIssues(validateMainSpec(readFileSync(file, "utf8")));
    items.push({ id, type: "spec", valid: isValid(issues, strict), issues });
  }
  if (existsSync(changes)) {
    for (const name of readdirSync(changes).sort(cmp)) {
      if (name === "archive" || name.startsWith(".") || !statSync(join(changes, name)).isDirectory()) continue;
      const issues = sortIssues(validateChange(join(changes, name), specs, retired));
      items.push({ id: name, type: "change", valid: isValid(issues, strict), issues });
    }
  }
  return items.sort((a, b) => cmp(a.id, b.id));
}
