// REQ-CHK-025 the rules of the `Amends:` and `Supersedes:` edges. They are link integrity (079/D8).
import type { Config } from "../config.ts";
import { amendClosure, amendTargets, cmpOrder, liveEdges, numberOf, prefixOf } from "../index/amend.ts";
import { canon } from "../index/canonical.ts";
import type { Entry } from "../index/types.ts";
import { cmpStr } from "../util/pystr.ts";
import type { Finding } from "./check.ts";

/** REQ-CHK-025 the IDs on a cycle of one edge kind, found by a walk from each ID with a path set. */
function onCycle(edges: ReadonlyMap<string, string[]>): Set<string> {
  const out = new Set<string>();
  for (const start of [...edges.keys()].sort(cmpStr)) {
    // the first return to the start is a cycle through it
    const seen = new Set<string>();
    const stack = [...(edges.get(start) ?? [])];
    while (stack.length) {
      const x = stack.pop()!;
      if (x === start) {
        out.add(start);
        break;
      }
      if (seen.has(x)) continue;
      seen.add(x);
      stack.push(...(edges.get(x) ?? []));
    }
  }
  return out;
}

export function amendFindings(entries: readonly Entry[], cfg: Config): Finding[] {
  if (!entries.some((e) => e.amends || e.supersedes)) return [];
  const out: Finding[] = [];
  const ids = canon(entries as Entry[]);
  const { amenders, superseders } = liveEdges(entries);
  const at = (id: string): { file: string; line: number } => {
    const e = ids.get(id);
    return { file: e?.file ?? "", line: e?.line ?? 0 };
  };
  // source to targets, for the cycle walk
  const fwd = (m: ReadonlyMap<string, string[]>): Map<string, string[]> => {
    const r = new Map<string, string[]>();
    for (const [t, l] of m) for (const s of l) (r.get(s) ?? r.set(s, []).get(s)!).push(t);
    return r;
  };
  for (const [name, m] of [["Amends", amenders], ["Supersedes", superseders]] as const) {
    for (const id of onCycle(fwd(m))) out.push({ ...at(id), rule: "amend-cycle", id, detail: `${name} cycle` });
  }
  // the rivals of a root are all its amenders at any depth. A target of Supersedes has its direct superseders.
  const amending = new Set([...amenders.values()].flat());
  const rivalsOf = (t: string, rivals: string[]): void => {
    const prefixes = new Set(rivals.map(prefixOf));
    const numbers = rivals.map(numberOf);
    if (prefixes.size > 1 || new Set(numbers).size < numbers.length) {
      out.push({ ...at(t), rule: "amend-order", id: t, detail: `rivals ${[...rivals].sort(cmpOrder).join(", ")}` });
    }
  };
  for (const t of [...amenders.keys()].filter((k) => !amending.has(k))) rivalsOf(t, amendClosure(t, amenders));
  for (const [t, l] of superseders) rivalsOf(t, l);
  for (const t of amenders.keys()) {
    if (superseders.has(t)) out.push({ ...at(t), rule: "amend-superseded", id: t, detail: "amended and superseded" });
  }
  // a target must be a req or a declared kind. A missing target is a dangling-ref already.
  const ok = amendTargets(cfg);
  for (const e of entries) {
    if (!e.canonical || e.status !== "active") continue;
    for (const t of [...(e.amends ?? []), ...(e.supersedes ?? [])]) {
      const te = ids.get(t);
      if (te && !ok.has(te.kind)) out.push({ file: e.file, line: e.line, rule: "amend-target", id: t, detail: `${te.kind} is no target` });
    }
  }
  return out;
}
