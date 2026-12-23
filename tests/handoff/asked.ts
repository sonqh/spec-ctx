// REQ-HND-002 REQ-HND-006 test reader: every question of a test project, from both forms, sorted by n.
import { readQuestions } from "../../src/handoff/questions.ts";
import type { Project } from "../helpers.ts";

/** The questions without the fields that the engine adds on read. */
export function asked(p: Project): any[] {
  return readQuestions(p.root).map(({ key: _key, file: _file, ...q }) => q);
}
