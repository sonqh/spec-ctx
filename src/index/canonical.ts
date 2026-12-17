// REQ-IDX-003 one canonical entry per REQ, SCN, and ADR ID.
import { cmpTuple } from "../util/pystr.ts";
import type { Config } from "../config.ts";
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
