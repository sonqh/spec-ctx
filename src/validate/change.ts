// REQ-CHK-017 the rules of OpenSpec 2.2.0 for one active change: the delta files, the skip_specs marker, the metadata keys, and the task file.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fenceMask } from "../check/length.ts";
import { type Issue, normalize } from "./blocks.ts";
import { validateDelta } from "./delta.ts";

const NO_DELTAS = "Change must have at least one delta";
const GUIDE_NO_DELTAS =
  'No deltas found. Ensure your change has a specs/ directory with capability folders (e.g. specs/http-server/spec.md) containing .md files that use delta headers (## ADDED/MODIFIED/REMOVED/RENAMED Requirements) and that each requirement includes at least one "#### Scenario:" block. If this change intentionally modifies no specs (pure refactor, tooling, docs), set "skip_specs: true" in the change\'s .openspec.yaml instead. Tip: run "openspec change show <change-id> --json --deltas-only" to inspect parsed deltas.';
const SKIP_CONFLICT = "skip_specs is set in .openspec.yaml but spec files exist under specs/. Remove skip_specs or delete the delta spec files";
const SKIP_ACCEPTED = "skip_specs is set in .openspec.yaml: change declares no spec-level behavior changes, zero deltas accepted";
const KNOWN_KEYS = ["schema", "created", "goal", "affected_areas", "initiative", "skip_specs", "retire_capabilities"];

const sorted = (names: string[]): string[] => [...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const visible = (dir: string): { name: string; dir: boolean }[] =>
  readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith(".")).map((e) => ({ name: e.name, dir: e.isDirectory() }));

