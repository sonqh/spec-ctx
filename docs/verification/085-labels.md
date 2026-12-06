# Labels of change 085, for the lead review

This page shows the label rule and 5 sample tasks of each repo. A script wrote the labels. No person chose a task or a label. The files are `bench/recall/external-*.json`.

## The rule

- A requirement label is a requirement ID that the task text names. It is also a delta requirement of the change under ADDED, MODIFIED, or RENAMED (the new name).
- A delta requirement resolves when its folded header text equals one main requirement header in the same capability folder. The fold strips the ID prefix, applies NFC and lower case, and removes markup and extra spaces.
- REMOVED requirements and headers with no match or two matches give no label. They add to the dropped count.
- A file label is a path in backticks in the task text. The path must exist at the pin. The scan globs of one uniform table must make it code or tests.
- The rule reads no tag, no evidence, no index `paths` field, and no commit.
- The pick is `recall.mjs --sample 20 --seed 85` over done archived tasks with at least one label.

## interlock

Pin `970e55c484dc2bd0f0ccc30330f353c708211212`. License MIT. Dropped in all: 20 delta headers and 29 paths.

- `add-checkpoint-advisor/2.1`. Text: `'lib/limits.mjs': add 'maxAdvisorQuestions: 10', 'maxAdvisorBriefChars: 160_000', 'maxAdvisorNoteRows: 20', 'advisorKeepMinMatches: 3', 'adv...`
  - Labels: 8 requirements, code `lib/limits.mjs`, tests none.
- `add-interlock-acp-host/3.4`. Text: `Add a source/CLI-invocation checklist test that 'ship.js' and the ACP driver both call 'validate', 'wave-state', 'verify', and 'outcomes' (n...`
  - Labels: 4 requirements, code none, tests none.
- `add-interlock-report/1.1`. Text: `Add 'lib/report.mjs'. Export 'REPORT_SCHEMA', 'buildReport(root, opts)' and 'formatReport(report)'. It reads '.claude/learning/outcomes.json...`
  - Labels: 17 requirements, code `lib/drift.mjs`, `lib/outcomes.mjs`, `lib/report.mjs`, `lib/run-log.mjs`, tests none.
- `add-merge-confidence-gate/3.3`. Text: `Extend 'test/spine/limits.test.mjs': 'formatLimits' names each merge-band row; the cap-authority sweep's 'groups' array gains 'MERGE_BANDS' ...`
  - Labels: 14 requirements, code none, tests `test/spine/limits.test.mjs`.
- `add-ship-outcome-evals/4.4`. Text: `Test: a control-arm result names its arm and records the trajectory, receipt and tick criteria as not-applicable`
  - Labels: 22 requirements, code none, tests none.

## spek

Pin `c09d10f12b16cfdc7896d62f76fcec5637a061bb`. License MIT. Dropped in all: 4 delta headers and 6 paths.

- `add-artifact-sort-options/1.7`. Text: `'npm run test -w @spek/core', 'npm run build:core', 'npm run type-check' — all green`
  - Labels: 4 requirements, code none, tests none.
- `add-change-detail-toc/4.1`. Text: `Create 'packages/web/src/components/SpecsTabContent.tsx' that accepts 'specs: { topic: string; content: string }[]'`
  - Labels: 6 requirements, code `packages/web/src/components/SpecsTabContent.tsx`, tests none.
- `add-change-lifecycle-foundation-and-p0/3.4`. Text: `'npm run dev' 開 ChangeList 頁，確認 active / archived 兩種 row 顯示符合 spec scenarios（已用 agent-browser 截圖驗證）`
  - Labels: 6 requirements, code none, tests none.
- `add-change-lifecycle-foundation-and-p0/7.1`. Text: `'npm run build'、'npm run type-check' 全綠`
  - Labels: 6 requirements, code none, tests none.
- `add-intellij-tree-toggle/6.2`. Text: `'./gradlew buildPlugin' 通過，無 deprecated / Plugin Verifier 相關編譯警告`
  - Labels: 6 requirements, code none, tests none.

## FylloCode

Pin `4e0c22592250888df86b5341a3592a8e1cdeba4d`. License MIT. Dropped in all: 2 delta headers and 10 paths.

- `add-acp-multi-root-sessions/2.2`. Text: `在 'src/main/services/session/chat/session-workspace-service.ts' 实现 current membership/path stale 校验，复用 Folder registry 与 Workspace resolver ...`
  - Labels: 14 requirements, code `src/main/services/session/chat/session-workspace-service.ts`, tests none.
- `add-acp-multi-root-sessions/6.2`. Text: `修改 'src/main/ipc/session/chat.ts'、preload/renderer chat API、'src/renderer/src/composables/useChatAttachment.ts' 与 attachment view model，使 sa...`
  - Labels: 14 requirements, code `src/main/ipc/session/chat.ts`, `src/renderer/src/composables/useChatAttachment.ts`, tests `test/main/ipc/session/chat.spec.ts`, `test/preload/api/session/chat.spec.ts`, `test/renderer/src/components/chat-prompt-attachments.spec.ts`.
- `add-lineage-browser-page/2.4`. Text: `更新 'test/main/ipc/insight/lineage.spec.ts' 与 'test/preload/api/insight/lineage.spec.ts'，验证 channel、输入校验、project path 解析、service 调用、返回值和错误包装；...`
  - Labels: 9 requirements, code none, tests `test/main/ipc/insight/lineage.spec.ts`, `test/preload/api/insight/lineage.spec.ts`.
- `add-multi-root-mcp-workspace/3.1`. Text: `扩展 'src/main/infra/process/acp-process-pool.ts' 和 'acp-session-activation.ts'，在 process entry绑定 ACP session到 activation lease，并实现成功绑定、replac...`
  - Labels: 12 requirements, code `src/main/infra/process/acp-process-pool.ts`, tests none.
- `add-spawned-session-folder-scope/3.2`. Text: `修改'src/renderer/src/features/spawned-session-inspector/ui/SpawnedSessionDetailSlideover.vue'，在Session header中用稳定语义icon和文字展示'Workspace · <nam...`
  - Labels: 7 requirements, code `src/renderer/src/features/spawned-session-inspector/ui/SpawnedSessionDetailSlideover.vue`, tests none.
