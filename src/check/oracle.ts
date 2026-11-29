// REQ-CHK-013 verify-misses-req: the Verify of a ticked task runs test files, and none covers a cited REQ (072/D1, 072/D2).
import { posix } from "node:path";
import type { Entry } from "../index/types.ts";
import { globRe } from "../util/glob.ts";
import { isWeakVerify, parseVerify } from "../verify/parse.ts";
import type { Finding } from "./check.ts";

/** the Covers REQs of each indexed test file */
export function coversByFile(entries: readonly Entry[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const e of entries) {
    if (e.kind !== "test") continue;
    if (!out.has(e.file)) out.set(e.file, new Set());
    for (const r of e.refs) out.get(e.file)!.add(r);
  }
  return out;
}

/**
 * 072/D1 the path tokens of a command. A quoted string stays one token. A token counts only when it holds `/` or `.`,
 * so a bare word such as `test` in `npm test` never names a folder. A `:<line>` suffix, a trailing slash, and the
 * quotes come off. The cwd joins in front, and the result is normalized.
 */
export function verifyTokens(command: string, cwd?: string): string[] {
  const out: string[] = [];
  for (const m of command.matchAll(/"([^"]*)"|'([^']*)'|[^\s;&|()<>"']+/g)) {
    let t = (m[1] ?? m[2] ?? m[0]).replace(/:\d+$/, "");
    if (!t || t.startsWith("-") || t.includes("$") || /\s/.test(t)) continue;
    if (!t.includes("/") && !t.includes(".")) continue;
    t = t.replace(/\/+$/, "") || "/";
    t = posix.normalize(cwd ? posix.join(cwd, t) : t);
    // a path above the root, or an absolute path, names no file of the index
    if (t === ".." || t.startsWith("../") || t.startsWith("/")) continue;
    out.push(t);
  }
  return out;
}

/** 072/D1 the indexed test files that the tokens name: by path, by a folder above, or by a glob. `.` names every file. */
export function namedTestFiles(tokens: readonly string[], files: Iterable<string>): string[] {
  const res = tokens.map((t) => (/[*?]/.test(t) ? globRe(t) : null));
  const out: string[] = [];
  for (const f of files) {
    if (tokens.some((t, i) => t === "." || f === t || f.startsWith(`${t}/`) || (res[i] !== null && res[i]!.test(f)))) out.push(f);
  }
  return out;
}

/** 072/D2 the finding of one task entry, or null */
export function oracleFinding(e: Entry, covers: Map<string, Set<string>>): Finding | null {
  const reqs = e.refs.filter((r) => r.startsWith("REQ-"));
  if (!reqs.length) return null;
  const v = parseVerify(e.title);
  if (v.command === null || isWeakVerify(v.command)) return null;
  const named = namedTestFiles(verifyTokens(v.command, v.cwd), covers.keys());
  if (!named.length) return null;
  if (named.some((f) => reqs.some((r) => covers.get(f)!.has(r)))) return null;
  return { file: e.file, line: e.line, rule: "verify-misses-req", id: e.id, detail: reqs.join(", ") };
}

/** REQ-CHK-013 the findings for the ticked tasks of active changes. An open task waits: its test may not exist yet (072/D4). */
export function oracleFindings(entries: readonly Entry[], folder?: string): Finding[] {
  const covers = coversByFile(entries);
  const out: Finding[] = [];
  for (const e of entries) {
    if (e.kind !== "task" || e.status !== "done" || e.change === "main" || e.file.includes("/archive/")) continue;
    if (folder && e.change !== folder) continue;
    const f = oracleFinding(e, covers);
    if (f) out.push(f);
  }
  return out;
}

/** REQ-CHK-013 the plain-mode form: "verify-misses-req <task> <file>:<line>" */
export function oracleWarnings(entries: readonly Entry[]): string[] {
  return oracleFindings(entries).map((f) => `verify-misses-req ${f.id} ${f.file}:${f.line}`);
}