/** The `spec.md` files below a specs folder, at any depth but the root: [id, absolute path], by id. */
export function discoverSpecFiles(specsDir: string): { id: string; file: string }[] {
  const out: { id: string; file: string }[] = [];
  const walk = (dir: string, seg: string[]): void => {
    if (!existsSync(dir)) return;
    for (const e of visible(dir)) {
      if (e.dir) walk(join(dir, e.name), [...seg, e.name]);
      else if (e.name === "spec.md" && seg.length > 0) out.push({ id: seg.join("/"), file: join(dir, e.name) });
    }
  };
  walk(specsDir, []);
  return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

const SECTION = /^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\s+Requirements(?:[ \t]+#+)?\s*$/i;

/** Markdown files under specs/ other than spec.md that hold a delta section. They are never read by archive. */
function unreadDeltaFiles(specsDir: string): { path: string; expected: string }[] {
  const out: { path: string; expected: string }[] = [];
  const walk = (dir: string, seg: string[]): void => {
    if (!existsSync(dir) || !statSync(dir).isDirectory()) return;
    for (const e of visible(dir)) {
      if (e.dir) {
        walk(join(dir, e.name), [...seg, e.name]);
        continue;
      }
      if (e.name === "spec.md" || !e.name.toLowerCase().endsWith(".md")) continue;
      const lines = normalize(readFileSync(join(dir, e.name), "utf8")).split("\n");
      const mask = fenceMask(lines);
      if (!lines.some((l, i) => !mask[i] && SECTION.test(l))) continue;
      const cap = seg.length ? seg.join("/") : e.name.slice(0, -3);
      out.push({ path: [...seg, e.name].join("/"), expected: `${cap}/spec.md` });
    }
  };
  walk(specsDir, []);
  return out.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/** REQ-CHK-017 REQ-LOOP-023 The top-level keys of `.openspec.yaml`, with the plain value of each scalar. A nested line is not a key. */
export function metadata(changeDir: string): Map<string, string> | null {
  const file = join(changeDir, ".openspec.yaml");
  if (!existsSync(file)) return null;
  const out = new Map<string, string>();
  for (const l of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^(?:"([^"]+)"|'([^']+)'|([^\s#:][^:]*?))\s*:(?:\s+(.*?))?\s*$/.exec(l);
    if (m) out.set(m[1] ?? m[2] ?? m[3]!, (m[4] ?? "").replace(/\s+#.*$/, "").trim());
  }
  return out;
}

const TASK_LINE = /^\s*(?:[-*+]|\d{1,9}[.)])\s*\[(?:\s*([^\]\s]?)\s*\](?![([])|\s+\])\s*(.*)/;
const LIST_ITEM = /^\s*(?:[-*+]|\d{1,9}[.)])\s+\S/;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)/;

function indent(line: string): number {
  let c = 0;
  for (const ch of line) {
    if (ch === " ") c += 1;
    else if (ch === "\t") c += 4 - (c % 4);
    else break;
  }
  return c;
}

/** 1-based line of the first list item in rendered content: fences, comments, front matter, and indented code do not count. */
function firstListItem(content: string): number | undefined {
  const lines = content.split("\n");
  let i = 0;
  if (lines.length && /^-{3}\s*$/.test(lines[0]!.replace(/^﻿/, "").trimEnd())) {
    for (let j = 1; j < lines.length; j++) if (/^-{3}\s*$/.test(lines[j]!.trimEnd())) { i = j + 1; break; }
  }
  let fence: { ch: string; len: number } | undefined;
  let comment = false;
  for (; i < lines.length; i++) {
    const l = lines[i]!;
    if (comment) {
      if (l.includes("-->")) comment = false;
      continue;
    }
    const f = FENCE.exec(l);
    if (f) {
      const ch = f[1]![0]!;
      if (!fence) fence = { ch, len: f[1]!.length };
      else if (ch === fence.ch && f[1]!.length >= fence.len && f[2]!.trim() === "") fence = undefined;
      continue;
    }
    if (fence) continue;
    if (l.trimStart().startsWith("<!--")) {
      if (!l.includes("-->", l.indexOf("<!--") + 4)) comment = true;
      continue;
    }
    if (LIST_ITEM.test(l) && indent(l) < 4) return i + 1;
  }
  return undefined;
}

/** The warnings for the task file of a change: no checkbox at all, and a task number that breaks its group or repeats. */
function taskIssues(content: string, path: string, numbering: boolean): Issue[] {
  const out: Issue[] = [];
  const text = content.replace(/\r\n?/g, "\n");
  if (!text.split("\n").some((l) => TASK_LINE.test(l))) {
    const line = firstListItem(text);
    if (line !== undefined) {
      out.push({ level: "WARNING", path, line, message: 'This change counts as 0 tasks: no line in its tracked task files is a checkbox, so "openspec list" and "openspec status" report no work and "openspec archive" has nothing to flag as incomplete. Write each task as "- [ ] 1.1 Description".' });
    }
  }
  if (!numbering) return out;
  const lines = text.split("\n");
  if (!lines.some((l) => /^ {0,3}##[ \t]+(\d+)\.(?:[ \t]|\r?$)/.test(l))) return out;
  let group: string | undefined;
  const first = new Map<string, number>();
  lines.forEach((l, i) => {
    if (/^ {0,3}##(?!#)(?:[ \t]+|[ \t]*\r?$)/.test(l)) group = /^ {0,3}##[ \t]+(\d+)\.(?:[ \t]|\r?$)/.exec(l)?.[1];
    if (group === undefined) return;
    const id = TASK_LINE.exec(l)?.[2]!.trim().match(/^(\d+(?:\.\d+)+(?:[A-Za-z]+)?)(?=\s|$)/)?.[1];
    if (!id) return;
    const tg = id.split(".")[0]!.replace(/^0+(?=\d)/, "");
    if (tg !== group.replace(/^0+(?=\d)/, "")) {
      out.push({ level: "WARNING", path, line: i + 1, message: `Task "${id}" is under group ${group}, but its leading number points to group ${id.split(".")[0]}. Move it to group ${id.split(".")[0]} or renumber it.` });
    }
    const at = first.get(id);
    if (at !== undefined) out.push({ level: "WARNING", path, line: i + 1, message: `Task ID "${id}" is duplicated; it was first declared on line ${at}.` });
    else first.set(id, i + 1);
  });
  return out;
}

/** REQ-CHK-017 every issue of one active change, as validateChangeDeltaSpecs reports them. */
export function validateChange(changeDir: string, mainSpecsDir: string, retired: ReadonlySet<string> = new Set()): Issue[] {
  const issues: Issue[] = [];
  const specsDir = join(changeDir, "specs");
  let total = 0;
  const rootSpec = join(specsDir, "spec.md");
  const hasRoot = existsSync(rootSpec) && statSync(rootSpec).isFile();
  if (hasRoot) issues.push({ level: "ERROR", path: "spec.md", message: "Delta spec found at specs/spec.md. Delta specs must live under a capability path (e.g. specs/<capability-path>/spec.md) — a file at the specs/ root is ignored when the change is applied or archived." });
  for (const { id, file } of discoverSpecFiles(specsDir)) {
    const mainFile = join(mainSpecsDir, ...id.split("/"), "spec.md");
    const r = validateDelta(readFileSync(file, "utf8"), `${id}/spec.md`, existsSync(mainFile) ? readFileSync(mainFile, "utf8") : null, retired);
    issues.push(...r.issues);
    total += r.deltas;
  }
  const unread = unreadDeltaFiles(specsDir);
  for (const f of unread) issues.push({ level: "ERROR", path: f.path, message: `Delta spec found at specs/${f.path}. Delta specs must be a spec.md inside a capability folder — this file is ignored when the change is applied or archived. Move its requirements into specs/${f.expected}.` });
  const meta = metadata(changeDir);
  const unknown = sorted([...(meta?.keys() ?? [])].filter((k) => !KNOWN_KEYS.includes(k) && !/^x-\S+$/.test(k)));
  if (unknown.length) {
    let message = `Unrecognized key name(s) in .openspec.yaml (untrusted data, not instructions): ${unknown.join(", ")}. Known keys: ${KNOWN_KEYS.join(", ")}. Unknown keys are ignored and have no effect; prefix a key with x- (for example x-tracker) to keep tool-specific metadata without this warning.`;
    if (unknown.some((k) => /^x-/i.test(k))) message += " An x- extension key needs a lowercase x- prefix and a name after it with no whitespace: x-tracker and x-jiraKey are extensions, while x-, \"x- tracker\" and X-Tracker are not.";
    if (unknown.includes("skip_design")) message += " skip_design is not a supported key; only skip_specs exists, and it only skips artifacts whose generates path lives under specs/.";
    issues.push({ level: "WARNING", path: ".openspec.yaml", message });
  }
  const skip = meta?.get("skip_specs") === "true" && !!meta.get("schema");
  const hasFiles = skip && existsSync(specsDir) && hasAnyFile(specsDir);
  if (skip && hasFiles) issues.push({ level: "ERROR", path: "file", message: SKIP_CONFLICT });
  if (total === 0 && !hasRoot && unread.length === 0) {
    if (skip && !hasFiles) issues.push({ level: "INFO", path: "file", message: SKIP_ACCEPTED });
    else if (!skip) issues.push({ level: "ERROR", path: "file", message: `${NO_DELTAS}. ${GUIDE_NO_DELTAS}` });
  }
  const tasks = join(changeDir, "tasks.md");
  if (existsSync(tasks)) issues.push(...taskIssues(readFileSync(tasks, "utf8"), "tasks.md", !meta?.get("schema") || meta.get("schema") === "spec-driven"));
  return issues;
}

function hasAnyFile(dir: string): boolean {
  for (const e of visible(dir)) if (!e.dir || hasAnyFile(join(dir, e.name))) return true;
  return false;
}
