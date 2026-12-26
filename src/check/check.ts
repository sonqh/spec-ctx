// REQ-CHK-001 REQ-CHK-002 REQ-GOV-002 integrity rules over the index.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../config.ts";
import { canon, definingKinds } from "../index/canonical.ts";
import { ANY, REQ, REQ_CAP_PREFIX } from "../ids/grammar.ts";
import { rulesOf, siteFindings } from "./sites.ts";
import { changeKey } from "../index/scan.ts";
import type { Entry, Index, Problem } from "../index/types.ts";
import { listEvidence } from "../tasks/evidence.ts";
import { cmpTuple } from "../util/pystr.ts";
import { evidenceFindings } from "./evidence.ts";
import { deltaPurposeFindings } from "./purpose.ts";
import { specLengthFindings } from "./length.ts";
import { readRenamed } from "../validate/delta.ts";
import { validateFindings } from "../validate/findings.ts";
import { oracleFindings } from "./oracle.ts";
import { orderFindings } from "./lanes.ts";
import { isWeakVerify, parseVerify } from "../verify/parse.ts";

// the first ID of a retired row can be a scenario. Only a REQ or ADR can be reused, but the SCN still counts as the row ID.
const RETIRED_RE = new RegExp(`\\b(${ANY})\\b`, "g");
const REQ_CAP = new RegExp(`^${REQ_CAP_PREFIX}`);

export function retiredIds(root: string): Set<string> {
  const p = join(root, "decisions", "retired-ids.md");
  if (!existsSync(p)) return new Set();
  // REQ-GOV-002 the retired ID is the first ID of a line. A reason may name the replacement ID, which stays live.
  const out = new Set<string>();
  for (const line of readFileSync(p, "utf8").split("\n")) {
    const m = new RegExp(RETIRED_RE.source).exec(line);
    if (m) out.add(m[1]!);
  }
  return out;
}

/**
 * REQ-CHK-004 two change folders, active or archived, with one key are a hard finding.
 * The first folder in path order keeps the key. Every later folder gets a finding.
 */
export function duplicateChangeKeys(root: string): Problem[] {
  const base = join(root, "openspec/changes");
  const dirs = (abs: string): string[] => {
    if (!existsSync(abs)) return [];
    return readdirSync(abs).filter((n) => statSync(join(abs, n)).isDirectory()).sort();
  };
  const folders: [string, string][] = [];
  for (const n of dirs(base)) if (n !== "archive") folders.push([`openspec/changes/${n}`, n]);
  // openspec archive prefixes the folder with a date: 2026-10-23-001-foundation
  for (const n of dirs(join(base, "archive"))) folders.push([`openspec/changes/archive/${n}`, n.replace(/^\d{4}-\d{2}-\d{2}-/, "")]);
  const seen = new Set<string>();
  const out: Problem[] = [];
  for (const [rel, name] of folders.sort((a, b) => cmpTuple(a, b))) {
    const key = changeKey(name);
    if (seen.has(key)) out.push([rel, 1, "duplicate-change-key", key]);
    seen.add(key);
  }
  return out;
}

export interface Finding {
  file: string;
  line: number;
  rule: string;
  id: string;
  /** REQ-CHK-001 trailing text of the line, such as the old and new title of a retitle (021/D2). */
  detail?: string;
  /** REQ-CHK-006 a hint for this finding alone. Absent, the summary prints the hint of the rule table (031/D6). */
  hint?: string;
}

// REQ-ADOPT-010 the ID of a TO header is bare or in square brackets (027/D4)
const TO_HEADER = new RegExp(`^(?:(${REQ})|\\[(${REQ})\\](?=\\s|$))?\\s*(.*)$`);

/** The headers that the TO lines of the RENAMED blocks of one delta file name: [id or null, title]. REQ-CHK-016 the pair reader is the one of the validator (073/D4). */
function renamedTargets(root: string, file: string): [string | null, string][] {
  return readRenamed(readFileSync(join(root, file), "utf8")).pairs.map(({ to }) => {
    const m = TO_HEADER.exec(to)!;
    return [m[1] ?? m[2] ?? null, m[3]!.trim()];
  });
}

/** REQ-CHK-006 the header line of an entry as its file writes it, without the line end. */
function headerLine(root: string, e: Entry): string {
  const line = readFileSync(join(root, e.file), "utf8").split(/\r?\n/)[e.line - 1];
  return (line ?? `### Requirement: ${e.id} ${e.title}`).trimEnd();
}

/**
 * REQ-CHK-001 retitle-needs-renamed: a MODIFIED or REMOVED header of an active change whose ID exists in main
 * with another title, and whose delta file has no RENAMED TO line with that header. Upstream OpenSpec matches
 * delta headers by text, so the archive needs the RENAMED pair (021/D1, ADR-006 item 7).
 */
