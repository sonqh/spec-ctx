// Covers: REQ-DIST-019
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const pkg = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8")) as { version: string; bin: Record<string, string> };

describe("executable names", () => {
  test("SCN-DIST-019-1 specctx and spec-ctx both run the CLI", () => {
    expect(pkg.bin).toEqual({ specctx: "dist/cli.js", "spec-ctx": "dist/cli.js" });
    for (const name of ["specctx", "spec-ctx"]) {
      const r = spawnSync(process.execPath.includes("bun") ? "node" : process.execPath, [join(REPO, pkg.bin[name]!), "--version"], { encoding: "utf8" });
      expect(r.status, `${name}: ${r.stderr}`).toBe(0);
      expect(r.stdout.trim()).toContain(pkg.version);
    }
  });
});
