// REQ-JRN-009 REQ-JRN-010 REQ-JRN-011 REQ-JRN-012 REQ-JRN-015 the query record `q` of one run (088/D2, 088/D3, 088/D4).
import { SPEC_KINDS } from "../index/canonical.ts";
import type { Entry } from "../index/types.ts";
import { note } from "./note.ts";

export const MAX_ASK = 32;
export const MAX_OMIT = 48;

/** The shape of `q`. A bundle run has `ask` and `n.ask` only. */
export interface Query {
  ask: string[];
  n: { ask: number; body?: number; omit?: number };
  omit?: string[];
  cut?: true;
}

/** REQ-JRN-011 the IDs of the kinds req, scn, and adr, once each, in order. Other kinds carry a change name or a path, and a name carries a title. */
function listable(ids: Map<string, Entry>, list: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of list) {
    if (seen.has(id)) continue;
    seen.add(id);
    const e = ids.get(id);
    if (e && SPEC_KINDS.has(e.kind) && !e.named) out.push(id);
  }
  return out;
}

/** REQ-JRN-012 the record of a bundle run: the asked IDs and their count. */
export function buildAsk(ids: Map<string, Entry>, asked: readonly string[]): Query {
  const uniq = [...new Set(asked)];
  const q: Query = { ask: listable(ids, uniq), n: { ask: uniq.filter((a) => ids.has(a)).length } };
  return limit(q);
}

/** REQ-JRN-009 the record of a context or task start run. It reads the ids map that the caller holds. */
export function buildQuery(
  ids: Map<string, Entry>,
  asked: readonly string[],
  result: { body_omitted: readonly string[]; blocks: readonly { id: string }[] },
): Query {
  const q = buildAsk(ids, asked);
  const lost = new Set(result.body_omitted);
  const printed = new Set(result.blocks.map((b) => b.id));
  q.n.body = [...printed].filter((id) => !lost.has(id)).length;
  q.n.omit = lost.size;
  q.omit = listable(ids, result.body_omitted);
  return limit(q);
}

/** REQ-JRN-010 cut each list to its limit. A cut sets `cut`. */
function limit(q: Query): Query {
  if (q.ask.length > MAX_ASK) {
    q.ask = q.ask.slice(0, MAX_ASK);
    q.cut = true;
  }
  if (q.omit && q.omit.length > MAX_OMIT) {
    q.omit = q.omit.slice(0, MAX_OMIT);
    q.cut = true;
  }
  return q;
}

/** REQ-JRN-010 drop `omit`, then `ask`, until the line fits. `fits` measures the whole line. `n` always stays. */
export function fitQuery(q: Query, fits: (q: Query) => boolean): Query {
  const out: Query = { ...q, n: { ...q.n } };
  if (fits(out)) return out;
  if (out.omit) {
    delete out.omit;
    out.cut = true;
    if (fits(out)) return out;
  }
  out.ask = [];
  out.cut = true;
  return out;
}

/** REQ-JRN-015 build and note `q` in one `try` block. A throw leaves the sink with no `q`. */
export function safeNote(io: { journal?: import("./note.ts").JournalSink }, build: () => Query): void {
  if (!io.journal) return;
  try {
    note(io, { query: build() });
  } catch {
    delete io.journal.query;
  }
}
