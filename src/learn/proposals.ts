// REQ-LEARN-010 the proposals that no change and no drop ended (ADR-017, 096/D11).
import { cloneChanges } from "../git/refs.ts";
import { localChanges } from "../planning/newchange.ts";
import { type Lesson, readLessons, type Stored, type Warn } from "./records.ts";

export type Proposal = Stored<Extract<Lesson, { kind: "propose" }>>;

/**
 * REQ-LEARN-010 the open proposals, oldest first. A proposal ends when a change folder has a name that ends with
 * `-<key>`, active or archived, here, in another worktree, or on an unmerged branch, or when a drop file exists here.
 * With no proposal left after the files of this worktree, it asks git nothing. `warn` takes one line for each damaged
 * file and for each place that git cannot read.
 */
export function openProposals(root: string, warn: Warn): Proposal[] {
  const lessons = readLessons(root, warn);
  const dropped = new Set(lessons.flatMap((l) => (l.kind === "drop" ? [l.proposal] : [])));
  const without = (list: Proposal[], names: string[]): Proposal[] => list.filter((p) => !names.some((n) => n.endsWith(`-${p.key}`)));
  const here = without(
    lessons.filter((l): l is Proposal => l.kind === "propose" && !dropped.has(l.key)),
    localChanges(root).map((c) => c.name),
  );
  return here.length ? without(here, cloneChanges(root, warn).map((c) => c.name)) : [];
}
