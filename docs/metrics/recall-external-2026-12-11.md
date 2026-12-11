# Recall benchmark 2026-12-11

`scripts/recall.mjs` wrote this file (REQ-STAT-006). Recall counts the labels that a `context <task>` header line names, within the budget.

- Machine: linux x64, Intel(R) Xeon(R) Processor @ 2.10GHz. Node 22.23.5.
- spec-ctx commit: 925eb03abefa0964308b30191e506cd84659328b.

## fyllocode

- Root commit: 4e0c22592250888df86b5341a3592a8e1cdeba4d. Labels: `external-fyllocode.json`, sha256 1c8d2cd36ee684f1e31fff9eb84c6879500b443eed7b053b49f81e5db81f6663.
- Budget: 8000 chars. Timed runs per task: 5.

| recall | reqs | code | tests | card_only | complete tasks | labels | median chars | max chars | p95 ms | query p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1.00 (283/283) | 1.00 (259/259) | 1.00 (16/16) | 1.00 (8/8) | 173 (reqs 173, code 0, tests 0) | 20 of 20 | 283 | 7835.5 | 8156 | 227.4335 | 188.6989 |

Median labels per task: 12.5.

The sample holds archived tasks only. A low requirement recall reflects archived deltas without IDs. It does not describe active tasks.

Target 0.90. Requirements 1.00 (gap -0.10). Code without named cards 0.00 (gap 0.90, not met). Tests without named cards 0.00 (gap 0.90, not met).

Without the delta cards: recall 0.08 (24/283), reqs 0.00, code 1.00, tests 1.00. Matches that depend on a delta: 259 of 283 (share 0.92). By `delta of`: 259. By `delta in`: 0.

query_recall_at_10 0.13. query_p95_ms 188.6989.

Without the `named by` cards: recall 0.92 (259/283), code 0.00, tests 0.00. Cited requirements that lost their body: 0. body_recall n/a (0/0). Mean body_omitted IDs per run: 8.65. Mean truncated IDs per run: 0.

labelled_body_lost 173. labelled_body_lost_mean 8.65. bodies_by_reason: ref 0 printed and 0 lost, delta 86 printed and 173 lost, other 46 printed and 0 lost.

| task | matched | chars | misses |
| --- | --- | --- | --- |
| add-acp-multi-root-sessions/2.2 | 15 of 15 | 8113 | none |
| add-acp-multi-root-sessions/6.2 | 19 of 19 | 7650 | none |
| add-lineage-browser-page/2.4 | 11 of 11 | 7806 | none |
| add-multi-root-mcp-workspace/3.1 | 13 of 13 | 8110 | none |
| add-spawned-session-folder-scope/3.2 | 8 of 8 | 7427 | none |
| add-workspace-launcher-lifecycle/2.4 | 13 of 13 | 7454 | none |
| adjust-chat-sidebar-group-heights/1.1 | 2 of 2 | 2300 | none |
| cache-complete-acp-agent-capabilities/1.1 | 6 of 6 | 6869 | none |
| consolidate-config-options-menu/2.5 | 6 of 6 | 5940 | none |
| define-project-workspace-user-terminology/2.3 | 12 of 12 | 7865 | none |
| harden-fyllo-action-markdown-parsing/1.2 | 6 of 6 | 8156 | none |
| improve-chat-prompt-timeline/4.1 | 7 of 7 | 7942 | none |
| optimize-app-startup-shutdown/5.3 | 21 of 21 | 7715 | none |
| optimize-fyllo-spawn-async-control/8.2 | 7 of 7 | 7556 | none |
| optimize-fyllo-spawn-async-control/8.6 | 7 of 7 | 7566 | none |
| stabilize-fyllo-action-architecture/2.6 | 26 of 26 | 8062 | none |
| stabilize-fyllo-action-architecture/3.5 | 27 of 27 | 7894 | none |
| stabilize-fyllo-action-architecture/4.15 | 26 of 26 | 8060 | none |
| stabilize-fyllo-action-architecture/5.3 | 26 of 26 | 8085 | none |
| stabilize-fyllo-action-architecture/7.5 | 25 of 25 | 8087 | none |

## interlock

- Root commit: 970e55c484dc2bd0f0ccc30330f353c708211212. Labels: `external-interlock.json`, sha256 bd909c9b30325a3bf1b5b44ef4c112f3ed59338009e46f91a8c1535004282c24.
- Budget: 8000 chars. Timed runs per task: 5.

| recall | reqs | code | tests | card_only | complete tasks | labels | median chars | max chars | p95 ms | query p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.99 (317/320) | 1.00 (298/298) | 0.77 (10/13) | 1.00 (9/9) | 243 (reqs 243, code 0, tests 0) | 17 of 20 | 320 | 7714 | 8135 | 291.2243 | 247.0056 |

Median labels per task: 15.5.

The sample holds archived tasks only. A low requirement recall reflects archived deltas without IDs. It does not describe active tasks.

Target 0.90. Requirements 1.00 (gap -0.10). Code without named cards 0.00 (gap 0.90, not met). Tests without named cards 0.00 (gap 0.90, not met).

Without the delta cards: recall 0.06 (19/320), reqs 0.00, code 0.77, tests 1.00. Matches that depend on a delta: 298 of 317 (share 0.94). By `delta of`: 298. By `delta in`: 0.

query_recall_at_10 0.05. query_p95_ms 247.0056.

Without the `named by` cards: recall 0.93 (298/320), code 0.00, tests 0.00. Cited requirements that lost their body: 0. body_recall n/a (0/0). Mean body_omitted IDs per run: 12.15. Mean truncated IDs per run: 0.15.

