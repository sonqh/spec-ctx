// REQ-DIST-022 REQ-DIST-023 REQ-DIST-024 the opt in upstream validate of gate. This is the only file of src/ that names the variable and starts the command.
import { spawnSync } from "node:child_process";
import { validateRepo, type Item } from "../validate/run.ts";
import { childEnv } from "../util/env.ts";

/** REQ-DIST-024 the variable of the shell. It wins over the key. A set but empty value is off. */
const VAR = "SPECCTX_OPENSPEC";
const KEY = "[gate] openspec";

/** REQ-DIST-024 a timeout of 300 seconds, as 0.6.0 had none and npx may hang offline (082/D1). */
export const UPSTREAM_TIMEOUT_MS = 300_000;
/** The report of a big repo is large. A small buffer would kill the child. */
const MAX_BUFFER = 256 * 1024 * 1024;

/** REQ-DIST-023 the bug link. It names this repository. */
export const BUG_LINK = "https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#report-a-bug";

export interface Upstream {
  command: string;
  /** The name to print in a start failure: the key, or the variable when the shell sets it. */
  source: string;
}

/** REQ-DIST-022 REQ-DIST-024 the command to run, or null when the step is off. The variable wins over the key. */
export function resolveUpstream(key: string, env: NodeJS.ProcessEnv = process.env): Upstream | null {
  const v = env[VAR];
  if (v !== undefined) return v.trim() ? { command: v.trim(), source: VAR } : null;
  return key.trim() ? { command: key.trim(), source: KEY } : null;
}

export interface ReportIssue {
  level: string;
  path: string;
  message: string;
}
export interface ReportItem {
  id: string;
  type: string;
  valid: boolean;
  issues: ReportIssue[];
}

export type UpstreamRun =
  | { kind: "start-failure"; message: string }
  | { kind: "report"; exit: number; items: ReportItem[] };

/** The first line of the text that is not blank. */
function firstLine(text: string): string {
  return text.split(/\r?\n/).find((l) => l.trim())?.trim() ?? "";
}

/** REQ-DIST-024 the first message of a `{"status":[{"message":...}]}` object on stdout, or "". Upstream prints it for an error. */
function statusMessage(stdout: string): string {
  const i = stdout.indexOf("{");
  if (i < 0) return "";
  try {
    const j = JSON.parse(stdout.slice(i)) as { status?: { message?: unknown }[] };
    const m = Array.isArray(j.status) ? j.status[0]?.message : undefined;
    return typeof m === "string" ? (firstLine(m)) : "";
  } catch {
    return "";
  }
}

/** REQ-DIST-024 read the JSON from the first `{`, so a banner line of npx does not hide the report. Null when there is none. */
export function parseReport(stdout: string): ReportItem[] | null {
  const i = stdout.indexOf("{");
  if (i < 0) return null;
  try {
    const j = JSON.parse(stdout.slice(i)) as { items?: unknown };
    if (!Array.isArray(j.items)) return null;
    const items: ReportItem[] = [];
    for (const raw of j.items) {
      const r = raw as { id?: unknown; type?: unknown; valid?: unknown; issues?: unknown };
      if (typeof r?.id !== "string" || typeof r.type !== "string") return null;
      const issues = Array.isArray(r.issues)
        ? r.issues.map((x: { level?: unknown; path?: unknown; message?: unknown }) => ({ level: String(x?.level ?? ""), path: String(x?.path ?? ""), message: String(x?.message ?? "") }))
        : [];
      items.push({ id: r.id, type: r.type, valid: r.valid === true, issues });
    }
    return items;
  } catch {
    return null;
  }
}

/** REQ-DIST-022 REQ-DIST-024 a report with items is a report. Exit 0 with no report is a start failure, so a command like `echo` cannot pass. Run `<command> validate --all --no-interactive --json` in the root, with `--strict` when asked. The timeout is a parameter. */
export function runUpstream(root: string, command: string, strict: boolean, timeoutMs: number = UPSTREAM_TIMEOUT_MS): UpstreamRun {
  const line = `${command} validate --all --no-interactive --json${strict ? " --strict" : ""}`;
  const r = spawnSync("sh", ["-c", line], { cwd: root, env: childEnv(), encoding: "utf8", maxBuffer: MAX_BUFFER, timeout: timeoutMs, stdio: ["ignore", "pipe", "pipe"] });
  const timedOut = (r.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT";
  if (timedOut) return { kind: "start-failure", message: `timed out after ${Math.round(timeoutMs / 1000)} s` };
  if (r.error) return { kind: "start-failure", message: r.error.message };
  if (r.status === null) return { kind: "start-failure", message: `stopped by signal ${r.signal ?? "unknown"}` };
  const items = parseReport(r.stdout ?? "");
  const detail = firstLine(r.stderr ?? "") || statusMessage(r.stdout ?? "") || firstLine(r.stdout ?? "");
  if (r.status === 127) return { kind: "start-failure", message: detail || "command not found" };
  if (items === null) return { kind: "start-failure", message: r.status === 0 ? "no JSON report" : detail || `exit ${r.status}` };
  return { kind: "report", exit: r.status, items };
}

const COMPARED = new Set(["change", "spec"]);

/** REQ-DIST-023 the items on which the two verdicts differ. An item that only one side lists counts. Other types are left out. */
export function compareVerdicts(native: Item[], upstream: ReportItem[]): { type: string; id: string }[] {
  const key = (type: string, id: string): string => `${type}/${id}`;
  const n = new Map(native.map((i) => [key(i.type, i.id), i.valid]));
  const u = new Map(upstream.filter((i) => COMPARED.has(i.type)).map((i) => [key(i.type, i.id), i.valid]));
  const out: { type: string; id: string }[] = [];
  for (const k of [...new Set([...n.keys(), ...u.keys()])].sort()) {
    if (n.get(k) === u.get(k)) continue;
    const [type, ...rest] = k.split("/");
    out.push({ type: type as string, id: rest.join("/") });
  }
  return out;
}

/** REQ-DIST-022 REQ-DIST-023 REQ-DIST-024 the gate step: run the command, compare, and format the lines. */
export function upstreamStep(root: string, u: Upstream, strict: boolean, timeoutMs: number = UPSTREAM_TIMEOUT_MS): { ok: boolean; text: string } {
  const run = runUpstream(root, u.command, strict, timeoutMs);
  if (run.kind === "start-failure") {
    return { ok: false, text: `upstream: fail\n${run.message}\nFix the command, or remove ${u.source} to stop this step.\n` };
  }
  const diffs = compareVerdicts(validateRepo(root, strict), run.items);
  const invalid = run.items.filter((i) => !i.valid);
  const failed = run.exit !== 0 || diffs.length > 0;
  if (!failed) return { ok: true, text: "upstream: ok\n" };
  let text = "upstream: fail\n";
  for (const i of invalid) {
    text += `${i.type}/${i.id}\n`;
    for (const s of i.issues) text += `  ${s.level} ${s.path}: ${s.message}\n`;
  }
  if (run.exit !== 0 && !invalid.length) text += `The command exited with ${run.exit}.\n`;
  for (const d of diffs) text += `upstream: differs from native on ${d.type}/${d.id}\n`;
  if (diffs.length) text += `This is a spec-ctx bug. Report it at ${BUG_LINK}\n`;
  return { ok: false, text };
}
