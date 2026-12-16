// REQ-TASK-004 sha256 hex digests.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export function sha256(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export function fileSha256(path: string): string | null {
  try {
    return sha256(readFileSync(path));
  } catch {
    return null;
  }
}

/** REQ-TASK-021 one read of a file: its digest, `missing` on ENOENT, or `unreadable` on any other error (089/D4). */
export type Observation = { state: "present"; sha: string } | { state: "missing" } | { state: "unreadable"; code: string };

export function observe(path: string): Observation {
  try {
    return { state: "present", sha: sha256(readFileSync(path)) };
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code ?? "EIO";
    return code === "ENOENT" ? { state: "missing" } : { state: "unreadable", code };
  }
}

/** REQ-TASK-021 the digest that evidence records for an observation. `null` is a confirmed absence. */
export const recorded = (o: Observation): string | null => (o.state === "present" ? o.sha : null);

/** 089/D2 a read for the stale compare: an unreadable path gives a value that matches no digest and no `null`. */
export const compared = (o: Observation): string | null => (o.state === "unreadable" ? `unreadable:${o.code}` : recorded(o));
