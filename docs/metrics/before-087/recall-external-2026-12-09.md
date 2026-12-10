# Recall benchmark 2026-12-09

`scripts/recall.mjs` wrote this file (REQ-STAT-006). Recall counts the labels that a `context <task>` header line names, within the budget.

- Machine: linux x64, Intel(R) Xeon(R) Processor @ 2.10GHz. Node 22.23.5.
- spec-ctx commit: 55b932de7f68297181438d9beb418210a78a0c39.

## fyllocode

- Root commit: 4e0c22592250888df86b5341a3592a8e1cdeba4d. Labels: `external-fyllocode.json`, sha256 1c8d2cd36ee684f1e31fff9eb84c6879500b443eed7b053b49f81e5db81f6663.
- Budget: 8000 chars. Timed runs per task: 5.

| recall | reqs | code | tests | card_only | complete tasks | labels | median chars | max chars | p95 ms | query p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.08 (24/283) | 0.00 (0/259) | 1.00 (16/16) | 1.00 (8/8) | 0 (reqs 0, code 0, tests 0) | 0 of 20 | 283 | 777.5 | 1449 | 205.5764 | 186.0582 |

Median labels per task: 12.5.

The sample holds archived tasks only. A low requirement recall reflects archived deltas without IDs. It does not describe active tasks.

Target 0.90. Requirements 0.00 (gap 0.90, not met). Code without named cards 0.00 (gap 0.90, not met). Tests without named cards 0.00 (gap 0.90, not met).

Without the delta cards: recall 0.08 (24/283), reqs 0.00, code 1.00, tests 1.00. Matches that depend on a delta: 0 of 24 (share 0.00). By `delta of`: 0. By `delta in`: 0.

query_recall_at_10 0.01. query_p95_ms 186.0582.

Without the `named by` cards: recall 0.00 (0/283), code 0.00, tests 0.00. Cited requirements that lost their body: 0. body_recall n/a (0/0). Mean body_omitted IDs per run: 0. Mean truncated IDs per run: 0.

