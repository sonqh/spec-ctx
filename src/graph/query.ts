// REQ-QRY-001 REQ-QRY-033 REQ-QRY-034 token AND over id, title, text, ranked by BM25 with an OR fallback (087/D4, D5).
// With no term and a change filter, every entry of the change matches with score 0 (017/D6).
import { poolOf } from "../index/canonical.ts";
import { matchesChange } from "../index/scan.ts";
import type { Entry } from "../index/types.ts";
import { cmpTuple, pySplit } from "../util/pystr.ts";

export interface QueryOpts {
  kind?: string;
  change?: string;
  all?: boolean;
  limit?: number;
  /** REQ-QRY-034 the old rule: the score 3, 2, 1 with a repeat counted, and no OR fallback */
  exact?: boolean;
}

export interface QueryResult {
  hits: Entry[];
  /** REQ-QRY-034 true when no entry held every term and the hits hold some of them */
  fallback: boolean;
}

const K1 = 1.2;
const B = 0.75;

/** The count of non-overlapping copies of `t` in `s`. */
function tf(s: string, t: string): number {
  let n = 0;
  for (let i = s.indexOf(t); i >= 0; i = s.indexOf(t, i + t.length)) n++;
  return n;
}

interface Cand {
  e: Entry;
  idl: string;
  tl: string;
  xl: string;
}

/** REQ-QRY-033 BM25 with the weights 3, 2, and 1 as boosts of the term count (087/D4). The length is the weighted length of id and title. */
function bm25(cands: Cand[], terms: string[]): [number, Cand][] {
  const n = cands.length;
  const lens = cands.map((c) => 3 * c.idl.length + 2 * c.tl.length);
  const sum = lens.reduce((a, x) => a + x, 0);
  const avg = n === 0 || sum === 0 ? 1 : sum / n;
  const idf = terms.map((t) => {
    const df = cands.filter((c) => c.idl.includes(t) || c.tl.includes(t) || c.xl.includes(t)).length;
    return Math.log(1 + (n - df + 0.5) / (df + 0.5));
  });
  return cands.map((c, i) => {
    let score = 0;
    terms.forEach((t, j) => {
      const w = 3 * tf(c.idl, t) + 2 * tf(c.tl, t) + tf(c.xl, t);
      if (w) score += (idf[j]! * (w * (K1 + 1))) / (w + K1 * (1 - B + (B * lens[i]!) / avg));
    });
    return [Math.round(score * 1e9) / 1e9, c];
  });
}

export function queryRanked(entries: Entry[], args: string[], o: QueryOpts = {}): QueryResult {
  const terms = args.flatMap((a) => pySplit(a.toLowerCase()));
  // REQ-QRY-001 the index stores kinds in lower case. The user may type the kind as the ID shows it.
  const kind = o.kind?.toLowerCase();
  const cands: Cand[] = [];
  for (const e of poolOf(entries, !!o.all)) {
    // REQ-QRY-013 change and cap entries show only for an explicit --kind
    if (!kind && (e.kind === "cap" || e.kind === "change")) continue;
    if ((kind && e.kind !== kind) || (o.change && !matchesChange(e.change, o.change))) continue;
    // REQ-IDX-005 --change takes a key or a full folder name
    cands.push({ e, idl: e.id.toLowerCase(), tl: e.title.toLowerCase(), xl: e.text ?? "" });
  }
  const holds = (c: Cand, t: string): boolean => c.idl.includes(t) || c.tl.includes(t) || c.xl.includes(t);
  const limit = o.limit ?? 20;
  const cut = (hits: [number, Cand][]): Entry[] => {
    hits.sort((a, b) => cmpTuple([-a[0], a[1].e.id, a[1].e.file, a[1].e.line], [-b[0], b[1].e.id, b[1].e.file, b[1].e.line]));
    const out = hits.map((h) => h[1].e);
    return limit > 0 ? out.slice(0, limit) : out;
  };
  if (o.exact) {
    const hits: [number, Cand][] = [];
    for (const c of cands) {
      if (!terms.every((t) => holds(c, t))) continue;
      let score = 0;
      for (const t of terms) score += 3 * +c.idl.includes(t) + 2 * +c.tl.includes(t) + +c.xl.includes(t);
      hits.push([score, c]);
    }
    return { hits: cut(hits), fallback: false };
  }
  // 017/D6 no term and a change filter: every entry matches with score 0
  const uniq = [...new Set(terms)];
  const ranked = bm25(cands, uniq);
  const all = ranked.filter(([, c]) => uniq.every((t) => holds(c, t)));
  if (all.length || !uniq.length) return { hits: cut(all), fallback: false };
  // REQ-QRY-034 no entry holds every term: the entries with at least one term
  const some = ranked.filter(([, c]) => uniq.some((t) => holds(c, t)));
  return { hits: cut(some), fallback: some.length > 0 };
}

export function query(entries: Entry[], args: string[], o: QueryOpts = {}): Entry[] {
  return queryRanked(entries, args, o).hits;
}

export function queryLine(e: Entry): string {
  return `${e.id}  ${e.kind}  ${e.status}  ${e.file}:${e.line}  ${e.title}`;
}
