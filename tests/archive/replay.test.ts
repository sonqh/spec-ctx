// Covers: REQ-CLI-016, REQ-CLI-014, SCN-CLI-016-2
import { describe, expect, test } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { mergeSpec } from "../../src/archive/merge.ts";
import { loadKnownDiffs, loadReplay } from "./golden.ts";

const sha = (s: string | Buffer): string => createHash("sha256").update(s).digest("hex");
const read = (p: string): string | null => (existsSync(p) ? readFileSync(p, "utf8") : null);
const known = loadKnownDiffs();

/** The result of the native merge for one case and capability, from the saved inputs. */
function replay(dir: string, meta: ReturnType<typeof loadReplay>[number]["meta"]): { cap: string; got: string; want: string }[] {
  if (meta.chain) {
    const cap = meta.cap!;
    let main = read(join(dir, "before.md"));
    for (const [i, folder] of meta.steps!.entries()) {
      main = mergeSpec({ cap, changeName: folder.slice(11), delta: readFileSync(join(dir, `step-${i + 1}.md`), "utf8"), main }).rebuilt;
    }
    return [{ cap, got: main!, want: readFileSync(join(dir, "after.md"), "utf8") }];
  }
  return meta.caps!.map((cap) => ({
    cap,
    got: mergeSpec({ cap, changeName: meta.change!, delta: readFileSync(join(dir, "delta", cap, "spec.md"), "utf8"), main: read(join(dir, "before", cap, "spec.md")) }).rebuilt,
    want: readFileSync(join(dir, "after", cap, "spec.md"), "utf8"),
  }));
}

describe("archive replay of this repository", () => {
  const cases = loadReplay();

  test("SCN-CLI-016-2 the native merge gives the git bytes, or the OpenSpec 2.2.0 bytes of a listed case", () => {
    expect(cases.length).toBeGreaterThanOrEqual(20);
    let listed = 0;
    for (const c of cases) {
      for (const r of replay(c.dir, c.meta)) {
        const entry = known.find((k) => k.change === c.name && k.cap === r.cap);
        if (entry) {
          listed++;
          expect(entry.reason.trim().length, `${c.name} ${r.cap} reason`).toBeGreaterThan(0);
          expect(entry.sha256, `${c.name} ${r.cap}`).not.toBeNull();
          expect(sha(r.got), `${c.name} ${r.cap} must equal the 2.2.0 bytes`).toBe(entry.sha256);
          expect(r.got, `${c.name} ${r.cap} git bytes pass only for an unlisted case`).not.toBe(r.want);
        } else {
          expect(r.got, `${c.name} ${r.cap}`).toBe(r.want);
        }
      }
    }
    expect(listed).toBe(known.length);
    // the owner decides when listed differences reach half of the set
    expect(known.length * 2).toBeLessThan(cases.length);
  });

  test("the set has every kind of delta", () => {
    const kinds = new Set(cases.flatMap((c) => c.meta.kinds));
    for (const k of ["added", "modified", "removed", "renamed", "newcap"]) expect(kinds.has(k), k).toBe(true);
  });
});
