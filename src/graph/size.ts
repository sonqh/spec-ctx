// REQ-TASK-002 the size of all canonical req, scn, and decision text, for the footer of task start.
import type { Entry } from "../index/types.ts";
import { cpLen } from "../util/pystr.ts";

export function specCharsOf(entries: Entry[]): number {
  return entries
    .filter((e) => e.canonical && (e.kind === "req" || e.kind === "scn" || e.kind === "decision"))
    .reduce((a, e) => a + cpLen(e.text ?? ""), 0);
}
