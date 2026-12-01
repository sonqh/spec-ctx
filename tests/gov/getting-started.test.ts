// Covers: REQ-ADOPT-009, REQ-DIST-022, REQ-DIST-024, REQ-GOV-020
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const guide = readFileSync(join(REPO, "docs/getting-started.md"), "utf8");
const readme = readFileSync(join(REPO, "README.md"), "utf8");

describe("getting started guide", () => {
  test("SCN-ADOPT-009-3 the guide shows the fresh path with no OpenSpec command and the README links it", () => {
    expect(guide).toContain("npx -y spec-ctx@latest init --all");
    expect(guide).toContain("specctx new change add-greeting");
    // 076 the guide names no OpenSpec command
    for (const s of ["@fission-ai", "openspec init", "openspec new", "openspec validate", "openspec archive", "openspec status"]) expect(guide, s).not.toContain(s);
    // a retitle under a stable ID needs a RENAMED block, and check prints it
    expect(guide).toContain("## RENAMED Requirements");
    expect(guide).toContain("retitle-needs-renamed");
    // no fork, no tarball
    expect(guide.toLowerCase()).not.toContain("fork");
    expect(guide.toLowerCase()).not.toContain("tarball");
    expect(guide).not.toContain(".tgz");
    expect(guide).not.toContain("task backfill");
    expect(readme).toContain("](https://github.com/sonqh/spec-ctx/blob/main/docs/getting-started.md)");
  });

  test("REQ-GOV-020 REQ-DIST-022 REQ-DIST-024 the guide says it works with or without the CLI and explains the 0.6.0 key", () => {
    expect(guide).toContain("with or without the OpenSpec CLI");
    const from = guide.slice(guide.indexOf("## From 0.6.0"));
    expect(from).toContain("`[gate] openspec`");
    expect(from).toContain('`""`');
    expect(from).toContain("after the native validate");
    expect(from).toContain("A baselined fault fails the `upstream` step");
    expect(from).toContain("reference.md#config-reference");
  });
});
