// REQ-CLI-015 REQ-CLI-013 the plan of one archive. It reads files, runs every pre-check, and writes nothing.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fenceMask } from "../check/length.ts";
import { discoverSpecFiles, validateChange } from "../validate/change.ts";
import { type Issue, normalize } from "../validate/blocks.ts";
import { structureIssues, validateMainSpec } from "../validate/spec.ts";
import { validateProposal } from "../validate/proposal.ts";
import { type Counts, MergeError, mergeSpec } from "./merge.ts";
import { retiredIds } from "../check/check.ts";

/** A refusal. `detail` is the first cause, in the words of OpenSpec 2.2.0. `message` is the whole text. */
export class ArchiveRefusal extends Error {
  readonly detail: string;
  constructor(message: string, detail: string) {
    super(message);
    this.detail = detail;
  }
}

export interface PlannedSpec {
  cap: string;
  /** The absolute path of the main spec. */
  target: string;
  /** The bytes before the merge, or null for a new capability. */
  before: string | null;
  rebuilt: string;
  counts: Counts;
  /** False when the merge changes nothing. Such a spec is not written. */
  write: boolean;
}

export interface Plan {
  root: string;
  change: string;
  changeDir: string;
  archiveDir: string;
  archiveName: string;
  archivePath: string;
  specs: PlannedSpec[];
  warnings: string[];
  openTasks: number;
}

export interface PlanOpts {
  /** `-y`: an open task warns and does not refuse. */
  yes: boolean;
  /** The date of the archive folder. The default is now. */
  today?: Date;
}

const DATE_PREFIX = /^\d{4}-\d{2}-\d{2}-/;
/** The task line pattern of OpenSpec 2.2.0. A numbered item counts, and so does a checkbox inside a fence. */
const TASK_LINE = /^\s*(?:[-*+]|\d{1,9}[.)])\s*\[(?:\s*([^\]\s]?)\s*\](?![([])|\s+\])\s*(.*)/;

/** The local date as YYYY-MM-DD, as OpenSpec names the archive folder. */
export function localDate(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function activeChanges(changesDir: string): string[] {
  if (!existsSync(changesDir)) return [];
  return readdirSync(changesDir).filter((n) => n !== "archive" && !n.startsWith(".") && statSync(join(changesDir, n)).isDirectory()).sort();
}

/** The tasks that are not done. Only an `x` or `X` mark is done. Any other mark is open. */
function openTasks(changeDir: string): number {
  const file = join(changeDir, "tasks.md");
  if (!existsSync(file)) return 0;
  let open = 0;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = TASK_LINE.exec(line);
    if (m && (m[1] ?? "").toLowerCase() !== "x") open++;
  }
  return open;
}

const refuse = (head: string, issues: string[], detail?: string): ArchiveRefusal =>
  new ArchiveRefusal([head, ...issues.map((m) => `  ✗ ${m}`)].join("\n"), detail ?? issues[0] ?? head);

const errors = (issues: Issue[]): string[] => issues.filter((i) => i.level === "ERROR").map((i) => i.message);

/** REQ-CLI-015 D7 the pre-checks in order. Any refusal leaves every file as it was. */
export function planArchive(root: string, change: string, opts: PlanOpts): Plan {
  const changesDir = join(root, "openspec", "changes");
  const specsDir = join(root, "openspec", "specs");
  if (!change || change === "archive" || change.startsWith(".") || /[\\/]/.test(change) || change.includes("..")) {
    throw new ArchiveRefusal(`'${change}' is not a change name.`, "is not a change name");
  }
  const changeDir = join(changesDir, change);
  if (!existsSync(changeDir) || !statSync(changeDir).isDirectory()) {
    const names = activeChanges(changesDir);
    const msg = names.length ? `Change '${change}' not found. Available changes: ${names.join(", ")}` : `Change '${change}' not found. No active changes exist in this root.`;
    throw new ArchiveRefusal(msg, `Change '${change}' not found`);
  }
  const warnings: string[] = [];

  // the proposal rules warn and never refuse, as OpenSpec does
  const proposal = join(changeDir, "proposal.md");
  if (existsSync(proposal)) for (const i of validateProposal(readFileSync(proposal, "utf8"))) warnings.push(`proposal.md: ${i.message}`);

  // the rules of the validator for the change. The main specs stay out, so a dropped scenario reads as a merge refusal.
  const issues = validateChange(changeDir, join(root, "openspec", ".no-main-specs"));
  const errs = errors(issues);
  if (errs.length) throw refuse("Validation errors in change delta specs:", errs);
  for (const i of issues) if (i.level === "WARNING") warnings.push(`${i.path}: ${i.message}`);

  // REQ-CHK-021 the file is read once per run
  const retired = retiredIds(root);
  const archiveDir = join(changesDir, "archive");
  const archiveName = DATE_PREFIX.test(change) ? change : `${localDate(opts.today ?? new Date())}-${change}`;
  const archivePath = join(archiveDir, archiveName);

  // the checks run in the order of OpenSpec: tasks, then the folder, then the merge
  const open = openTasks(changeDir);
  if (open > 0) {
    if (!opts.yes) throw new ArchiveRefusal(`${open} incomplete task(s) found for change '${change}'. Complete the tasks or rerun with -y.`, `${open} incomplete task(s) found`);
    warnings.push(`${open} incomplete task(s) found. Continuing because of -y.`);
  }
  if (existsSync(archivePath)) throw new ArchiveRefusal(`Archive '${archiveName}' already exists.`, `Archive '${archiveName}' already exists.`);

  const specs: PlannedSpec[] = [];
  for (const { id: cap, file } of discoverSpecFiles(join(changeDir, "specs"))) {
    const target = join(specsDir, ...cap.split("/"), "spec.md");
    const before = existsSync(target) ? readFileSync(target, "utf8") : null;
    if (before !== null) {
      const lines = normalize(before).split("\n");
      const bad = structureIssues(lines, fenceMask(lines));
      if (bad.length) {
        throw new ArchiveRefusal(`${cap}: target spec is structurally invalid and cannot be updated until fixed:\n${bad.map((i) => `line ${i.line}: ${i.message}`).join("\n")}`, bad[0]!.message);
      }
    }
    let merged;
    try {
      merged = mergeSpec({ cap, changeName: change, delta: readFileSync(file, "utf8"), main: before, retired });
    } catch (e) {
      if (e instanceof MergeError) throw new ArchiveRefusal(e.message, e.message);
      throw e;
    }
    for (const w of merged.warnings) warnings.push(w);
    const bad = errors(validateMainSpec(merged.rebuilt));
    if (bad.length) throw refuse(`Validation errors in rebuilt spec for ${cap} (will not write changes):`, bad);
    const c = merged.counts;
    specs.push({ cap, target, before, rebuilt: merged.rebuilt, counts: c, write: c.added + c.modified + c.removed + c.renamed > 0 });
  }

  return { root, change, changeDir, archiveDir, archiveName, archivePath, specs, warnings, openTasks: open };
}
