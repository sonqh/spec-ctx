## ADDED Requirements

### Requirement: REQ-SKL-013 Lead several agents
When the user asks for two or more agents, `specctx-run` SHALL send the agent to `lead.md` in its folder. It SHALL say to open one ready worktree for each agent and to tell each to run, but not to start the last lane. It SHALL say to merge a closed lane at once, and to run stopped agents again. The lead takes only the last lane. It SHALL never push, use `--here`, or answer a question for the user. The file SHALL stay under 40 lines and pass both linters.

Refs: ADR-016, REQ-SKL-010, REQ-LOOP-036

#### Scenario: SCN-SKL-013-1 The way in
- **WHEN** the test reads `SKILL.md`
- **THEN** it names `lead.md` for two or more agents only. The `ask` bullet tells the user the words "run with 2 agents" when the plan allows two lanes at the same time. The rule about git commits names the exception. `SKILL.md` stays under 60 lines

#### Scenario: SCN-SKL-013-2 The steps
- **WHEN** the test reads `lead.md`
- **THEN** it has eight steps in this order. They are the number of agents, the worktrees, the start, the watch, the merge, the restart, the last lane, and the cleanup

#### Scenario: SCN-SKL-013-3 The number of agents
- **WHEN** the user asks for more agents than the score allows
- **THEN** the file says to take the smaller number and to tell the user. With 1, the agent follows the normal loop. With two approved changes, the limit is the sum of both

#### Scenario: SCN-SKL-013-4 A ready worktree
- **WHEN** the lead opens the worktrees
- **THEN** the file says to run `specctx commit plan <c>` first and to branch from that commit. It then installs and builds as the project needs, and checks that `specctx lanes` works there. The message to each agent is "run, but do not start lane <last>", with the last lane of each change

#### Scenario: SCN-SKL-013-5 A merge at once
- **WHEN** an agent stops, or a minute passes while an agent waits
- **THEN** the file says to run `specctx lanes` and to merge each line with the state `merge`. The lead does not run `next` before the last lane, because its worktree would look like an agent that waits

#### Scenario: SCN-SKL-013-6 The restart
- **WHEN** a merge opened a lane other than the last one
- **THEN** the file says to merge the result into the worktree of each agent that stopped, and to send the same message there. It never merges into a worktree with a running task

#### Scenario: SCN-SKL-013-7 Trouble
- **WHEN** a merge has a conflict, an agent stops with a question, an agent shows no work, or the rerun fails. Also when `[loop] commit` is `"off"`, or the tool cannot start agents
- **THEN** the file says for each case what the lead does, and when it stops for the user. After a failed rerun it reopens the task in its own worktree, fixes it, closes it, and runs the rerun again

#### Scenario: SCN-SKL-013-8 The end
- **WHEN** the last parallel lane is merged
- **THEN** the file says to run `specctx gate --rerun --base <commit of the plan>`. Then the lead takes the last lane with the normal loop. With two changes, the base is the older plan commit, and they archive one at a time. It removes only a worktree that it opened and whose branch is merged. It never uses `--force`

#### Scenario: SCN-SKL-013-9 The install
- **WHEN** `init --skills` runs in a new project
- **THEN** both skill folders hold `lead.md` with the bytes of `skills/specctx-run/lead.md`

## MODIFIED Requirements

### Requirement: REQ-SKL-010 Lanes in the loop
The `start` bullet of `specctx-run` SHALL say to run `next` again when `task start` exits 1, and that only a human uses `--here`. The `stop` bullet SHALL say that `lanes_busy` and `merge_first` are no failure, and to show the reason. It SHALL say to run `next` again only when the user or the lead says so. The `tasks.md` part SHALL show the line `After: 1` with group numbers only.

Refs: REQ-LOOP-033, REQ-LOOP-034, REQ-SKL-005

#### Scenario: SCN-SKL-010-1 The three places
- **WHEN** the test reads the skill
- **THEN** the `start` bullet names `next` and `--here`, the `stop` bullet names `lanes_busy`, and the `tasks.md` part shows `After: 1`

#### Scenario: SCN-SKL-010-2 Merge first
- **WHEN** the test reads the `stop` bullet
- **THEN** it names `merge_first`, and says that the agent never runs `next` again by itself after a stop. The user or the lead says when
