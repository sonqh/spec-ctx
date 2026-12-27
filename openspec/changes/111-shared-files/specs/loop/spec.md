## ADDED Requirements

### Requirement: REQ-LOOP-043 Files that keep lanes apart
`specctx lanes` SHALL end with a list of the paths that keep two open lanes of the changes here from running at the same time. The two lanes have no order between them, and a task of each names the path. A line SHALL hold one path and these tasks, in plan order. A folder stands for the paths in it. A last line names the lanes with no path. With `--change`, one of the two lanes is in that change. Without such lanes, and with `--json`, there is no list.

Refs: ADR-016, REQ-LOOP-030, REQ-LOOP-035

#### Scenario: SCN-LOOP-043-1 Two changes
- **WHEN** lane 1 of 001 and lane 1 of 002 are ready, and tasks 001/1.2, 001/2.1, and 002/1.1 name `src/cart.ts`
- **THEN** the first line says that 1 lane can start now, and the list has one line with `src/cart.ts` and the three tasks

#### Scenario: SCN-LOOP-043-2 A later group
- **WHEN** the shared task of 002 moves into a new group with `After: 001/2`, and the other task of 002 stays in its first group
- **THEN** 2 lanes can start now, and there is no list

#### Scenario: SCN-LOOP-043-3 A folder
- **WHEN** a task of 001 names `src/**`, tasks of 002 name `src/a.ts` and `src/b.ts`, and a task of 003 names `*.md`
- **THEN** one line has `src` with its three tasks, and one line has `the whole project` with all four tasks

#### Scenario: SCN-LOOP-043-4 No path
- **WHEN** one open lane names no path, and then a second one
- **THEN** the last line says that the lane runs alone, and then it names both lanes

#### Scenario: SCN-LOOP-043-5 No list
- **WHEN** one lane of the pair has no open task, or a third lane puts the two in order. The same holds for a change that only a branch has, and for `lanes --json`
- **THEN** there is no list

#### Scenario: SCN-LOOP-043-6 One change
- **WHEN** two lanes of 003 with `After: none` share a file, lanes of 001 and 002 share another one, and `lanes --change 003` runs
- **THEN** the list has only the file of 003. With `--change 002` it has only the other file, with the task of 001
