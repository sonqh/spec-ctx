// Covers: REQ-DIST-020, SCN-DIST-020-3
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

function sources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...sources(p));
    else if (name.endsWith(".ts") && name !== "assets.generated.ts") out.push(p);
  }
  return out;
}

describe("no OpenSpec process in src", () => {
  test("SCN-DIST-020-3 src names no OpenSpec command and starts only git and sh", () => {
    const bad: string[] = [];
    for (const f of sources(join(REPO, "src"))) {
      const text = readFileSync(f, "utf8");
      for (const needle of ["fission-ai", "SPECCTX_OPENSPEC", "openspecCommand"]) if (text.includes(needle)) bad.push(`${f} names ${needle}`);
      // the first argument of every spawn call
      for (const m of text.matchAll(/\bspawn(?:Sync)?\(\s*([^,)]+)/g)) {
        const arg = m[1]!.trim();
        if (arg !== '"git"' && arg !== '"sh"') bad.push(`${f} starts ${arg}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
