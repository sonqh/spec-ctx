// REQ-IDX-003 REQ-QRY-044 one canonical entry per REQ, SCN, and ADR ID.
import { cmpTuple } from "../util/pystr.ts";
import type { Config } from "../config.ts";
import { changeFolder, type ChangeRules } from "./changepath.ts";
import type { Entry } from "./types.ts";

export const SPEC_KINDS = new Set(["req", "scn", "adr"]);

/** REQ-IDX-017 the kinds with one canonical entry for each ID: the built-in spec kinds and the declared kinds. */
export function definingKinds(cfg: Config): Set<string> {
  return new Set([...SPEC_KINDS, ...cfg.ids.kinds.map((k) => k.name)]);
}

/** Canonical order: active change, then openspec/specs, then archive. A removed entry is never canonical. */
export function tier(e: Entry): number | null {
  const st = e.status;
  if (st === "removed") return null;
  if (st === "modified" || (st === "active" && e.change !== "main")) return 0;
  if (st === "active") return 1;
  return 2;
}

export function markCanonical(entries: Entry[], defining: ReadonlySet<string> = SPEC_KINDS): void {
  const best = new Map<string, [[number, string, number], Entry]>();
  for (const e of entries) {
    if (!defining.has(e.kind)) {
      e.canonical = true;
      continue;
    }
    e.canonical = false;
    const t = tier(e);
    if (t === null) continue;
    const key: [number, string, number] = [t, e.file, e.line];
    const cur = best.get(e.id);
    if (!cur || cmpTuple(key, cur[0]) < 0) best.set(e.id, [key, e]);
  }
  for (const [, e] of best.values()) e.canonical = true;
}

/** Canonical entries by ID. A later entry with the same ID wins, as in the Python oracle. */
export function canon(entries: Entry[]): Map<string, Entry> {
  const m = new Map<string, Entry>();
  for (const e of entries) if (e.canonical) m.set(e.id, e);
  return m;
}

export function poolOf(entries: Entry[], all: boolean): Entry[] {
  return all ? entries : entries.filter((e) => e.canonical);
}

/** REQ-QRY-044 the kinds of a requested entry that belongs to one change. */
const OF_CHANGE = new Set(["task", "decision", "change"]);

/**
 * REQ-QRY-044 the entries as the active changes of the requested IDs see them. A requirement or scenario that such a
 * change holds loses the versions of the other active changes, so its own version is canonical. The change of the first
 * requested ID wins. The result is `entries` itself when no other change holds one of them (109/D5).
 */
export function ownChangeFirst(entries: Entry[], wanted: string[], rules?: ChangeRules): Entry[] {
  const ids = canon(entries);
  // the change folder that decides, for each ID that one of the changes holds
  const holder = new Map<string, string>();
  for (const w of wanted) {
    const start = ids.get(w);
    const change = start && OF_CHANGE.has(start.kind) ? changeFolder(start.file, rules) : undefined;
    if (!change || change.archived) continue;
    for (const e of entries) {
      if ((e.kind === "req" || e.kind === "scn") && !holder.has(e.id) && e.file.startsWith(`${change.dir}/`)) holder.set(e.id, `${change.dir}/`);
    }
  }
  const foreign = (e: Entry): boolean => holder.has(e.id) && tier(e) === 0 && !e.file.startsWith(holder.get(e.id)!);
  if (!entries.some(foreign)) return entries;
  const view = entries.map((e) => (holder.has(e.id) ? { ...e, canonical: false } : e));
  markCanonical(view.filter((e) => holder.has(e.id) && !foreign(e)));
  return view;
}
