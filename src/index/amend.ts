// REQ-IDX-020 the current entry of an ID, from the live `Amends:` and `Supersedes:` edges.
import type { Config } from "../config.ts";
import { cmpStr } from "../util/pystr.ts";
import type { Entry } from "./types.ts";

/** REQ-CHK-025 the kinds that an edge may name: `req` and the declared kinds. It is not `definingKinds`, which holds `scn` and `adr` too. */
export function amendTargets(cfg: Config): Set<string> {
  return new Set(["req", ...cfg.ids.kinds.map((k) => k.name)]);
}

/** REQ-IDX-020 the number is the last digit run of the ID, and the prefix is the ID without that run (079/D4). */
export function numberOf(id: string): number {
  const m = /(\d+)\D*$/.exec(id);
  return m ? Number(m[1]) : -1;
}

export function prefixOf(id: string): string {
  const m = /^(.*?)(\d+)(\D*)$/.exec(id);
  return m ? (m[1] ?? "") + (m[3] ?? "") : id;
}

/** REQ-IDX-020 the one total order of rivals: the number, then the ID text. */
export function cmpOrder(a: string, b: string): number {
  return numberOf(a) - numberOf(b) || cmpStr(a, b);
}

export function latestOf(ids: readonly string[]): string {
  return [...ids].sort(cmpOrder)[ids.length - 1]!;
}

export interface EdgeMaps {
  /** target to the IDs that amend it directly */
  amenders: Map<string, string[]>;
  /** target to the IDs that supersede it directly */
  superseders: Map<string, string[]>;
}

/** REQ-IDX-020 the edges of canonical entries with status active. An archived, modified, or removed entry holds history (079/D3). */
export function liveEdges(entries: readonly Entry[]): EdgeMaps {
  const amenders = new Map<string, string[]>();
  const superseders = new Map<string, string[]>();
  const put = (m: Map<string, string[]>, t: string, id: string): void => {
    const l = m.get(t);
    if (!l) m.set(t, [id]);
    else if (!l.includes(id)) l.push(id);
  };
  for (const e of entries) {
    if (!e.canonical || e.status !== "active") continue;
    for (const t of e.amends ?? []) put(amenders, t, e.id);
    for (const t of e.supersedes ?? []) put(superseders, t, e.id);
  }
  return { amenders, superseders };
}

/** REQ-IDX-020 every entry that amends the target at any depth. A visited set ends a cycle. */
export function amendClosure(target: string, amenders: ReadonlyMap<string, string[]>): string[] {
  const seen = new Set<string>([target]);
  const out: string[] = [];
  const stack = [target];
  while (stack.length) {
    for (const a of amenders.get(stack.pop()!) ?? []) {
      if (seen.has(a)) continue;
      seen.add(a);
      out.push(a);
      stack.push(a);
    }
  }
  return out;
}

export interface AmendMaps {
  /** an ID to its current entry, only where that differs from the ID */
  current: Map<string, string>;
  /** a superseded entry or an older amendment. A walk replaces it with its current ID. */
  stale: Set<string>;
}

const NONE: AmendMaps = { current: new Map(), stale: new Set() };

/** REQ-IDX-020 the two maps. A repository with no edge gets empty maps at the cost of one pass (079/D5, 079/D7). */
export function amendMaps(entries: readonly Entry[]): AmendMaps {
  if (!entries.some((e) => e.amends || e.supersedes)) return NONE;
  const { amenders, superseders } = liveEdges(entries);
  const current = new Map<string, string>();
  const stale = new Set<string>();
  const amending = new Set<string>();
  for (const l of amenders.values()) for (const a of l) amending.add(a);
  const tipOf = (x: string): string => {
    const c = amendClosure(x, amenders);
    return c.length ? latestOf(c) : x;
  };
  // a root is a target that amends nothing. Its closure holds every older amendment.
  for (const root of [...amenders.keys()].filter((t) => !amending.has(t)).sort(cmpStr)) {
    const closure = amendClosure(root, amenders);
    const tip = latestOf(closure);
    current.set(root, tip);
    for (const a of closure) {
      if (a === tip) continue;
      current.set(a, tip);
      stale.add(a);
    }
  }
  for (const x of [...superseders.keys()].sort(cmpStr)) {
    const seen = new Set<string>([x]);
    let end = x;
    for (;;) {
      const next = (superseders.get(end) ?? []).filter((s) => !seen.has(s));
      if (!next.length) break;
      end = latestOf(next);
      seen.add(end);
    }
    if (end === x) continue;
    current.set(x, current.get(end) ?? tipOf(end));
    stale.add(x);
  }
  return { current, stale };
}