labelled_body_lost 243. labelled_body_lost_mean 12.15. bodies_by_reason: ref 0 printed and 0 lost, delta 55 printed and 243 lost, other 48 printed and 0 lost.

| task | matched | chars | misses |
| --- | --- | --- | --- |
| add-checkpoint-advisor/2.1 | 9 of 9 | 7255 | none |
| add-interlock-acp-host/3.4 | 4 of 4 | 6495 | none |
| add-interlock-report/1.1 | 20 of 21 | 8045 | `lib/drift.mjs` |
| add-merge-confidence-gate/3.3 | 15 of 15 | 7996 | none |
| add-ship-outcome-evals/4.4 | 22 of 22 | 7765 | none |
| audit-wave-handoff-evidence/2.1 | 6 of 6 | 7466 | none |
| flag-the-prose-a-reviewer-left-unread/2.4 | 10 of 11 | 7896 | `lib/settle-cli.mjs` |
| harden-eval-suite-hygiene/7.2 | 20 of 20 | 7569 | none |
| harden-eval-suite-hygiene/7.3 | 20 of 20 | 8135 | none |
| harden-release-upgrade-path/2.12 | 35 of 35 | 8009 | none |
| harden-substantive-gates/1.2 | 24 of 24 | 7330 | none |
| judge-against-base-and-living-specs/3.2 | 18 of 18 | 7799 | none |
| make-the-run-surfaces-interactive/1.6 | 24 of 24 | 8054 | none |
| name-workflow-spawn-overrides-and-stops/2.1 | 14 of 14 | 7283 | none |
| remove-the-push-notification/3.2 | 5 of 5 | 7176 | none |
| route-prose-spawns-by-role/4.6 | 16 of 16 | 7663 | none |
| route-prose-spawns-by-role/5.4 | 15 of 15 | 7606 | none |
| run-without-a-user-installed-openspec/2.1 | 18 of 18 | 7857 | none |
| shape-lanes-by-parallelism/1.3 | 14 of 14 | 8109 | none |
| surface-prompt-cache-cost/1.5 | 8 of 9 | 7386 | `lib/host/claude-cli.mjs` |

## spek

- Root commit: c09d10f12b16cfdc7896d62f76fcec5637a061bb. Labels: `external-spek.json`, sha256 74db9a9ea6ff2ceefdabb4b4c1662c89b7eb340692c44dd852f079e5f9aea2fc.
- Budget: 8000 chars. Timed runs per task: 5.

| recall | reqs | code | tests | card_only | complete tasks | labels | median chars | max chars | p95 ms | query p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1.00 (153/153) | 1.00 (149/149) | 1.00 (4/4) | n/a (0/0) | 85 (reqs 85, code 0, tests 0) | 20 of 20 | 153 | 7837 | 8152 | 202.87 | 168.623 |

Median labels per task: 6.

The sample holds archived tasks only. A low requirement recall reflects archived deltas without IDs. It does not describe active tasks.

Target 0.90. Requirements 1.00 (gap -0.10). Code without named cards 0.00 (gap 0.90, not met). Tests without named cards n/a (gap n/a).

Without the delta cards: recall 0.03 (4/153), reqs 0.00, code 1.00, tests n/a. Matches that depend on a delta: 149 of 153 (share 0.97). By `delta of`: 149. By `delta in`: 0.

query_recall_at_10 0.12. query_p95_ms 168.623.

Without the `named by` cards: recall 0.97 (149/153), code 0.00, tests n/a. Cited requirements that lost their body: 0. body_recall n/a (0/0). Mean body_omitted IDs per run: 4.25. Mean truncated IDs per run: 0.

labelled_body_lost 85. labelled_body_lost_mean 4.25. bodies_by_reason: ref 0 printed and 0 lost, delta 64 printed and 85 lost, other 26 printed and 0 lost.

| task | matched | chars | misses |
| --- | --- | --- | --- |
| add-artifact-sort-options/1.7 | 4 of 4 | 7862 | none |
| add-change-detail-toc/4.1 | 7 of 7 | 6702 | none |
| add-change-lifecycle-foundation-and-p0/3.4 | 6 of 6 | 8036 | none |
| add-change-lifecycle-foundation-and-p0/7.1 | 6 of 6 | 7976 | none |
| add-intellij-tree-toggle/6.2 | 6 of 6 | 6799 | none |
| add-schema-browsing/1.1 | 17 of 17 | 8022 | none |
| add-sidebar-toggle/2.1 | 6 of 6 | 6335 | none |
| add-spec-detail-toc/5.2 | 10 of 10 | 7906 | none |
| fix-cached-cli-failures/1.4 | 3 of 3 | 5676 | none |
| fix-package-module-boundaries/1.1 | 6 of 6 | 7953 | none |
| fix-package-module-boundaries/2.1 | 7 of 7 | 8078 | none |
| fix-package-module-boundaries/5.3 | 5 of 5 | 7812 | none |
| fix-theme-contrast/5.3 | 4 of 4 | 6627 | none |
| fix-ui-package-contrast/3.2 | 8 of 8 | 7347 | none |
| fix-watcher-polling-on-network-mounts/4.3 | 1 of 1 | 3149 | none |
| mermaid-diagrams/11.3 | 13 of 13 | 7419 | none |
| spec-history-git-timestamp-cache/1.3 | 5 of 5 | 5361 | none |
| support-custom-schemas/6.2 | 8 of 8 | 7995 | none |
| support-custom-schemas/7.3 | 8 of 8 | 7961 | none |
| vscode-extension/3.2 | 23 of 23 | 8152 | none |
