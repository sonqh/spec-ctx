// REQ-QRY-001 token AND over id, title, text. Score 3 for id, 2 for title, 1 for text, per term.
// With no term and a change filter, every entry of the change matches with score 0 (017/D6).
import { amendMaps } from "../index/amend.ts";
import { poolOf } from "../index/canonical.ts";
import { matchesChange } from "../index/scan.ts";
import type { Entry } from "../index/types.ts";
import { cmpTuple, pySplit } from "../util/pystr.ts";

export interface QueryOpts {
  kind?: string;
  change?: string;
  all?: boolean;
  limit?: number;
}

/** REQ-QRY-032 a hit that is not its own current entry carries the ID of the current entry. */
export type QueryHit = Entry & { current?: string };

export function query(entries: Entry[], args: string[], o: QueryOpts = {}): QueryHit[] {
  const terms = args.flatMap((a) => pySplit(a.toLowerCase()));
  // REQ-QRY-001 the index stores kinds in lower case. The user may type the kind as the ID shows it.
  const kind = o.kind?.toLowerCase();
  const hits: [number, string, string, number, Entry][] = [];
  for (const e of poolOf(entries, !!o.all)) {
    // REQ-QRY-013 change and cap entries show only for an explicit --kind
    if (!kind && (e.kind === "cap" || e.kind === "change")) continue;
    if ((kind && e.kind !== kind) || (o.change && !matchesChange(e.change, o.change))) continue;
    // REQ-IDX-005 --change takes a key or a full folder name
    const idl = e.id.toLowerCase();
    const tl = e.title.toLowerCase();
    const xl = e.text ?? "";
    if (!terms.every((t) => idl.includes(t) || tl.includes(t) || xl.includes(t))) continue;
    let score = 0;
    for (const t of terms) score += 3 * +idl.includes(t) + 2 * +tl.includes(t) + +xl.includes(t);
    hits.push([-score, e.id, e.file, e.line, e]);
  }
  hits.sort((a, b) => cmpTuple(a.slice(0, 4) as (string | number)[], b.slice(0, 4) as (string | number)[]));
  const cur = amendMaps(entries).current;
  let out: QueryHit[] = hits.map((h) => (cur.has(h[4].id) && h[4].canonical ? { ...h[4], current: cur.get(h[4].id)! } : h[4]));
  const limit = o.limit ?? 20;
  if (limit > 0) out = out.slice(0, limit);
  return out;
}

export function queryLine(e: QueryHit): string {
  return `${e.id}  ${e.kind}  ${e.status}  ${e.file}:${e.line}  ${e.title}` + (e.current ? `  current: ${e.current}` : "");
}
