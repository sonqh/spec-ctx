// REQ-QRY-005 REQ-QRY-011 REQ-QRY-015 REQ-QRY-035 turn the inputs of bundle or context into IDs, changes, and paths (047/D2).
import { canon } from "../index/canonical.ts";
import type { Entry } from "../index/types.ts";
import { runCommand } from "../runcmd.ts";
import { changeInput, resolveFileInput } from "./path.ts";

export interface Resolved {
  /** IDs, change IDs, and repository paths, in input order */
  wanted: string[];
  /** the members of `wanted` that are paths */
  paths: Set<string>;
  /** error lines for stderr. An empty list means every input resolved. */
  errors: string[];
  /** the first input that is a task ID, so the caller can find its entry */
  taskId?: string;
}

/** An ID wins over a change, and a change wins over a path (045/D1, 046/D8). */
export function resolveInputs(root: string, cwd: string, entries: Entry[], inputs: string[], shapes: readonly RegExp[] = []): Resolved {
  const ids = canon(entries);
  const wanted: string[] = [];
  const paths = new Set<string>();
  const unknown: string[] = [];
  const errors: string[] = [];
  let taskId: string | undefined;
  for (const i of inputs) {
    if (ids.has(i)) {
      wanted.push(i);
      if (taskId === undefined && ids.get(i)!.kind === "task") taskId = i;
      continue;
    }
    const ch = changeInput(entries, i);
    if (ch) {
      wanted.push(ch);
      continue;
    }
    const r = resolveFileInput(root, cwd, i, shapes);
    if ("rel" in r) {
      wanted.push(r.rel);
      paths.add(r.rel);
    } else if (r.error.startsWith("unknown id ")) unknown.push(i);
    else errors.push(r.error);
  }
  if (unknown.length) errors.unshift(`unknown id(s): ${unknown.join(", ")}`);
  return { wanted, paths, errors, taskId };
}

const SAFE_WORD = /^[A-Za-z0-9_./:=@%+,-]+$/;

/** REQ-QRY-035 a word that a shell reads as typed prints as is. Any other word prints in single quotes (087/D1). */
function shellWord(w: string): string {
  return SAFE_WORD.test(w) ? w : `'${w.replaceAll("'", "'\\''")}'`;
}

/**
 * REQ-QRY-035 the line that points a free text input to `query`, or null when the input has no word.
 * The input splits on white space into words, and each word is shell-quoted.
 */
export function queryPointer(run: string, inputs: string[]): string | null {
  const words = inputs.flatMap((i) => i.split(/\s+/).filter(Boolean));
  return words.length ? `to search by words, run: ${runCommand(run, `query ${words.map(shellWord).join(" ")}`)}` : null;
}

/** REQ-QRY-035 true for an input that holds a space, or has neither a slash nor a dot. */
export const looksLikeWords = (input: string): boolean => /\s/.test(input) || (!input.includes("/") && !input.includes("."));
