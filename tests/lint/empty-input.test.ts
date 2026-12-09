// Covers: REQ-LINT-004, SCN-LINT-004-1, SCN-LINT-004-2, SCN-LINT-004-3
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const CLI = join(REPO, "dist/cli.js");
let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

const lint = (args: string[], input: string) => spawnSync("node", [CLI, "lint", ...args], { input, encoding: "utf8", cwd: tmp || REPO });

describe("lint input", () => {
  test("SCN-LINT-004-1 empty stdin is a usage error for both linters", () => {
    for (const linter of ["ste", "tells"]) {
      for (const input of ["", "  \n\n"]) {
        const r = lint([linter], input);
        expect(r.status, linter).toBe(2);
        expect(r.stderr).toContain(`specctx lint ${linter}: error: no input. Name a file or pipe text.`);
        expect(r.stdout).toBe("");
      }
    }
  });

  test("SCN-LINT-004-2 piped text still lints", () => {
    const r = lint(["ste"], "The system reads the file.\n");
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain("5 words");
  });

  test("SCN-LINT-004-3 an empty file still passes", () => {
    tmp = mkdtempSync(join(tmpdir(), "lint-empty-"));
    writeFileSync(join(tmp, "empty.md"), "");
    expect(lint(["ste", "empty.md"], "").status).toBe(0);
    expect(lint(["tells", "empty.md"], "").status).toBe(0);
  });
});