export function retitleFindings(root: string, entries: Entry[]): Finding[] {
  const main = new Map<string, Entry>();
  for (const e of entries) if (e.kind === "req" && e.change === "main" && e.status === "active") main.set(e.id, e);
  const targets = new Map<string, [string | null, string][]>();
  const out: Finding[] = [];
  for (const e of entries) {
    // only an active change gives these two states, so a capability with the name `archive` counts too
    if (e.kind !== "req" || (e.status !== "modified" && e.status !== "removed")) continue;
    const m = main.get(e.id);
    if (!m || m.title === e.title) continue;
    if (!targets.has(e.file)) targets.set(e.file, renamedTargets(root, e.file));
    if (targets.get(e.file)!.some(([id, title]) => title === e.title && (id === null || id === e.id))) continue;
    // REQ-CHK-006 the hint copies both header lines as the files write them, bare or in brackets (031/D7)
    const hint = `Add to the delta before the MODIFIED block:\n## RENAMED Requirements\n- FROM: \`${headerLine(root, m)}\`\n- TO: \`${headerLine(root, e)}\``;
    out.push({ file: e.file, line: e.line, rule: "retitle-needs-renamed", id: e.id, detail: `"${m.title}" -> "${e.title}"`, hint });
  }
  return out;
}

/**
 * REQ-CHK-005 weak-verify: a task of an active change whose Verify command always exits 0 (028/D2).
 * A task with no Verify command has task-without-verify already, so it gets no second finding.
 */
export function weakVerifyFindings(entries: Entry[]): Finding[] {
  const out: Finding[] = [];
  for (const e of entries) {
    if (e.kind !== "task" || e.change === "main" || e.file.includes("/archive/")) continue;
    const v = parseVerify(e.title);
    if (v.command !== null && isWeakVerify(v.command)) out.push({ file: e.file, line: e.line, rule: "weak-verify", id: e.id });
  }
  return out;
}

/** REQ-CHK-005 the plain-mode form of weak-verify: one warning "weak-verify <task> <file>:<line>" per task (028/D3). */
export function weakVerifyWarnings(entries: Entry[]): string[] {
  return weakVerifyFindings(entries).map((f) => `weak-verify ${f.id} ${f.file}:${f.line}`);
}

/** The delta items of one change that have no test, and the task counts of the change. */
export interface DeltaGaps {
  open: number;
  all: number;
  gaps: Problem[];
}

/**
 * REQ-CHK-010 REQ-CHK-008 REQ-CHK-009 one predicate for the delta test rule and the deferred notice (052/D1).
 * A gap is a delta requirement or scenario of an active change that no test names. The rule reports the gaps of
 * a change that has a task and no open task. The notice lists the gaps that an open task or a missing task hides.
 */
export function deltaGaps(entries: Entry[], data: Index): Map<string, DeltaGaps> {
  const covered = new Set(entries.filter((e) => e.kind === "test").flatMap((e) => e.refs));
  const named = new Set(data.scn_named ?? []);
  // an ID that a REMOVED block of an active change names waits for archive, so it needs no test
  const pending = new Set<string>();
  for (const e of entries) {
    if (e.status !== "removed") continue;
    pending.add(e.id);
    for (const sc of e.scenarios ?? []) pending.add(sc);
  }
  const out = new Map<string, DeltaGaps>();
  const slot = (change: string): DeltaGaps => {
    let g = out.get(change);
    if (!g) out.set(change, (g = { open: 0, all: 0, gaps: [] }));
    return g;
  };
  for (const e of entries) {
    if (e.kind !== "task" || e.change === "main" || e.file.includes("/archive/")) continue;
    const g = slot(e.change);
    g.all++;
    if (e.status !== "done") g.open++;
  }
  const seen = new Set<string>();
  for (const e of entries) {
    if ((e.kind !== "scn" && e.kind !== "req") || e.change === "main" || (e.status !== "active" && e.status !== "modified")) continue;
    if (pending.has(e.id)) continue;
    const rule = e.kind === "req" ? (covered.has(e.id) ? null : "uncovered") : named.has(e.id) ? null : "scenario-untested";
    if (!rule) continue;
    const gap: Problem = [e.file, e.line, rule, e.id];
    const key = e.change + JSON.stringify(gap);
    if (seen.has(key)) continue;
    seen.add(key);
    slot(e.change).gaps.push(gap);
  }
  return out;
}

/** REQ-CHK-010 the changes whose tests the open tasks, or a missing task, put off: no task or an open task, and a gap. */
export interface Deferred {
  change: string;
  untested: number;
  open: number;
}

export function deferredOf(entries: Entry[], data: Index): Deferred[] {
  const out: Deferred[] = [];
  for (const [change, g] of deltaGaps(entries, data)) {
    // 052/D1 to include a change that has no task, the condition is `g.all === 0 || g.open > 0`
    if ((g.all === 0 || g.open > 0) && g.gaps.length) out.push({ change, untested: g.gaps.length, open: g.open });
  }
  return out.sort((x, y) => cmpTuple([x.change], [y.change]));
}

