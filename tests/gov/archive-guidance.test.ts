// Covers: REQ-GOV-009, SCN-GOV-009-1, SCN-GOV-009-2, SCN-GOV-009-3
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const read = (rel: string): string => readFileSync(join(REPO, rel), "utf8");

/** The list items under one heading of openspec/config.yaml, without the YAML quotes. */
function items(heading: string, indent: number): string[] {
  const text = read("openspec/config.yaml");
  const start = text.indexOf(heading);
  expect(start, heading).toBeGreaterThan(0);
  const out: string[] = [];
  for (const line of text.slice(start + heading.length).split("\n")) {
    const m = new RegExp(`^ {${indent}}- '(.*)'$`).exec(line);
    if (!m) break;
    out.push(m[1]!.replaceAll("''", "'"));
  }
  return out;
}

describe("archive guidance of this repository", () => {
  test("SCN-GOV-009-1 the guidance has two checks and one full run, and names no shared file", () => {
    const g = items("\n  archive:\n    guidance:\n", 6);
    expect(g).toHaveLength(3);
    expect(g[0]).toContain("`node dist/cli.js check --strict` before the archive");
    expect(g[1]).toContain("`node dist/cli.js check --strict` again after the archive");
    expect(g[2]).toContain("`bun run ci:local` once");
    expect(g[2]).toContain("after the archive commit and before the push");
    for (const s of ["openspec validate", "openspec archive", "CHANGELOG.md", "README.md", "docs/metrics/", "docs/verification/"]) expect(g.join("\n"), s).not.toContain(s);
  });

  test("SCN-GOV-009-2 a rule for tasks keeps the full run out of each Verify", () => {
    const rule = items("\n  tasks:\n", 4).find((l) => l.includes("`bun run ci:local`")) ?? "";
    expect(rule).toContain("A Verify runs only the tests of its task.");
    expect(rule).toContain("No Verify holds `bun run ci:local`");
  });

  test("SCN-GOV-009-3 the release steps hold the shared files, and the README lists no archived change", () => {
    const release = read("docs/CONTRIBUTING.md").split("\n## Release\n")[1]?.split("\n## ")[0] ?? "";
    for (const s of ["git diff --name-only --diff-filter=A v", "'openspec/changes/archive/*/proposal.md'", "git log --merges --grep '^Merge pull request' --oneline v", "`CHANGELOG.md`", "`README.md`", "`package.json`", "`src/version.ts`", "`release: "]) expect(release, s).toContain(s);
    expect(release).not.toContain("stats");
    expect(read("README.md")).not.toContain("Archived:");
  });
});
