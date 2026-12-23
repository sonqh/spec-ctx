// REQ-JRN-005 REQ-LOOP-036 what the journal of one worktree says about its agent. `next` is the only user (097/D3).
import { accessSync, closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import { join } from "node:path";
import { JOURNAL_DIR, JOURNAL_FILE } from "./journal.ts";
import type { Signal } from "./note.ts";

/** Many commands fit in this part of the file. An older line gives a missed stop, or one stop more (097/D5). */
const TAIL = 64 * 1024;

export interface LoopSeen {
  /** the time of the `next` that found no free lane, when nothing started after it. Else null. */
  waitsSince: string | null;
  /** true when `next` returned merge_first and no `task start` passed after it */
  stopped: boolean;
}

/** The end of the file, or null with no file. The first line of it can be cut. */
function tail(path: string): string | null {
  let fd: number;
  try {
    fd = openSync(path, "r");
  } catch {
    return null;
  }
  try {
    const { size } = fstatSync(fd);
    const buf = Buffer.alloc(Math.min(size, TAIL));
    return buf.toString("utf8", 0, readSync(fd, buf, 0, buf.length, size - buf.length));
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
}

/** The runs after the last `task start` that passed. It takes `cmd`, `exit`, `at`, and `signals` alone. Null with no journal. */
export function loopSeen(root: string): LoopSeen | null {
  const text = tail(join(root, JOURNAL_DIR, JOURNAL_FILE));
  if (text === null) return null;
  const seen: LoopSeen = { waitsSince: null, stopped: false };
  let last = true;
  for (const raw of text.split("\n").reverse()) {
    let v: { cmd?: unknown; exit?: unknown; at?: unknown; signals?: unknown } | null;
    try {
      v = JSON.parse(raw) as typeof v;
    } catch {
      continue;
    }
    if (v === null || typeof v !== "object" || v.exit !== 0) continue;
    if (v.cmd === "task start") break;
    if (v.cmd !== "next") continue;
    const has = (s: Signal): boolean => Array.isArray(v.signals) && v.signals.includes(s);
    if (last && has("no-free-lane") && typeof v.at === "string") seen.waitsSince = v.at;
    if (has("merge-first")) seen.stopped = true;
    last = false;
  }
  return seen;
}

/**
 * REQ-LOOP-036 true when `next` can stop here for a merge and has not done so since the last start (097/D4).
 * With no journal that this process can write, the next `next` could not see this stop, so there is none (097/D5).
 */
export function canStop(root: string): boolean {
  if (process.env.SPECCTX_JOURNAL === "0") return false;
  try {
    accessSync(join(root, JOURNAL_DIR, JOURNAL_FILE), constants.W_OK);
  } catch {
    return false;
  }
  return loopSeen(root)?.stopped === false;
}