/** Sorted, unique findings. The scan never reads .ctx/, so evidence adds no index entry. */
export function check(root: string, cfg: Config, data: Index, strict: boolean): Finding[] {
  const entries = data.entries;
  const findings: Problem[] = data.problems.map((p) => [...p] as Problem);
  findings.push(...duplicateChangeKeys(root));
  // REQ-IDX-018 a declared kind is a link target like a REQ
  const defining = definingKinds(cfg);
  const known = new Set(entries.filter((e) => defining.has(e.kind) || e.kind === "task").map((e) => e.id));
  const ids = canon(entries);
  const retired = retiredIds(root);
  const caps = new Set(cfg.ids.caps);
  for (const e of entries) {
    if ((e.kind === "req" || e.kind === "adr") && retired.has(e.id) && e.status !== "archived") {
      findings.push([e.file, e.line, "reused-id", e.id]);
    }
    // REQ-GOV-002 a retired scenario ID in a block of an active change. The main spec and archived changes keep their copies.
    if (e.kind === "scn" && retired.has(e.id) && e.file.startsWith("openspec/changes/") && !e.file.startsWith("openspec/changes/archive/") && e.status !== "removed") {
      findings.push([e.file, e.line, "reused-id", e.id]);
    }
    for (const r of e.refs) {
      if (!known.has(r)) {
        if (e.kind === "task" && !strict) continue;
        findings.push([e.file, e.line, e.kind === "task" ? "unknown-task-req" : "dangling-ref", r]);
      } else if (e.kind === "code" && (!ids.has(r) || ids.get(r)!.status === "archived")) {
        // the tag points at a requirement that lives only in an archived change
        findings.push([e.file, e.line, "code-tag-no-canonical", r]);
      }
    }
    // an archived block is history. An archived REMOVED block has no scenario by design.
    if (e.kind === "req" && e.status !== "removed" && e.status !== "archived" && !(e.scenarios ?? []).length) {
      findings.push([e.file, e.line, "req-without-scn", e.id]);
    }
    if (caps.size && e.kind === "req" && e.status !== "archived") {
      const m = REQ_CAP.exec(e.id);
      if (m && !caps.has(m[1]!)) findings.push([e.file, e.line, "unknown-cap", e.id]);
    }
  }
  if (strict) {
    const covered = new Set(entries.filter((e) => e.kind === "test").flatMap((e) => e.refs));
    const named = new Set(data.scn_named ?? []);
    // an ID that a REMOVED block of an active change names waits for archive, so it needs no test
    const pending = new Set<string>();
    for (const e of entries) {
      if (e.status !== "removed") continue;
      pending.add(e.id);
      for (const s of e.scenarios ?? []) pending.add(s);
    }
    const scnOf = new Map(entries.filter((e) => e.kind === "req").flatMap((e) => (e.scenarios ?? []).map((s) => [s, e.id] as const)));
    for (const e of entries) {
      if (e.change !== "main" || e.status !== "active") continue;
      if (pending.has(e.id) || (e.kind === "scn" && pending.has(scnOf.get(e.id) ?? ""))) continue;
      if (e.kind === "req" && !covered.has(e.id)) findings.push([e.file, e.line, "uncovered", e.id]);
      if (e.kind === "scn" && !named.has(e.id)) findings.push([e.file, e.line, "scenario-untested", e.id]);
    }
    // REQ-CHK-008 REQ-CHK-009 a delta item needs a test once its change has a task and no open task (038/D1, 038/D2, 039/D2)
    for (const g of deltaGaps(entries, data).values()) if (g.open === 0 && g.all > 0) findings.push(...g.gaps);
    findings.push(...evidenceFindings(root, entries, listEvidence(root)));
  }
  const uniq = new Map<string, Problem>();
  for (const f of findings) uniq.set(JSON.stringify(f), f);
  const plain: Finding[] = [...uniq.values()].map(([file, line, rule, id]) => ({ file, line, rule, id }));
  // REQ-CHK-005 weak-verify is hard only in strict mode. Plain mode prints it as a warning (028/D3).
  // REQ-CHK-011 a new capability delta needs a Purpose before archive. Strict mode only (067/D2).
  // REQ-CHK-013 verify-misses-req is hard only in strict mode, like weak-verify (072/D3).
  // REQ-CHK-012 a requirement over 500 characters fails strict validate after archive. Strict mode only (069/D6).
  // REQ-CHK-018 the native validator and the hard placeholder Purpose. Strict mode only (073/D5, D6).
  // REQ-CHK-027 bad-after is hard in both modes
  const all = [...plain, ...orderFindings(root, cfg), ...siteFindings(entries, defining, rulesOf(cfg)), ...retitleFindings(root, entries), ...(strict ? [...weakVerifyFindings(entries), ...oracleFindings(entries), ...deltaPurposeFindings(root), ...specLengthFindings(root), ...validateFindings(root)] : [])];
  return all.sort((a, b) => cmpTuple([a.file, a.line, a.rule, a.id], [b.file, b.line, b.rule, b.id]));
}
