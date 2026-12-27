# Design

## Context

- The rule that keeps two lanes apart already covers two changes (REQ-LOOP-035). Only the view is missing.
- `lanes` counts two ready lanes with one common file as one, and it does not say which two (REQ-LOOP-032).
- `check --strict` names such a pair only inside one change (REQ-CHK-028).
- The two real plans have nine such pairs, and one pair shares nine files.

## Decisions

- D1 One line for each file, with all tasks that name it. A line for each pair of lanes repeats the files, and so does a line for each task. The real plans give 15 lines. The planner asks who owns a file that two groups need, and this line answers it (ADR-016).
- D2 The list holds only lanes with no order between them. So the planner can make it empty, and an `After:` line is the way to do it. A closed lane holds nobody back, so it gives no order here. `check --strict` reads the plan, and there the order stays (ADR-016).
- D3 The list and `check` use one graph, which has the order across changes. It reads the plans of this worktree only. A change that only another worktree has can hold a lane back while it runs there. The line of that lane then names the file, so the list leaves it out (REQ-LOOP-035, ADR-016).
- D4 A folder takes one line. A task that names a whole folder is the cause, not each file. The word `with` keeps that task apart from the tasks with a path in the folder, because two of those can run at the same time. We compared this with one line for each path, on the archived plans of this repository. For three changes at once, the longest list then has 101 lines in place of 46 (REQ-LOOP-030, ADR-016).
- D5 A closed task of an open lane counts. The rule that holds a lane back counts it too (REQ-LOOP-035, ADR-016).
- D6 `lanes --json` and `check --strict` stay as they are. The JSON has the files of each lane. Two changes may share a file, and that is no fault (ADR-016).
- D7 A path in a code span counts, also after "Do not edit". The CLI reads no sentences. The skill and the reference tell the author to write such a name without a code span (ADR-003).
- D8 Release 0.9.0 comes before the trial. A consumer project gets spec-ctx from npm, so it can use the lanes only after a release. This amends ADR-016.
- D9 REQ-SKL-010 allowed only group numbers in the skill, because most plans need no more (095). A file of another change needs the lane of that change, as in `After: 1, 005/2`. The skill names this form for that case only (ADR-016).

## Lanes

- First: nothing.
- Independent: the ADR waits for nothing. The skill and the reference need the text of the list.
- Shared files: none between two tasks.
- One group is enough, because one agent builds the change.

## Risks / Trade-offs

- Two large changes give a long list. It goes away when the plan has an order, or when one change ends.
- The paths of the tasks miss some real overlaps. An empty list does not prove that a merge has no conflict.
- The list changes the output for people only. No released version has `lanes`, so no user must act.
