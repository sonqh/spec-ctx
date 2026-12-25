// REQ-QRY-036 the delta fallback of `bundle` (087/D2, D3). A task that cites no indexed requirement gets the main requirements of its change deltas.
// The rule copies the label walk of scripts/recall-labels.mjs. The engine does not import from scripts/, and a test compares the two.
// The labels are for archived tasks. An active change can also rename a requirement that the main spec still holds under its old name.
import { existsSync, lstatSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { capNameOf, type ChangeRules } from "../index/changepath.ts";
import { LOOSE_REQ } from "../ids/grammar.ts";
import { fold, ID_PREFIX } from "../index/names.ts";
import { readText } from "../index/scan.ts";
import type { Entry } from "../index/types.ts";
import { splitLines } from "../util/pystr.ts";
import { folderOf } from "./links.ts";

const ID_IN = new RegExp(LOOSE_REQ);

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

/** The folder of a file under `specs/`, for any file name, so a custom `[scan] specs` works too. */
const capOf = (file: string): string => capNameOf(`${dirname(file)}/spec.md`) ?? "";

interface Header {
  cap: string;
  title: string;
}

/** The delta titles of a change folder. ADDED, MODIFIED, and both names of a RENAMED entry count. REMOVED gives none. */
function deltaHeaders(root: string, folder: string): Header[] {
  const out: Header[] = [];
  for (const file of walk(join(root, folder, "specs"))) {
    const cap = capOf(relative(root, file).split("\\").join("/"));
    let section = "";
    for (const line of splitLines(readText(file))) {
      const h = /^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\b/.exec(line);
      if (h) {
        section = h[1]!;
        continue;
      }
      if (section === "ADDED" || section === "MODIFIED") {
        const t = headerTitle(line);
        if (t !== null) out.push({ cap, title: t });
      } else if (section === "RENAMED") {
        const m = /^\s*[-*+]?\s*(?:FROM|TO):\s*`?(?:###\s+Requirement:\s*)?([^`]*?)`?\s*$/.exec(line);
        if (m) out.push({ cap, title: m[1]! });
      }
    }
  }
  return out;
}

/** The main requirement IDs by capability folder and folded title. */
export type MainIndex = Map<string, Map<string, string[]>>;

export function mainIndex(root: string, entries: Entry[]): MainIndex {
  const byCap = new Map<string, Map<string, string[]>>();
  const files = new Map<string, string[]>();
  for (const e of entries) {
    if (e.kind !== "req" || e.change !== "main") continue;
    if (!files.has(e.file)) files.set(e.file, splitLines(readText(join(root, e.file))));
    const t = headerTitle(files.get(e.file)![e.line - 1] ?? "");
    if (t === null) continue;
    const cap = capOf(e.file);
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
