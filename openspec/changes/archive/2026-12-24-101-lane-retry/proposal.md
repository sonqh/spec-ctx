## Why

The test `SCN-LOOP-037-6` failed once in the `rerun` job of pull request #84. Change 100 makes the next red run show its error. The owner asked for a repair of the retry in the test before the merge.

- Three workers start at the same moment. Two of them can write the same lane, see each other, and both step back. ADR-016 accepts this.
- Both workers then try again after the same time, so they meet again. In 8 of 44 rounds on four cores a worker lost more starts than the two that it must lose. The most was 5.
- The test gives up after 20 lost starts. That takes about 5.4 s, and the red run took 5.7 s. So this is the likely cause. Nobody saw 20 lost starts, so it is not proof.
- With a wait of a different length for each worker, no worker lost more than 2 starts in 42 rounds.

A real agent does not have this fault. It thinks for seconds between two commands, and each agent takes a different time.

## What Changes

- After a lost start, each worker of the test waits a time of its own (REQ-GOV-032).
- When a worker gives up, its error gives the reasons of its lost starts (REQ-GOV-032).

Only tests change. The limit of 20 and each assertion stay.

## Job and measure

Proof.

| Measure | Today | Target |
| --- | --- | --- |
| Rounds in which a worker loses more than 2 starts, on four cores | 8 of 44 | 0 of 40 |
| Time that the wait adds to a round | 0 | At most 0.4 s |

## Out of scope

- A change of `task start` or `next`. An order between two starts can let both pass.
- A second try of a red test.
- More text in the error when two workers hold one lane. The test fails then, as today.
