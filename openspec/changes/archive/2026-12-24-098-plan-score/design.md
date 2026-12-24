# Design

## Context

`src/lanes/plan.ts` reads the lanes, their files, and their order. `check` warns about two lanes that share a file and have no order. Nothing says that an order is there with no need. The default order of a plan with no `After:` line is one lane after the other, so a planner who does nothing gets a single chain.

## Decisions

- D1 The score is one simulation with no limit of agents. A task takes one step. A lane starts when the groups that it waits for are done and no running lane shares a file with it. Lanes start in the order of the plan, as in `next`. The peak and the last step are the two numbers. They are the result of this order, not the best that is possible (ADR-016).
- D2 A task counts as one, because the engine has no true time for a task that nobody built. A merge takes no step. On change 096 the count gives 0.69. The real times give 0.73 with no time for merges, and 0.81 with one minute for each. The verification record says how far the two are apart in later builds (ADR-008).
- D3 The score reads one plan. An item of another change in an `After:` line counts as done. An item that names the change itself counts as a group of it, as in `lanes`. So the score takes the name of the change (ADR-016).
- D4 The chain ends with the lane that finishes last, the first one in the plan when two do. The lane before it is one that ended when it started and that held it back. A lane with a common file wins, then the order of the plan. For each lane of the chain, `lanes` names a common file with the lane before it. With no common file it says so. Such a wait can be right, for example for a new interface. Only the planner knows, so the engine asks and does not judge (ADR-003).
- D5 The score sits in the text of the plan question. The question is a file in git, so the record shows what the owner approved. A plan with one lane, or with no score, keeps the old text. The text has no title and no path, so the quotes of the printed command stay safe (ADR-015).
- D6 `lanes` prints the score only while the change has no closed task, here or in another place. After that the state of each lane says more, and the output stays short (ADR-016).
- D7 The four questions go into the skill and into a section `## Lanes` of the `design.md` template. There the planner writes the answers. The limit in the skill is two thirds of the tasks. It is a reason to look again, not a gate (ADR-003, ADR-016).

## Lanes

Lane 1 holds the shared function. Lanes 2 and 3 need its interface, and they share no file with each other. Lane 4 is text and needs only the words of the spec. Lane 5 has the documents and the full CI run. It waits for all, because it describes the result.

One lane is enough for this work, and it would need no merge. The split saves two of six steps and costs three merges. We take it because it gives the first real numbers for the stop of change 097 and for this score. Two agents can do it.

## Risks / Trade-offs

- A planner can shorten the chain with a missing `After:` line. Then two lanes build against an interface that is not there. The skill asks for this first, and the owner sees the split.
- A planner can name fewer files than a lane changes. In 096, 5 of 14 tasks did. The score is then too good. Step 5 adds the warning.
- The score rewards many small lanes, and each lane costs a merge. Change 097 found no gain at about two and a half minutes for each merge. So the last of the four questions asks whether one group is enough.
- An open question keeps its text when somebody edits the plan. The skill then asks for a rejection, and `next` gives a new question with the new score.
- One large task hides in a count of one. The closing lane of 096 took 12 of 35 minutes with 3 of 16 tasks.
