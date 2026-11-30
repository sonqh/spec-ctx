// Covers: REQ-CLI-017, SCN-CLI-017-1, SCN-CLI-017-2, SCN-CLI-017-3
import { afterEach, describe, expect, test } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync, writeFileSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localDate } from "../../src/archive/plan.ts";
import { newChange, NewChangeError, nameError } from "../../src/planning/newchange.ts";
import { loadPlanGoldens } from "./golden.ts";

const temps: string[] = [];
afterEach(() => {
  for (const t of temps.splice(0)) rmSync(t, { recursive: true, force: true });
});

function copy(dir: string): string {
  const t = mkdtempSync(join(tmpdir(), "specctx-nc-"));
  temps.push(t);
  cpSync(dir, t, { recursive: true });
  return t;
}

/** Every file (text) and folder (null) under dir. The .gitkeep files stay out. The date becomes DATE. */
function tree(dir: string, rel = "", out: Record<string, string | null> = {}): Record<string, string | null> {
  for (const n of readdirSync(join(dir, rel)).sort()) {
    const r = rel ? `${rel}/${n}` : n;
    if (statSync(join(dir, r)).isDirectory()) {
      out[r] = null;
      tree(dir, r, out);
    } else if (n !== ".gitkeep") out[r] = readFileSync(join(dir, r), "utf8").replace(/created: \d{4}-\d\d-\d\d/, "created: DATE");
  }
  return out;
}

const goldens = loadPlanGoldens("new");

describe("new change equals OpenSpec 2.2.0 on every golden", () => {
  test("the goldens exist", () => {
    expect(goldens.length).toBeGreaterThanOrEqual(14);
  });

  for (const g of goldens) {
    test(g.name, () => {
      const root = copy(g.dir);
      let err = "";
      try {
        newChange(root, g.change);
      } catch (e) {
        if (!(e instanceof NewChangeError)) throw e;
        err = e.message;
      }
      expect(err === "" ? 0 : 1).toBe(g.exit);
      // the recorder wrote the temp root as <root>. The native message prints a path under the root.
      expect(err).toBe(g.error.split("<root>/").join(""));
      expect(tree(join(root, "openspec"))).toEqual(g.tree);
    });
  }

  test("SCN-CLI-017-1 the date is the local date", () => {
    const root = copy(goldens.find((g) => g.name === "new-ok")!.dir);
    newChange(root, "chg", new Date(2026, 0, 5));
    expect(readFileSync(join(root, "openspec/changes/chg/.openspec.yaml"), "utf8")).toBe(`schema: spec-driven\ncreated: ${localDate(new Date(2026, 0, 5))}\n`);
    expect(localDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  test("SCN-CLI-017-2 config.yml counts as a config", () => {
    const root = copy(goldens.find((g) => g.name === "new-config-yml")!.dir);
    newChange(root, "chg");
    expect(existsSync(join(root, "openspec/config.yaml"))).toBe(false);
  });

  test("a name error is a NewChangeError text, and good names pass", () => {
    expect(nameError("100-add-feature")).toBeNull();
    expect(nameError("")).toBe("Change name cannot be empty");
  });

  test("a failed write removes every file and folder of the run", () => {
    const root = copy(goldens.find((g) => g.name === "new-bare")!.dir);
    const before = tree(join(root, "openspec"));
    let n = 0;
    const ops = {
      mkdir: (p: string) => void mkdirSync(p, { recursive: true }),
      write: (p: string, t: string) => {
        if (++n === 2) throw new Error("disk full");
        writeFileSync(p, t);
      },
    };
    expect(() => newChange(root, "chg", new Date(), ops)).toThrow("disk full");
    expect(tree(join(root, "openspec"))).toEqual(before);
  });
});
