## Context

`takeLane` in `tests/lanes/worktrees.test.ts` runs `next` and its command until a start passes, at most 20 times. Three tests run it in three workers at once. `task start` checks the other places, writes its file, and checks again. Two starts that write within a few milliseconds of each other both step back.

## Decisions

- D1 The wait of worker n is n times 100 ms after each lost start, with n from 0. A round of one worker takes about 250 ms, and two starts collide only within some milliseconds. So 100 ms ends the step. The wait uses no random number, because a red run must be repeatable. This follows ADR-016, job 3.
- D2 `takeLane` moves to `tests/lanes/worker.ts` and gets `next`, `start`, and `wait` as functions. A unit test then checks the waits and the error with no process. This follows ADR-003.
- D3 The reason of a lost start is its exit code and its stderr on one line, without the advice that starts with `Run`. A warning can stand before the refusal, so the first line is not enough. This follows ADR-008 item 5.
- D4 The engine keeps its two checks. When the later of two starts wins by a rule, the earlier one passes too when its second check is already over. This follows ADR-016.

## Lanes

One agent does the work. All tasks need the one helper.

## Risks / Trade-offs

- When the red run had another cause, the test can fail again. The new error names the cause only for a worker that gives up. The report of change 100 shows the other errors.
- The wait hides the lost starts that two workers in step cause. `tests/lanes/start.test.ts` still runs 40 rounds of two starts at one moment, and it checks that two never pass.
