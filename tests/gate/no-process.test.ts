// Covers: REQ-DIST-021, SCN-DIST-021-3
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

describe("one module starts the upstream command", () => {
  test("SCN-DIST-021-3 only src/cli/upstream.ts names SPECCTX_OPENSPEC, no file names fission-ai, and every spawn starts git or sh", () => {
    const bad: string[] = [];
    for (const f of sources(join(REPO, "src"))) {
      const text = readFileSync(f, "utf8");
      for (const needle of ["fission-ai", "openspecCommand"]) if (text.includes(needle)) bad.push(`${f} names ${needle}`);
      if (text.includes("SPECCTX_OPENSPEC") && f !== join(REPO, "src/cli/upstream.ts")) bad.push(`${f} names SPECCTX_OPENSPEC`);
      // the first argument of every spawn call
      for (const m of text.matchAll(/\bspawn(?:Sync)?\(\s*([^,)]+)/g)) {
        const arg = m[1]!.trim();
        if (arg !== '"git"' && arg !== '"sh"') bad.push(`${f} starts ${arg}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe("the upstream module", () => {
  test("SCN-DIST-021-3 src/cli/upstream.ts names the variable", () => {
    expect(readFileSync(join(REPO, "src/cli/upstream.ts"), "utf8")).toContain("SPECCTX_OPENSPEC");
  });
});
