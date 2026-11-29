// REQ-CLI-005 REQ-CHK-012 the length of a requirement as OpenSpec counts it, for gate step 5 and the spec-length rule of check --strict.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { markdownFiles } from "../util/markdown.ts";
import { cmpStr } from "../util/pystr.ts";
import type { Finding } from "./check.ts";

// REQ-CLI-005 the limit strict validate applies to a requirement after archive
export const MAX_REQUIREMENT_CHARS = 500;

/** REQ-CHK-015 lines inside a fenced code block, fence lines included. The rule of OpenSpec 2.2.0, and the one fence reader of the validator and the length check. */
export function fenceMask(lines: string[]): boolean[] {
  const mask = new Array<boolean>(lines.length).fill(false);
  let open: { ch: string; len: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!open) {
      const m = /^\s*(`{3,}|~{3,})(.*)/.exec(line);
      // a backtick fence whose info string holds a backtick is inline code, not a fence
      if (m && !(m[1]![0] === "`" && m[2]!.includes("`"))) {
        open = { ch: m[1]![0]!, len: m[1]!.length };
        mask[i] = true;
      }
      continue;
    }
    mask[i] = true;
    const c = /^\s*(`{3,}|~{3,})\s*$/.exec(line);
    if (c && c[1]![0] === open.ch && c[1]!.length >= open.len) open = null;
  }
  return mask;
}

/**
 * The requirement text as OpenSpec counts it: the trimmed, non-blank lines after the header,
 * up to the first header line, joined with a newline. Metadata lines count only when nothing else is there.
 */
export function requirementText(body: string[]): string {
  const mask = fenceMask(body);
  const text: string[] = [];
  const meta: string[] = [];
  for (let i = 0; i < body.length; i++) {
    if (mask[i]) continue;
    if (/^#{1,6}\s/.test(body[i]!)) break;
    const t = body[i]!.trim();
    if (!t) continue;
    if (/^\*\*[^*]+\*\*:/.test(t)) meta.push(t);
    else text.push(t);
  }
  return (text.length ? text : meta).join("\n");
}

/** Every requirement over the limit in openspec/changes/<active>/specs/** /spec.md. */
export function longRequirements(root: string): { id: string; chars: number; file: string; line: number }[] {
  const out: { id: string; chars: number; file: string; line: number }[] = [];
  const changes = join(root, "openspec", "changes");
  if (!existsSync(changes)) return out;
  for (const c of readdirSync(changes).sort(cmpStr)) {
    if (c === "archive" || !statSync(join(changes, c)).isDirectory()) continue;
    for (const rel of markdownFiles(join(changes, c), "specs/**/spec.md")) {
      const lines = readFileSync(join(changes, c, rel), "utf8").split(/\r?\n/);
      const mask = fenceMask(lines);
      for (let i = 0; i < lines.length; i++) {
        const h = mask[i] ? null : /^###\s+Requirement:\s*(.*)$/.exec(lines[i]!);
        if (!h) continue;
        let end = i + 1;
        while (end < lines.length && (mask[end] || !/^#{1,3}\s/.test(lines[end]!))) end++;
        const chars = requirementText(lines.slice(i + 1, end)).length; // UTF-16 units, as OpenSpec counts
        if (chars > MAX_REQUIREMENT_CHARS) out.push({ id: h[1]!.trim().split(/\s+/)[0]!, chars, file: `openspec/changes/${c}/${rel}`, line: i + 1 });
      }
    }
  }
  return out;
}

/** REQ-CHK-012 one spec-length finding per long requirement of an active delta, at the line of its header (069/D6). */
export function specLengthFindings(root: string): Finding[] {
  return longRequirements(root).map((l) => ({ file: l.file, line: l.line, rule: "spec-length", id: l.id, detail: `${l.chars} chars (limit ${MAX_REQUIREMENT_CHARS})` }));
}