| task | matched | chars | misses |
| --- | --- | --- | --- |
| add-acp-multi-root-sessions/2.2 | 1 of 15 | 767 | `REQ-AACC-006`, `REQ-AACC-007`, `REQ-ACPMUL-001`, `REQ-ACPMUL-002`, `REQ-ACPMUL-003`, `REQ-ACPMUL-004`, `REQ-ACPMUL-005`, `REQ-ACPMUL-006`, `REQ-ACPMUL-007`, `REQ-LFLP-003`, `REQ-LFLP-004`, `REQ-LFLP-013`, `REQ-WORWIN-007`, `REQ-WORWIN-008` |
| add-acp-multi-root-sessions/6.2 | 5 of 19 | 1449 | `REQ-AACC-006`, `REQ-AACC-007`, `REQ-ACPMUL-001`, `REQ-ACPMUL-002`, `REQ-ACPMUL-003`, `REQ-ACPMUL-004`, `REQ-ACPMUL-005`, `REQ-ACPMUL-006`, `REQ-ACPMUL-007`, `REQ-LFLP-003`, `REQ-LFLP-004`, `REQ-LFLP-013`, `REQ-WORWIN-007`, `REQ-WORWIN-008` |
| add-lineage-browser-page/2.4 | 2 of 11 | 788 | `REQ-LB-001`, `REQ-LB-002`, `REQ-LB-003`, `REQ-LB-004`, `REQ-LB-005`, `REQ-LB-006`, `REQ-LB-007`, `REQ-LB-008`, `REQ-PROOVE-006` |
| add-multi-root-mcp-workspace/3.1 | 1 of 13 | 668 | `REQ-ACPMUL-007`, `REQ-ACPMUL-008`, `REQ-BMHT-003`, `REQ-BMHT-004`, `REQ-BMHT-006`, `REQ-BMHT-007`, `REQ-MWA-001`, `REQ-MWA-002`, `REQ-MWA-003`, `REQ-MWA-004`, `REQ-MWA-005`, `REQ-MWA-006` |
| add-spawned-session-folder-scope/3.2 | 1 of 8 | 1400 | `REQ-AACC-007`, `REQ-FYLSPA-003`, `REQ-FYLSPA-004`, `REQ-FYLSPA-019`, `REQ-FYLSPA-020`, `REQ-FYLSPA-021`, `REQ-SSI-011` |
| add-workspace-launcher-lifecycle/2.4 | 2 of 13 | 1106 | `REQ-WORLIF-001`, `REQ-WORLIF-002`, `REQ-WORLIF-003`, `REQ-WORLIF-004`, `REQ-WORLIF-005`, `REQ-WORLIF-006`, `REQ-WORMOD-003`, `REQ-WORWIN-001`, `REQ-WORWIN-002`, `REQ-WORWIN-006`, `REQ-WORWIN-007` |
| adjust-chat-sidebar-group-heights/1.1 | 1 of 2 | 789 | `REQ-PS-004` |
| cache-complete-acp-agent-capabilities/1.1 | 1 of 6 | 926 | `REQ-AACC-001`, `REQ-AACC-002`, `REQ-AACC-003`, `REQ-AACC-004`, `REQ-AACC-005` |
| consolidate-config-options-menu/2.5 | 0 of 6 | 498 | `REQ-AACL-014`, `REQ-CSCC-001`, `REQ-CSCC-002`, `REQ-CSCC-003`, `REQ-CSCC-004`, `REQ-CSCC-005` |
| define-project-workspace-user-terminology/2.3 | 2 of 12 | 1045 | `REQ-WORLIF-007`, `REQ-WORPRE-001`, `REQ-WORPRE-002`, `REQ-WORPRE-003`, `REQ-WORPRE-004`, `REQ-WORSTO-007`, `REQ-WORWIN-001`, `REQ-WORWIN-006`, `REQ-WORWIN-007`, `REQ-WORWIN-008` |
| harden-fyllo-action-markdown-parsing/1.2 | 1 of 6 | 807 | `REQ-FAMP-001`, `REQ-FAMP-002`, `REQ-FAMP-003`, `REQ-FAMP-004`, `REQ-FAPC-002` |
| improve-chat-prompt-timeline/4.1 | 0 of 7 | 531 | `REQ-CHAPRO-001`, `REQ-CHAPRO-002`, `REQ-CHAPRO-003`, `REQ-CHAPRO-004`, `REQ-CHAPRO-005`, `REQ-CHAPRO-006`, `REQ-CHAPRO-007` |
| optimize-app-startup-shutdown/5.3 | 2 of 21 | 869 | `REQ-AACL-001`, `REQ-AACL-004`, `REQ-AACL-008`, `REQ-ALO-001`, `REQ-ALO-002`, `REQ-ALO-003`, `REQ-ALO-004`, `REQ-ALO-005`, `REQ-ALO-006`, `REQ-ALO-007`, `REQ-ALO-008`, `REQ-BMHT-005`, `REQ-BMHT-006`, `REQ-LPSR-006`, `REQ-SIS-001`, `REQ-SIS-002`, `REQ-WORSTO-006`, `REQ-WORSTO-007`, `REQ-WORWIN-001` |
| optimize-fyllo-spawn-async-control/8.2 | 0 of 7 | 420 | `REQ-FSC-001`, `REQ-FSC-002`, `REQ-FSC-003`, `REQ-FSC-004`, `REQ-FSC-005`, `REQ-FYLSPA-013`, `REQ-FYLSPA-018` |
| optimize-fyllo-spawn-async-control/8.6 | 0 of 7 | 430 | `REQ-FSC-001`, `REQ-FSC-002`, `REQ-FSC-003`, `REQ-FSC-004`, `REQ-FSC-005`, `REQ-FYLSPA-013`, `REQ-FYLSPA-018` |
| stabilize-fyllo-action-architecture/2.6 | 1 of 26 | 645 | `REQ-FAPC-001`, `REQ-FAPC-002`, `REQ-FAPC-003`, `REQ-FAPC-004`, `REQ-FAPC-005`, `REQ-FAPC-006`, `REQ-FAR-001`, `REQ-FAR-002`, `REQ-FAR-003`, `REQ-FAR-004`, `REQ-FAR-005`, `REQ-FYLACT-001`, `REQ-FYLACT-002`, `REQ-FYLACT-003`, `REQ-FYLACT-004`, `REQ-FYLACT-005`, `REQ-FYLCOR-004`, `REQ-FYLCOR-005`, `REQ-FYLCOR-007`, `REQ-FYLCOR-010`, `REQ-FYLCOR-011`, `REQ-SA-001`, `REQ-SA-002`, `REQ-SA-003`, `REQ-SA-004` |
| stabilize-fyllo-action-architecture/3.5 | 2 of 27 | 870 | `REQ-FAPC-001`, `REQ-FAPC-002`, `REQ-FAPC-003`, `REQ-FAPC-004`, `REQ-FAPC-005`, `REQ-FAPC-006`, `REQ-FAR-001`, `REQ-FAR-002`, `REQ-FAR-003`, `REQ-FAR-004`, `REQ-FAR-005`, `REQ-FYLACT-001`, `REQ-FYLACT-002`, `REQ-FYLACT-003`, `REQ-FYLACT-004`, `REQ-FYLACT-005`, `REQ-FYLCOR-004`, `REQ-FYLCOR-005`, `REQ-FYLCOR-007`, `REQ-FYLCOR-010`, `REQ-FYLCOR-011`, `REQ-SA-001`, `REQ-SA-002`, `REQ-SA-003`, `REQ-SA-004` |
| stabilize-fyllo-action-architecture/4.15 | 1 of 26 | 643 | `REQ-FAPC-001`, `REQ-FAPC-002`, `REQ-FAPC-003`, `REQ-FAPC-004`, `REQ-FAPC-005`, `REQ-FAPC-006`, `REQ-FAR-001`, `REQ-FAR-002`, `REQ-FAR-003`, `REQ-FAR-004`, `REQ-FAR-005`, `REQ-FYLACT-001`, `REQ-FYLACT-002`, `REQ-FYLACT-003`, `REQ-FYLACT-004`, `REQ-FYLACT-005`, `REQ-FYLCOR-004`, `REQ-FYLCOR-005`, `REQ-FYLCOR-007`, `REQ-FYLCOR-010`, `REQ-FYLCOR-011`, `REQ-SA-001`, `REQ-SA-002`, `REQ-SA-003`, `REQ-SA-004` |
| stabilize-fyllo-action-architecture/5.3 | 1 of 26 | 668 | `REQ-FAPC-001`, `REQ-FAPC-002`, `REQ-FAPC-003`, `REQ-FAPC-004`, `REQ-FAPC-005`, `REQ-FAPC-006`, `REQ-FAR-001`, `REQ-FAR-002`, `REQ-FAR-003`, `REQ-FAR-004`, `REQ-FAR-005`, `REQ-FYLACT-001`, `REQ-FYLACT-002`, `REQ-FYLACT-003`, `REQ-FYLACT-004`, `REQ-FYLACT-005`, `REQ-FYLCOR-004`, `REQ-FYLCOR-005`, `REQ-FYLCOR-007`, `REQ-FYLCOR-010`, `REQ-FYLCOR-011`, `REQ-SA-001`, `REQ-SA-002`, `REQ-SA-003`, `REQ-SA-004` |
| stabilize-fyllo-action-architecture/7.5 | 0 of 25 | 480 | `REQ-FAPC-001`, `REQ-FAPC-002`, `REQ-FAPC-003`, `REQ-FAPC-004`, `REQ-FAPC-005`, `REQ-FAPC-006`, `REQ-FAR-001`, `REQ-FAR-002`, `REQ-FAR-003`, `REQ-FAR-004`, `REQ-FAR-005`, `REQ-FYLACT-001`, `REQ-FYLACT-002`, `REQ-FYLACT-003`, `REQ-FYLACT-004`, `REQ-FYLACT-005`, `REQ-FYLCOR-004`, `REQ-FYLCOR-005`, `REQ-FYLCOR-007`, `REQ-FYLCOR-010`, `REQ-FYLCOR-011`, `REQ-SA-001`, `REQ-SA-002`, `REQ-SA-003`, `REQ-SA-004` |

