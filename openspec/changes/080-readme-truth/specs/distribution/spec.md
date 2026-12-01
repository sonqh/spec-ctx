## MODIFIED Requirements

### Requirement: REQ-DIST-012 Rerun security boundary
The `## GitHub Action rerun` section of `docs/reference.md` SHALL state the security boundary of `rerun` as bullets, and the README SHALL link it. Use the `pull_request` and `push` events only. Never use `pull_request_target` or `workflow_run` with code from a pull request. Use read-only permissions and no secrets. A fork pull request needs the repository setting that asks for approval before a workflow runs. The job needs `fetch-depth: 0`.

Refs: REQ-DIST-010, REQ-DIST-011

#### Scenario: SCN-DIST-012-1 Boundary in the README
- **WHEN** a reader opens the `## GitHub Action rerun` section of `docs/reference.md`
- **THEN** it names `pull_request_target`, `workflow_run`, `contents: read`, secrets, the approval setting for fork pull requests, and `fetch-depth: 0`, and `README.md` links `docs/reference.md#github-action-rerun`
