## ADDED Requirements

### Requirement: REQ-LOOP-043 Files that keep lanes apart
`specctx lanes` SHALL end with a list of the paths that keep two open lanes of the changes here from running at the same time. The two have no order that still holds, and a task of each names the path. A line SHALL hold one path and these tasks. For a folder, the tasks that name it come first, then `with`, then those with a path in it. A last line names the lanes with no path. With `--change`, one of the two is in that change. `--json` has no list.

Refs: ADR-016, REQ-LOOP-030, REQ-LOOP-035

#### Scenario: SCN-LOOP-043-1 Two changes
- **WHEN** lane 1 of 001 and lane 1 of 002 are ready, and tasks 001/1.2, 001/2.1, and 002/1.1 name `src/cart.ts`
- **THEN** the first line says that 1 lane can start now, and the list has one line with `src/cart.ts` and the three tasks

#### Scenario: SCN-LOOP-043-2 A later group
- **WHEN** the shared task of 002 moves into a new group with `After: 001/2`, and the other task of 002 stays in its first group
- **THEN** 2 lanes can start now, and there is no list

#### Scenario: SCN-LOOP-043-3 A folder
- **WHEN** a task of 001 names `src/a.ts`, a task of 002 names `src/b.ts`, a task of 003 names `src/**`, and then a task of 004 names `*.md`
- **THEN** one line is `src  003/1.1 with 001/1.1, 002/1.1`, because 001 and 002 can run at the same time. The line of 004 has `the whole project`, its task, `with`, and the other tasks

#### Scenario: SCN-LOOP-043-4 No path
- **WHEN** one open lane names no path, and then a second one
- **THEN** the last line says that the lane runs alone, and then it names both lanes

#### Scenario: SCN-LOOP-043-5 No list
- **WHEN** one lane of the pair has no open task, or a third lane puts the two in order. The same holds for a change that only a branch has, and for `lanes --json`
- **THEN** there is no list

#### Scenario: SCN-LOOP-043-6 One change
- **WHEN** two lanes of 003 with `After: none` share a file, lanes of 001 and 002 share another one, and `lanes --change 003` runs
- **THEN** the list has only the file of 003. With `--change 002` it has only the other file, with the task of 001

#### Scenario: SCN-LOOP-043-7 A closed lane
- **WHEN** lane 3 waits for lane 2, and lane 2 waits for lane 1. Lane 2 has no open task, a task of lane 1 is open again, and lanes 1 and 3 share a file
- **THEN** the list has that file with the tasks of lanes 1 and 3. `check --strict` reports nothing, because the plan has its order
