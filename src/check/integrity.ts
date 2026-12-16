// REQ-CHK-026 the two integrity rules of evidence: evidence-invalid and verify-drift (089/D3).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Entry } from "../index/types.ts";
import { sha256 } from "../util/hash.ts";
import { compare } from "../gate/rerun.ts";
import { parseVerify } from "../verify/parse.ts";

const SHA = /^[0-9a-f]{64}$/;
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** REQ-CHK-026 the parsed evidence of a task, or null when the file is not JSON. */
export function readEvidenceJson(root: string, rel: string): unknown {
  try {
    return JSON.parse(readFileSync(join(root, rel), "utf8")) as unknown;
  } catch {
    return undefined;
  }
}

/** REQ-CHK-026 true when the evidence does not prove a pass of the task. Old evidence of 0.7.3 stays valid. */
export function evidenceInvalid(ev: unknown, task: string): boolean {
  if (!isObj(ev) || ev.task !== task) return true;
  if (ev.kind !== "command" && ev.kind !== "manual") return true;
  if (!isObj(ev.files)) return true;
  for (const v of Object.values(ev.files)) if (v !== null && !(typeof v === "string" && SHA.test(v))) return true;
  if (ev.kind === "manual") return false;
  const v = ev.verify;
  if (!isObj(v) || typeof v.command !== "string" || v.command.trim() === "" || v.exit !== 0) return true;
  if (typeof ev.at !== "string" || !ISO.test(ev.at)) return true;
  if (ev.verified_at !== undefined && (typeof ev.verified_at !== "string" || !ISO.test(ev.verified_at))) return true;
  return false;
}

/** The Verify clause of the task line of an entry, as tasks.md has it now. */
export function lineVerify(root: string, e: Pick<Entry, "file" | "line">): { command: string | null; cwd?: string } {
  let tl = "";
  try {
    tl = readFileSync(join(root, e.file), "utf8").split(/\r?\n/)[e.line - 1] ?? "";
  } catch {
    // a missing tasks.md gives no Verify
  }
  const s = parseVerify(tl);
  return { command: s.command, ...(s.cwd !== undefined ? { cwd: s.cwd } : {}) };
}

/**
 * REQ-CHK-026 the drift detail, or null. A `command` record reads drift as REQ-VER-006 does. A `manual` record
 * drifts when the task line has a Verify command, so a manual close never hides a command from reverify.
 */
export function verifyDrift(line: { command: string | null; cwd?: string }, ev: Record<string, unknown>): string | null {
  const v = isObj(ev.verify) ? ev.verify : {};
  const command = typeof v.command === "string" ? v.command : null;
  if (ev.kind === "manual") return line.command === null ? null : `tasks.md has ${line.command}${line.cwd ? ` (cwd ${line.cwd})` : ""}, evidence is manual`;
  const cwd = typeof ev.cwd === "string" ? ev.cwd : undefined;
  const r = compare(line, { kind: "command", command, exit: 0, ...(cwd !== undefined ? { cwd } : {}) }, false, () => false);
  return r.act === "fail" && r.kind === "verify-drift" ? (r.detail ?? "") : null;
}

export interface Integrity {
  rule: "evidence-invalid" | "verify-drift";
  detail: string;
  drift_key?: string;
}

/** REQ-CHK-026 the integrity finding of one done task with an evidence file, or null. */
export function integrityOf(root: string, e: Pick<Entry, "id" | "file" | "line">, rel: string): Integrity | null {
  const ev = readEvidenceJson(root, rel);
  if (evidenceInvalid(ev, e.id)) return { rule: "evidence-invalid", detail: e.id };
  const line = lineVerify(root, e);
  const record = ev as Record<string, unknown>;
  const d = verifyDrift(line, record);
  if (d === null) return null;
  // REQ-LOOP-028 bind the verdict to both sides of the reviewed command and cwd change.
  const old = record.verify as { command?: string } | undefined;
  const drift_key = sha256(JSON.stringify([record.kind, old?.command, record.cwd ?? ".", line.command, line.cwd ?? "."]));
  return { rule: "verify-drift", detail: `${e.id} ${d}`, drift_key };
}
