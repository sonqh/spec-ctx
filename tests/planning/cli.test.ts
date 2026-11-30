// Covers: REQ-CLI-017, SCN-CLI-017-1, SCN-CLI-017-2, SCN-CLI-017-3, SCN-CLI-017-5, SCN-CLI-017-6
import { beforeEach, describe, expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { localDate } from "../../src/archive/plan.ts";
import { Project } from "../helpers.ts";
import { FIXTURES, loadPlanGoldens } from "./golden.ts";

beforeEach(() => {
  delete process.env.SPECCTX_RERUN;
});

const fixture = (n: string): string => join(FIXTURES, n);

describe("specctx new change", () => {
  test("SCN-CLI-017-1 it creates the folder and prints the next step", async () => {
    const p = new Project(fixture("new-ok"));
    try {
      const r = await p.run("new", "change", "001-x");
      expect(r.code, r.err).toBe(0);
      expect(r.out).toBe("Created change '001-x' at openspec/changes/001-x/\nnext: specctx next\n");
      expect(p.read("openspec/changes/001-x/.openspec.yaml")).toBe(`schema: spec-driven\ncreated: ${localDate(new Date())}\n`);
    } finally {
      p.cleanup();
    }
  });

  test("SCN-CLI-017-2 a bare root gets the folders and a config", async () => {
    const p = new Project(fixture("new-bare"));
    try {
      const r = await p.run("new", "change", "chg");
      expect(r.code, r.err).toBe(0);
      expect(existsSync(p.path("openspec/specs"))).toBe(true);
      expect(existsSync(p.path("openspec/changes/archive"))).toBe(true);
      expect(p.read("openspec/config.yaml")).toBe("schema: spec-driven\n");
    } finally {
      p.cleanup();
    }
  });

  test("SCN-CLI-017-3 a refusal exits 1, names the cause, and writes nothing", async () => {
    for (const g of loadPlanGoldens("new").filter((x) => x.exit === 1)) {
      const p = new Project(g.dir);
      try {
        const before = [...p.snapshot().keys()].sort();
        const r = await p.run("new", "change", "--", g.change);
        expect(r.code, g.name).toBe(1);
        expect(r.err, g.name).toContain(g.error.split("<root>/").join(""));
        expect([...p.snapshot().keys()].sort(), g.name).toEqual(before);
      } finally {
        p.cleanup();
      }
    }
  });

  test("SCN-CLI-017-3 no name is a usage error", async () => {
    const p = new Project(fixture("new-ok"));
    try {
      const r = await p.run("new", "change");
      expect(r.code).toBe(2);
      expect(existsSync(p.path("openspec/changes/chg"))).toBe(false);
    } finally {
      p.cleanup();
    }
  });

  test("SCN-CLI-017-5 a root with no project marker exits 2 and writes nothing", async () => {
    const p = new Project(null);
    try {
      const r = await p.run("new", "change", "001-x");
      expect(r.code).toBe(2);
      expect(r.err).toContain("not a spec-ctx project");
      expect(r.err).toContain("Run specctx init first.");
      expect(existsSync(p.path("openspec"))).toBe(false);
    } finally {
      p.cleanup();
    }
  });

  test("SCN-CLI-017-6 --json is a usage error and writes nothing", async () => {
    const p = new Project(fixture("new-ok"));
    try {
      const r = await p.run("new", "change", "001-x", "--json");
      expect(r.code).toBe(2);
      expect(existsSync(p.path("openspec/changes/001-x"))).toBe(false);
      expect(readFileSync(p.path("openspec/config.yaml"), "utf8")).toBe("schema: spec-driven\n");
    } finally {
      p.cleanup();
    }
  });
});