## interlock

- Root commit: 970e55c484dc2bd0f0ccc30330f353c708211212. Labels: `external-interlock.json`, sha256 bd909c9b30325a3bf1b5b44ef4c112f3ed59338009e46f91a8c1535004282c24.
- Budget: 8000 chars. Timed runs per task: 5.

| recall | reqs | code | tests | card_only | complete tasks | labels | median chars | max chars | p95 ms | query p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.06 (19/320) | 0.00 (0/298) | 0.77 (10/13) | 1.00 (9/9) | 0 (reqs 0, code 0, tests 0) | 0 of 20 | 320 | 826 | 2662 | 223.5198 | 191.1359 |

Median labels per task: 15.5.

The sample holds archived tasks only. A low requirement recall reflects archived deltas without IDs. It does not describe active tasks.

Target 0.90. Requirements 0.00 (gap 0.90, not met). Code without named cards 0.00 (gap 0.90, not met). Tests without named cards 0.00 (gap 0.90, not met).

Without the delta cards: recall 0.06 (19/320), reqs 0.00, code 0.77, tests 1.00. Matches that depend on a delta: 0 of 19 (share 0.00). By `delta of`: 0. By `delta in`: 0.

query_recall_at_10 0.00. query_p95_ms 191.1359.

Without the `named by` cards: recall 0.00 (0/320), code 0.00, tests 0.00. Cited requirements that lost their body: 0. body_recall n/a (0/0). Mean body_omitted IDs per run: 0. Mean truncated IDs per run: 0.

