// Covers: REQ-CLI-013, REQ-CHK-019, REQ-CLI-016, SCN-CLI-013-1, SCN-CHK-019-2, SCN-CLI-016-3, SCN-CLI-013-4
import { beforeEach, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { localDate } from "../../src/archive/plan.ts";
import { cleanEnv, Project, REPO } from "../helpers.ts";
import { FIXTURES, loadGoldens } from "./golden.ts";

beforeEach(() => {
  delete process.env.SPECCTX_RERUN;
});

const fixture = (name: string): string => join(FIXTURES, name);

describe("specctx archive", () => {
  test("SCN-CLI-013-1 it archives a change and prints one block per spec", async () => {
    const p = new Project(fixture("ok-added"));
    try {
      const r = await p.run("archive", "chg", "-y");
      expect(r.code, r.err).toBe(0);
      expect(r.out).toContain("Applying changes to openspec/specs/cap/spec.md:");
      expect(r.out).toContain(`Change 'chg' archived as '${localDate(new Date())}-chg'.`);
      const g = loadGoldens().find((x) => x.name === "ok-added")!;
      expect(p.read("openspec/specs/cap/spec.md")).toBe(g.specs["cap/spec.md"]);
      expect(existsSync(p.path("openspec/changes/chg"))).toBe(false);
      expect(existsSync(p.path(`openspec/changes/archive/${localDate(new Date())}-chg/.openspec.yaml`))).toBe(true);
    } finally {
      p.cleanup();
    }
  });

  test("a refusal exits 1, names the cause, and changes nothing", async () => {
    const p = new Project(fixture("bad-modified-missing"));
    try {
      const before = p.read("openspec/specs/cap/spec.md");
      const r = await p.run("archive", "chg", "-y");
      expect(r.code).toBe(1);
      expect(r.err).toContain('archive: cap MODIFIED failed for header "### Requirement: Gamma" - not found');
      expect(r.err).toContain("No files were changed.");
      expect(p.read("openspec/specs/cap/spec.md")).toBe(before);
      expect(existsSync(p.path("openspec/changes/chg"))).toBe(true);
      expect(existsSync(p.path("openspec/changes/archive"))).toBe(false);
    } finally {
      p.cleanup();
    }
  });

  test("an open task stops the archive without -y and does not with it", async () => {
    const p = new Project(fixture("ok-open-task"));
    try {
      const no = await p.run("archive", "chg");
      expect(no.code).toBe(1);
      expect(no.err).toContain("1 incomplete task(s) found");
      const yes = await p.run("archive", "chg", "--yes");
      expect(yes.code, yes.err).toBe(0);
      expect(yes.err).toContain("warning: 1 incomplete task(s) found");
    } finally {
      p.cleanup();
    }
  });

  test("SCN-CHK-019-2 a short Why is a warning on stderr and the archive goes on", async () => {
    const p = new Project(fixture("proposal-why-short"));
    try {
      const r = await p.run("archive", "chg", "-y");
      expect(r.code).toBe(0);
      expect(r.err).toContain("warning: proposal.md: Why section must be at least 50 characters");
      expect(existsSync(p.path("openspec/changes/chg"))).toBe(false);
    } finally {
      p.cleanup();
    }
  });

  test("SCN-CLI-013-4 --json prints the result and a usage error exits 2", async () => {
    const p = new Project(fixture("ok-added"));
    try {
      expect((await p.run("archive")).code).toBe(2);
      expect((await p.run("archive", "a", "b")).code).toBe(2);
      const r = await p.run("archive", "chg", "--json");
      const j = JSON.parse(r.out) as { change: string; specs: { capability: string; added: number }[] };
      expect(j.change).toBe("chg");
      expect(j.specs).toEqual([{ capability: "cap", added: 1, modified: 0, removed: 0, renamed: 0 }]);
    } finally {
      p.cleanup();
    }
  });

  test("SCN-CLI-016-3 the archive runs with no openspec and no npx on PATH", () => {
    const bin = mkdtempSync(join(tmpdir(), "specctx-bin-"));
    const p = new Project(fixture("ok-added"));
    try {
      symlinkSync(process.execPath, join(bin, "node"));
      expect(existsSync(join(bin, "npx"))).toBe(false);
      const r = spawnSync(join(bin, "node"), [join(REPO, "dist/cli.js"), "archive", "chg", "-y", "--root", p.root], { encoding: "utf8", env: { ...cleanEnv(), PATH: bin, SPECCTX_OPENSPEC: "/nonexistent/openspec" } });
      expect(r.status, r.stderr).toBe(0);
      expect(r.stdout).toContain("archived as");
      expect(readFileSync(p.path("openspec/specs/cap/spec.md"), "utf8")).toContain("Gamma");
    } finally {
      p.cleanup();
      rmSync(bin, { recursive: true, force: true });
    }
  });
});
