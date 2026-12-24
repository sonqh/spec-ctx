// REQ-QRY-036 the delta fallback of `bundle` (087/D2, D3). A task that cites no indexed requirement gets the main requirements of its change deltas.
// The rule copies the label walk of scripts/recall-labels.mjs. The engine does not import from scripts/, and a test compares the two.
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import type { ChangeRules } from "../index/changepath.ts";
import { LOOSE_REQ } from "../ids/grammar.ts";
import type { Entry } from "../index/types.ts";
import { folderOf } from "./links.ts";

// The loose form on purpose: a delta title may hold an ID that the index does not take (105/D3).
const ID_PREFIX = new RegExp(`^\\[?${LOOSE_REQ}\\]?\\s*`);
const ID_IN = new RegExp(LOOSE_REQ);

/** 085/D3 fold a requirement title: no ID prefix, NFC, lower case with no locale, no markup, one space. */
export function fold(title: string): string {
  return title.replace(ID_PREFIX, "").normalize("NFC").toLowerCase().replace(/[`*_]/g, "").replace(/\s+/g, " ").trim();
}

const headerTitle = (line: string): string | null => /^###\s+Requirement:\s*(.*)$/.exec(line)?.[1] ?? null;

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).sort()) {
    const p = join(dir, f);
    const st = lstatSync(p);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) walk(p, out);
    else if (f.endsWith(".md")) out.push(p);
  }
  return out;
}

interface Header {
  cap: string;
  title: string;
}

/** The delta titles of a change folder. ADDED, MODIFIED, and the TO name of RENAMED count. REMOVED gives none. */
function deltaHeaders(root: string, folder: string): Header[] {
  const base = join(root, folder, "specs");
  const out: Header[] = [];
  for (const file of walk(base)) {
    const cap = dirname(relative(base, file)).split("\\").join("/");
    let section = "";
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const h = /^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\b/.exec(line);
      if (h) {
        section = h[1]!;
        continue;
      }
      if (section === "ADDED" || section === "MODIFIED") {
        const t = headerTitle(line);
        if (t !== null) out.push({ cap, title: t });
      } else if (section === "RENAMED") {
        const m = /^\s*-\s*TO:\s*`?(?:###\s+Requirement:\s*)?([^`]*?)`?\s*$/.exec(line);
        if (m) out.push({ cap, title: m[1]! });
      }
    }
  }
  return out;
}

/** The main requirement IDs by capability folder and folded title. The capability is the folder under openspec/specs. */
export type MainIndex = Map<string, Map<string, string[]>>;

export function mainIndex(root: string, entries: Entry[]): MainIndex {
  const byCap = new Map<string, Map<string, string[]>>();
  const files = new Map<string, string[]>();
  for (const e of entries) {
    if (e.kind !== "req" || e.change !== "main") continue;
    if (!files.has(e.file)) files.set(e.file, readFileSync(join(root, e.file), "utf8").split("\n"));
    const t = headerTitle(files.get(e.file)![e.line - 1] ?? "");
    if (t === null) continue;
    const cap = dirname(e.file).replace(/^openspec\/specs\/?/, "");
    let m = byCap.get(cap);
    if (!m) byCap.set(cap, (m = new Map()));
    const k = fold(t);
    m.set(k, [...(m.get(k) ?? []), e.id]);
  }
  return byCap;
}

/**
 * REQ-QRY-036 the requirement IDs that the delta headers of the change of `task` give, sorted and with no repeat.
 * `main` is a lazy getter of the caller, so the main specs are read once for all tasks. A header with an ID that the index holds gives that ID. Any other header gives the one main requirement of its capability with the same folded title.
 */
export function deltaReqs(root: string, entries: Entry[], task: Entry, reqIds: Set<string>, main: () => MainIndex, rules?: ChangeRules): string[] {
  const folder = folderOf(task.file, rules);
  if (!folder) return [];
  const out = new Set<string>();
  for (const { cap, title } of deltaHeaders(root, folder)) {
    const given = ID_PREFIX.exec(title);
    if (given) {
      const id = ID_IN.exec(given[0])![0];
      if (reqIds.has(id)) {
        out.add(id);
        continue;
      }
    }
    const hit = main().get(cap)?.get(fold(title));
    if (hit && hit.length === 1) out.add(hit[0]!);
  }
  return [...out].sort();
}