| task | matched | chars | misses |
| --- | --- | --- | --- |
| add-checkpoint-advisor/2.1 | 1 of 9 | 680 | `REQ-EVATRI-003`, `REQ-HOOSPE-002`, `REQ-HOOSPE-003`, `REQ-SPECOM-001`, `REQ-SPECOM-002`, `REQ-SPECOM-003`, `REQ-SPECOM-004`, `REQ-SPEMAC-004` |
| add-interlock-acp-host/3.4 | 0 of 4 | 485 | `REQ-WH-001`, `REQ-WH-002`, `REQ-WH-003`, `REQ-WH-004` |
| add-interlock-report/1.1 | 3 of 21 | 1507 | `REQ-REPCOR-001`, `REQ-REPCOR-002`, `REQ-REPCOR-003`, `REQ-REPCOR-004`, `REQ-REPCOR-005`, `REQ-REPCOR-006`, `REQ-REPCOR-007`, `REQ-REPIND-001`, `REQ-REPIND-002`, `REQ-REPIND-003`, `REQ-REPIND-006`, `REQ-REPIND-007`, `REQ-REPIND-008`, `REQ-REPNON-001`, `REQ-REPNON-002`, `REQ-REPNON-003`, `REQ-REPNON-004`, `lib/drift.mjs` |
| add-merge-confidence-gate/3.3 | 1 of 15 | 818 | `REQ-REVMER-001`, `REQ-REVMER-002`, `REQ-REVMER-003`, `REQ-REVMER-004`, `REQ-REVMER-005`, `REQ-REVMER-006`, `REQ-REVMER-007`, `REQ-REVMER-008`, `REQ-REVMER-009`, `REQ-REVMER-010`, `REQ-REVMER-011`, `REQ-REVMER-012`, `REQ-SHICAP-005`, `REQ-VER-006` |
| add-ship-outcome-evals/4.4 | 0 of 22 | 429 | `REQ-EOF-001`, `REQ-EOF-002`, `REQ-EOF-003`, `REQ-EOF-004`, `REQ-EOF-005`, `REQ-EOH-001`, `REQ-EOH-002`, `REQ-EOH-003`, `REQ-EOH-004`, `REQ-EOH-005`, `REQ-EVAOUT-001`, `REQ-EVAOUT-002`, `REQ-EVAOUT-006`, `REQ-EVAOUT-007`, `REQ-EVAOUT-008`, `REQ-EVAOUT-009`, `REQ-EVAOUT-011`, `REQ-EVAOUT-012`, `REQ-REPCOR-008`, `REQ-REPCOR-009`, `REQ-REPCOR-010`, `REQ-REPCOR-011` |
| audit-wave-handoff-evidence/2.1 | 1 of 6 | 612 | `REQ-SHIHAN-001`, `REQ-SHIHAN-002`, `REQ-SHIHAN-003`, `REQ-WAV-013`, `REQ-WAV-014` |
| flag-the-prose-a-reviewer-left-unread/2.4 | 0 of 11 | 900 | `REQ-REVMER-036`, `REQ-REVPOL-011`, `REQ-REVPOL-012`, `REQ-REVSET-018`, `REQ-RRB-008`, `REQ-RRP-002`, `REQ-RRP-006`, `REQ-RRP-007`, `REQ-RRP-008`, `REQ-RRP-009`, `lib/settle-cli.mjs` |
| harden-eval-suite-hygiene/7.2 | 0 of 20 | 495 | `REQ-EVAAUT-006`, `REQ-EVAAUT-007`, `REQ-EVACAL-001`, `REQ-EVACAL-002`, `REQ-EVACAL-003`, `REQ-EVACAL-004`, `REQ-EVACAL-005`, `REQ-EVACAS-011`, `REQ-EVACAS-012`, `REQ-EVACAS-013`, `REQ-EVACAS-014`, `REQ-EVACAS-015`, `REQ-EVAGAT-001`, `REQ-EVAPRO-001`, `REQ-EVAPRO-002`, `REQ-EVAPRO-003`, `REQ-EVAPRO-004`, `REQ-EVAPRO-005`, `REQ-EVAPRO-006`, `REQ-EVAPRO-007` |
| harden-eval-suite-hygiene/7.3 | 0 of 20 | 404 | `REQ-EVAAUT-006`, `REQ-EVAAUT-007`, `REQ-EVACAL-001`, `REQ-EVACAL-002`, `REQ-EVACAL-003`, `REQ-EVACAL-004`, `REQ-EVACAL-005`, `REQ-EVACAS-011`, `REQ-EVACAS-012`, `REQ-EVACAS-013`, `REQ-EVACAS-014`, `REQ-EVACAS-015`, `REQ-EVAGAT-001`, `REQ-EVAPRO-001`, `REQ-EVAPRO-002`, `REQ-EVAPRO-003`, `REQ-EVAPRO-004`, `REQ-EVAPRO-005`, `REQ-EVAPRO-006`, `REQ-EVAPRO-007` |
| harden-release-upgrade-path/2.12 | 1 of 35 | 910 | `REQ-CA-001`, `REQ-CA-002`, `REQ-CA-003`, `REQ-CA-004`, `REQ-CA-005`, `REQ-DISREL-001`, `REQ-DISREL-002`, `REQ-DISREL-003`, `REQ-DISREL-004`, `REQ-DISREL-005`, `REQ-DISUPG-001`, `REQ-DISUPG-002`, `REQ-DUC-001`, `REQ-DUC-002`, `REQ-DUC-003`, `REQ-EVAGAT-012`, `REQ-EVALOC-001`, `REQ-EVALOC-002`, `REQ-EVAOUT-010`, `REQ-GRASTA-001`, `REQ-GRASTA-002`, `REQ-HSP-013`, `REQ-HSP-014`, `REQ-SHIHAL-008`, `REQ-SHIRUN-021`, `REQ-SHIRUN-022`, `REQ-SPEAUT-001`, `REQ-SRP-018`, `REQ-SRP-019`, `REQ-SRP-020`, `REQ-SRP-021`, `REQ-SRP-022`, `REQ-SRP-023`, `REQ-SRP-024` |
| harden-substantive-gates/1.2 | 1 of 24 | 790 | `REQ-REVEVI-001`, `REQ-REVEVI-002`, `REQ-REVEVI-003`, `REQ-REVRUB-001`, `REQ-REVRUB-002`, `REQ-SHICAP-001`, `REQ-SHICAP-002`, `REQ-SHICAP-003`, `REQ-SHICAP-004`, `REQ-SHICOM-001`, `REQ-SHICOM-002`, `REQ-SHICOM-003`, `REQ-SHIPRO-001`, `REQ-SHIPRO-002`, `REQ-SHIPRO-003`, `REQ-SHIWAV-001`, `REQ-SHIWAV-002`, `REQ-SPECON-001`, `REQ-SPECON-002`, `REQ-SPECON-003`, `REQ-SPEDEC-001`, `REQ-SPEDEC-002`, `REQ-SPEDEC-003` |
| judge-against-base-and-living-specs/3.2 | 1 of 18 | 1825 | `REQ-REVDOM-001`, `REQ-REVDOM-002`, `REQ-REVDOM-003`, `REQ-REVDOM-004`, `REQ-REVMER-011`, `REQ-REVMER-013`, `REQ-REVPOL-005`, `REQ-REVPOL-006`, `REQ-REVPOL-007`, `REQ-REVPOL-008`, `REQ-SPESPE-001`, `REQ-SPESPE-002`, `REQ-SPESPE-003`, `REQ-VER-009`, `REQ-VER-010`, `REQ-VER-011`, `REQ-VER-012` |
| make-the-run-surfaces-interactive/1.6 | 3 of 24 | 2662 | `REQ-HOOSHI-006`, `REQ-HOOSHI-012`, `REQ-HOOSHI-014`, `REQ-HOOSHI-015`, `REQ-HOOSHI-016`, `REQ-HOOSHI-017`, `REQ-HOOSHI-018`, `REQ-HOOSPE-006`, `REQ-HOOSPE-007`, `REQ-HSP-010`, `REQ-HSP-018`, `REQ-SHIDIA-009`, `REQ-SPEAUT-002`, `REQ-SPECHE-001`, `REQ-SPECHE-002`, `REQ-SPECHE-003`, `REQ-SPECHE-004`, `REQ-SRF-001`, `REQ-SRF-002`, `REQ-SRF-003`, `REQ-SRF-004` |
| name-workflow-spawn-overrides-and-stops/2.1 | 2 of 14 | 2088 | `REQ-HOOSES-001`, `REQ-HOOSES-002`, `REQ-HOOSES-003`, `REQ-HSP-006`, `REQ-HSP-007`, `REQ-REPIND-001`, `REQ-RHA-010`, `REQ-RHA-011`, `REQ-SRP-002`, `REQ-SRP-009`, `REQ-SRP-010`, `REQ-SRP-011` |
| remove-the-push-notification/3.2 | 0 of 5 | 834 | `REQ-DISNPM-008`, `REQ-DISNPM-009`, `REQ-DISNPM-010`, `REQ-DISNPM-011`, `REQ-HOOSPE-005` |
| route-prose-spawns-by-role/4.6 | 2 of 16 | 1236 | `REQ-REVMER-028`, `REQ-REVREV-001`, `REQ-REVREV-002`, `REQ-REVREV-003`, `REQ-REVREV-004`, `REQ-REVSET-001`, `REQ-REVSET-002`, `REQ-REVSET-004`, `REQ-REVSET-005`, `REQ-REVSET-010`, `REQ-SR-001`, `REQ-SR-002`, `REQ-SR-003`, `REQ-SR-004` |
| route-prose-spawns-by-role/5.4 | 1 of 15 | 1179 | `REQ-REVMER-028`, `REQ-REVREV-001`, `REQ-REVREV-002`, `REQ-REVREV-003`, `REQ-REVREV-004`, `REQ-REVSET-001`, `REQ-REVSET-002`, `REQ-REVSET-004`, `REQ-REVSET-005`, `REQ-REVSET-010`, `REQ-SR-001`, `REQ-SR-002`, `REQ-SR-003`, `REQ-SR-004` |
| run-without-a-user-installed-openspec/2.1 | 0 of 18 | 476 | `REQ-AT-001`, `REQ-DISNPM-007`, `REQ-HSP-015`, `REQ-HSP-016`, `REQ-HSP-017`, `REQ-OC-004`, `REQ-OC-005`, `REQ-OC-006`, `REQ-OC-007`, `REQ-OC-008`, `REQ-OC-009`, `REQ-OC-010`, `REQ-OC-011`, `REQ-OC-012`, `REQ-OC-013`, `REQ-RHA-013`, `REQ-RMRD-008`, `REQ-RRP-002` |
| shape-lanes-by-parallelism/1.3 | 1 of 14 | 773 | `REQ-ER-001`, `REQ-LAN-001`, `REQ-LAN-002`, `REQ-LAN-003`, `REQ-LAN-005`, `REQ-LAN-006`, `REQ-LAN-007`, `REQ-LAN-008`, `REQ-PR-001`, `REQ-TD-003`, `REQ-WAV-003`, `REQ-WAV-004`, `REQ-WAV-009` |
| surface-prompt-cache-cost/1.5 | 1 of 9 | 982 | `REQ-EVAOUT-013`, `REQ-HSP-003`, `REQ-RHA-006`, `REQ-RHA-007`, `REQ-SHIRUN-016`, `REQ-SHIRUN-017`, `REQ-SHIRUN-018`, `lib/host/claude-cli.mjs` |

