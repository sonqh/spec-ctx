// Covers: REQ-CLI-014, SCN-CLI-014-1, SCN-CLI-014-2, SCN-CLI-014-3
import { describe, expect, test } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { MergeError, mergeSpec } from "../../src/archive/merge.ts";
import { type Golden, loadGoldens } from "./golden.ts";

const read = (p: string): string | null => (existsSync(p) ? readFileSync(p, "utf8") : null);

/** The caps of the change in a fixture, with its delta and main text. */
function inputs(g: Golden): { cap: string; delta: string; main: string | null }[] {
  const specs = join(g.dir, "openspec/changes", g.change, "specs");
  if (!existsSync(specs)) return [];
  return readdirSync(specs).sort().map((cap) => ({ cap, delta: readFileSync(join(specs, cap, "spec.md"), "utf8"), main: read(join(g.dir, "openspec/specs", cap, "spec.md")) }));
}

const goldens = loadGoldens();
const ok = goldens.filter((g) => g.name.startsWith("ok-") && g.exit === 0);

describe("archive merge", () => {
  test("every passing fixture rebuilds the specs of OpenSpec 2.2.0 byte for byte", () => {
    expect(ok.length).toBeGreaterThanOrEqual(12);
    for (const g of ok) {
      for (const i of inputs(g)) {
        const r = mergeSpec({ cap: i.cap, changeName: g.change, delta: i.delta, main: i.main });
        expect(r.rebuilt, `${g.name} ${i.cap}`).toBe(g.specs[`${i.cap}/spec.md`]);
      }
    }
  });

  test("SCN-CLI-014-1 the order is RENAMED, REMOVED, MODIFIED, then ADDED and blocks keep their place", () => {
    const g = goldens.find((x) => x.name === "ok-order")!;
    const i = inputs(g)[0]!;
    const r = mergeSpec({ cap: i.cap, changeName: g.change, delta: i.delta, main: i.main });
    const names = [...r.rebuilt.matchAll(/^### Requirement: (.+)$/gm)].map((m) => m[1]);
    expect(names).toEqual(["Beta", "Delta", "Epsilon"]);
    expect(r.counts).toEqual({ added: 1, modified: 1, removed: 1, renamed: 1 });
    expect(r.rebuilt).toContain("do delta again");
  });

  test("SCN-CLI-014-2 a new capability takes the Purpose of its delta", () => {
    const g = goldens.find((x) => x.name === "ok-newcap-purpose")!;
    const i = inputs(g)[0]!;
    const r = mergeSpec({ cap: i.cap, changeName: g.change, delta: i.delta, main: null });
    expect(r.isNew).toBe(true);
    expect(r.rebuilt.startsWith("# fresh Specification\n\n## Purpose\n\nThe fresh capability holds the new requirements")).toBe(true);
    expect(r.rebuilt).toContain("## Requirements\n\n### Requirement: Alpha");
  });

  test("SCN-CLI-014-3 a new capability with no Purpose gets the placeholder with the change name", () => {
    const g = goldens.find((x) => x.name === "ok-newcap-nopurpose")!;
    const i = inputs(g)[0]!;
    const r = mergeSpec({ cap: i.cap, changeName: g.change, delta: i.delta, main: null });
    expect(r.rebuilt).toContain("TBD - created by archiving change chg. Update Purpose after archive.");
  });

  test("the already-synced cases are no-ops with a warning", () => {
    const g = goldens.find((x) => x.name === "ok-synced")!;
    const i = inputs(g)[0]!;
    const r = mergeSpec({ cap: i.cap, changeName: g.change, delta: i.delta, main: i.main });
    expect(r.counts).toEqual({ added: 0, modified: 0, removed: 0, renamed: 0 });
    expect(r.warnings.join("\n")).toContain('REMOVED requirement "Gamma" is not in the current spec; treating it as already removed.');
  });

  test("a merge refusal carries the message of OpenSpec 2.2.0", () => {
    for (const name of ["bad-added-exists", "bad-modified-missing", "bad-scenario-loss", "bad-modified-no-spec", "bad-renamed-no-spec"]) {
      const g = goldens.find((x) => x.name === name)!;
      const i = inputs(g)[0]!;
      let message = "";
      try {
        mergeSpec({ cap: i.cap, changeName: g.change, delta: i.delta, main: i.main });
      } catch (e) {
        expect(e).toBeInstanceOf(MergeError);
        message = (e as Error).message;
      }
      expect(message, name).not.toBe("");
      expect(g.output, name).toContain(message);
    }
  });

  test("an unpaired RENAMED line refuses with its line and the missing side", () => {
    const g = goldens.find((x) => x.name === "bad-unpaired-renamed")!;
    const i = inputs(g)[0]!;
    expect(() => mergeSpec({ cap: i.cap, changeName: g.change, delta: i.delta, main: i.main })).toThrow(/RENAMED entry on line \d+ has no matching TO/);
  });

  test("a CRLF main spec keeps its line ending and a new spec is LF", () => {
    const g = goldens.find((x) => x.name === "ok-added")!;
    const i = inputs(g)[0]!;
    const crlf = mergeSpec({ cap: i.cap, changeName: g.change, delta: i.delta, main: i.main!.replace(/\n/g, "\r\n") });
    expect(crlf.rebuilt).toBe(g.specs["cap/spec.md"]!.replace(/\n/g, "\r\n"));
    const fresh = mergeSpec({ cap: "x", changeName: "c", delta: i.delta, main: null });
    expect(fresh.rebuilt).not.toContain("\r");
  });

  test("a Purpose with a comment or a requirement header falls back to the placeholder", () => {
    const delta = "## Purpose\n\n<!-- hidden -->\nA purpose that is long enough to pass the fifty character rule easily.\n\n## ADDED Requirements\n\n### Requirement: A\nThe system SHALL a.\n\n#### Scenario: S\n- **WHEN** a\n- **THEN** b\n";
    const r = mergeSpec({ cap: "x", changeName: "c", delta, main: null });
    expect(r.rebuilt).toContain("TBD - created by archiving change c.");
    expect(r.warnings.join("\n")).toContain("wrote the placeholder Purpose instead");
  });
});
