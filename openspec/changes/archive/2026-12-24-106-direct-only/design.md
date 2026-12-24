# Design

## Context

`bundle()` in `src/graph/bundle.ts` selects the blocks and fills the budget for `bundle`, `context`, and `task start`. The flag changes the selection only. ADR-008 item 5 binds the output.

## Decisions

- D1 `bundle()` takes the option `directOnly`. It makes the block list from the task line and skips the walk. The budget fill, the markers, and the JSON fields stay one code path. It creates no ADR. ADR-003 holds.
- D2 A cited requirement is an ID of kind `req` on the task line that the index holds. A scenario ID or a decision ID is no requirement. A cited `REQ-` ID that the index lacks gives no block, and the note of D4 names it. ADR-002 names the kinds.
- D3 One version prints. The change of an active task wins when it holds the requirement. Else the main spec wins, so an archived task reads the current text. Else the canonical copy prints. The folder of the task file names the change, so two changes with the same number stay apart. It follows ADR-008 item 5.
- D4 With the flag the note says what the output holds. It names the cited IDs that the index lacks. With none, it says that only the task prints. With no flag the text of REQ-QRY-022 stays byte for byte. It follows ADR-008 item 5.

## Lanes

- First: group 1. It holds the code and its tests.
- Independent: none.
- Shared files: none. Group 2 holds the docs and the full CI run.
- One group is not enough, because the docs and the full run wait for the code.

## Risks / Trade-offs

- `complete` covers the selected blocks, so it stays true with a missing ID. The note names the ID. `check --strict` reports it, and plain `check` does not.