## spek

- Root commit: c09d10f12b16cfdc7896d62f76fcec5637a061bb. Labels: `external-spek.json`, sha256 74db9a9ea6ff2ceefdabb4b4c1662c89b7eb340692c44dd852f079e5f9aea2fc.
- Budget: 8000 chars. Timed runs per task: 5.

| recall | reqs | code | tests | card_only | complete tasks | labels | median chars | max chars | p95 ms | query p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.03 (4/153) | 0.00 (0/149) | 1.00 (4/4) | n/a (0/0) | 0 (reqs 0, code 0, tests 0) | 0 of 20 | 153 | 432 | 698 | 166.8236 | 145.727 |

Median labels per task: 6.

The sample holds archived tasks only. A low requirement recall reflects archived deltas without IDs. It does not describe active tasks.

Target 0.90. Requirements 0.00 (gap 0.90, not met). Code without named cards 0.00 (gap 0.90, not met). Tests without named cards n/a (gap n/a).

Without the delta cards: recall 0.03 (4/153), reqs 0.00, code 1.00, tests n/a. Matches that depend on a delta: 0 of 4 (share 0.00). By `delta of`: 0. By `delta in`: 0.

query_recall_at_10 0.01. query_p95_ms 145.727.

Without the `named by` cards: recall 0.00 (0/153), code 0.00, tests n/a. Cited requirements that lost their body: 0. body_recall n/a (0/0). Mean body_omitted IDs per run: 0. Mean truncated IDs per run: 0.

