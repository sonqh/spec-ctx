// REQ-LOOP-041 the questions of all worktrees of this clone. Each command that waits for an answer reads this one list, so
// a question holds the same work from each worktree. A branch with no worktree is not in it.
import { otherTrees } from "../git/refs.ts";
import { fullName, printName, readQuestions, type StoredQuestion } from "../handoff/questions.ts";
import { cmpStr } from "../util/pystr.ts";

export interface CloneQuestion extends StoredQuestion {
  /** `worktree <path>` when the question is open only there, or when its answer is only there. Else null. */
  place: string | null;
  /** REQ-HND-005 the name that `handoff resolve` takes in the worktree of the question */
  name: string;
}

/** ` in worktree <path>` for a question of another worktree, else an empty text */
export const inPlace = (q: CloneQuestion): string => (q.place === null ? "" : ` in ${q.place}`);

/**
 * The questions of this worktree, then those that are open only in another one. An answer in one worktree ends the question
 * in each of them, so an open copy here takes the newest answer. A plan or archive question stays in its own worktree with
 * its answer. After one approval, two agents would else write the same spec or archive the same change.
 * A damaged file here exits 2 (REQ-HND-006). One in another worktree gives a line to `warn`.
 */
export function cloneQuestions(root: string, warn: (line: string) => void, trees = otherTrees(root, warn)): CloneQuestion[] {
  const here = readQuestions(root).map((q, _, all): CloneQuestion => ({ ...q, place: null, name: printName(q, all) }));
  const there = trees.flatMap(({ label, dir }) => {
    try {
      const all = readQuestions(dir);
      return all.filter((q) => q.stage !== "plan" && q.stage !== "archive").map((q): CloneQuestion => ({ ...q, place: label, name: printName(q, all) }));
    } catch (e) {
      warn(`specctx: cannot read the questions of ${label}: ${(e as Error).message}.`);
      return [];
    }
  });
  const answers = new Map(there.filter((q) => q.status === "resolved")
    .sort((a, b) => cmpStr(a.resolved_at ?? "", b.resolved_at ?? "")).map((q) => [fullName(q), q]));
  const own = here.map((q): CloneQuestion => {
    const answer = q.status === "open" ? answers.get(fullName(q)) : undefined;
    return answer ? { ...answer, file: q.file, name: q.name } : q;
  });
  // two other worktrees can both have an open copy
  const known = new Set([...here.map(fullName), ...answers.keys()]);
  return [...own, ...there.filter((q) => q.status === "open" && !known.has(fullName(q)) && known.add(fullName(q)))];
}

/** The questions that have a file here, with the answers of all worktrees. For a command that asks or answers here. */
export const questionsHere = (root: string, warn: (line: string) => void): CloneQuestion[] =>
  cloneQuestions(root, warn).filter((q) => q.place === null || q.status === "resolved");