| task | matched | chars | misses |
| --- | --- | --- | --- |
| add-artifact-sort-options/1.7 | 0 of 4 | 409 | `REQ-CSA-003`, `REQ-CSA-004`, `REQ-CSA-005`, `REQ-CSA-006` |
| add-change-detail-toc/4.1 | 1 of 7 | 587 | `REQ-CB-007`, `REQ-CB-008`, `REQ-CB-009`, `REQ-CB-010`, `REQ-CB-011`, `REQ-CB-012` |
| add-change-lifecycle-foundation-and-p0/3.4 | 0 of 6 | 464 | `REQ-CB-001`, `REQ-CB-002`, `REQ-DV-005`, `REQ-OS-001`, `REQ-OS-003`, `REQ-VSCSID-003` |
| add-change-lifecycle-foundation-and-p0/7.1 | 0 of 6 | 404 | `REQ-CB-001`, `REQ-CB-002`, `REQ-DV-005`, `REQ-OS-001`, `REQ-OS-003`, `REQ-VSCSID-003` |
| add-intellij-tree-toggle/6.2 | 0 of 6 | 387 | `REQ-INTPLU-003`, `REQ-INTTRE-004`, `REQ-INTTRE-005`, `REQ-INTTRE-006`, `REQ-INTTRE-007`, `REQ-INTTRE-008` |
| add-schema-browsing/1.1 | 0 of 17 | 611 | `REQ-INTEMB-013`, `REQ-OA-019`, `REQ-OA-020`, `REQ-OA-021`, `REQ-SB-001`, `REQ-SB-002`, `REQ-SB-003`, `REQ-SB-004`, `REQ-SB-005`, `REQ-SB-006`, `REQ-SB-007`, `REQ-SB-008`, `REQ-SB-009`, `REQ-SB-011`, `REQ-SB-012`, `REQ-SL-002`, `REQ-SR-001` |
| add-sidebar-toggle/2.1 | 0 of 6 | 362 | `REQ-SL-002`, `REQ-ST-001`, `REQ-ST-002`, `REQ-ST-004`, `REQ-ST-005`, `REQ-ST-006` |
| add-spec-detail-toc/5.2 | 0 of 10 | 534 | `REQ-CM-005`, `REQ-MR-005`, `REQ-RS-005`, `REQ-SPEBRO-004`, `REQ-SPEBRO-005`, `REQ-SPEBRO-006`, `REQ-VSCSID-002`, `REQ-VSCSID-004`, `REQ-VSCSID-005`, `REQ-WI-006` |
| fix-cached-cli-failures/1.4 | 0 of 3 | 445 | `REQ-CM-008`, `REQ-CSA-010`, `REQ-SB-007` |
| fix-package-module-boundaries/1.1 | 1 of 6 | 573 | `REQ-CM-006`, `REQ-CM-010`, `REQ-UP-005`, `REQ-UP-008`, `REQ-UP-009` |
| fix-package-module-boundaries/2.1 | 2 of 7 | 698 | `REQ-CM-006`, `REQ-CM-010`, `REQ-UP-005`, `REQ-UP-008`, `REQ-UP-009` |
| fix-package-module-boundaries/5.3 | 0 of 5 | 432 | `REQ-CM-006`, `REQ-CM-010`, `REQ-UP-005`, `REQ-UP-008`, `REQ-UP-009` |
| fix-theme-contrast/5.3 | 0 of 4 | 412 | `REQ-CB-006`, `REQ-SL-003`, `REQ-TT-002`, `REQ-TT-004` |
| fix-ui-package-contrast/3.2 | 0 of 8 | 421 | `REQ-GV-004`, `REQ-GV-006`, `REQ-GV-008`, `REQ-GV-011`, `REQ-TT-004`, `REQ-TV-002`, `REQ-UP-003`, `REQ-UP-010` |
| fix-watcher-polling-on-network-mounts/4.3 | 0 of 1 | 432 | `REQ-LR-007` |
| mermaid-diagrams/11.3 | 0 of 13 | 500 | `REQ-CB-003`, `REQ-DR-001`, `REQ-DR-002`, `REQ-DR-003`, `REQ-DR-004`, `REQ-DR-005`, `REQ-DR-006`, `REQ-DR-007`, `REQ-DR-008`, `REQ-MR-009`, `REQ-OS-003`, `REQ-SEASEM-001`, `REQ-TT-006` |
| spec-history-git-timestamp-cache/1.3 | 0 of 5 | 386 | `REQ-GTC-001`, `REQ-GTC-002`, `REQ-GTC-003`, `REQ-OA-007`, `REQ-SPEHIS-001` |
| support-custom-schemas/6.2 | 0 of 8 | 443 | `REQ-CB-003`, `REQ-CB-007`, `REQ-CSA-001`, `REQ-CSA-002`, `REQ-CSA-007`, `REQ-CSA-008`, `REQ-CSA-009`, `REQ-OS-003` |
| support-custom-schemas/7.3 | 0 of 8 | 409 | `REQ-CB-003`, `REQ-CB-007`, `REQ-CSA-001`, `REQ-CSA-002`, `REQ-CSA-007`, `REQ-CSA-008`, `REQ-CSA-009`, `REQ-OS-003` |
| vscode-extension/3.2 | 0 of 23 | 361 | `REQ-AA-001`, `REQ-AA-002`, `REQ-AA-003`, `REQ-AA-004`, `REQ-CM-001`, `REQ-CM-002`, `REQ-CM-003`, `REQ-CM-004`, `REQ-OS-001`, `REQ-OS-003`, `REQ-OS-004`, `REQ-OS-005`, `REQ-TP-001`, `REQ-TP-002`, `REQ-TP-003`, `REQ-VSCEXT-001`, `REQ-VSCEXT-002`, `REQ-VSCEXT-003`, `REQ-VSCEXT-004`, `REQ-WI-001`, `REQ-WI-002`, `REQ-WI-003`, `REQ-WI-004` |
