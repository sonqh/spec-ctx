// Covers: REQ-QRY-031, REQ-QRY-032, SCN-QRY-031-1, SCN-QRY-031-2, SCN-QRY-031-3, SCN-QRY-032-1, SCN-QRY-032-2, SCN-QRY-032-3, SCN-QRY-032-4
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

const TOML = `[scan]
specs = ["docs/spec/**/*.md"]
changes = ["openspec/changes/**/*.md"]
decisions = ["decisions/*.md", "bugs/*.md"]
code = ["src/**"]
tests = ["tests/**"]

[[ids.kind]]
name = "fr"
pattern = 'FR-\\d{3}'
site = "heading"
level = 3
files = ["docs/spec/fr.md"]

[[ids.kind]]
name = "amendment"
pattern = 'AMD-\\d{3}'
site = "heading"
level = 2
files = ["docs/spec/amd.md"]

[[ids.kind]]
name = "bug"
pattern = 'BUG-\\d{4}'
site = "title"
files = ["bugs/*.md"]
`;
const FR = [
  "# FR", "", "### FR-001 Export", "STALEFR1 the export writes no header.", "",
  "### FR-004 Share", "STALEFR4 a link opens a report.", "",
  "### FR-005 Share by token", "TOKEN5 a token opens a report.", "",
  "Supersedes: FR-004", "",
].join("\n");
const AMD = [
  "# Amendments", "",
  "## AMD-002 Header", "OLDAMD2 the export writes a header.", "", "Amends: FR-001", "",
  "## AMD-003 Quote", "OLDAMD3 the export quotes each cell.", "", "Amends: FR-001", "",
  "## AMD-005 Header and type", "NEWAMD5 the export writes a header and a type row.", "", "Amends: AMD-002", "",
].join("\n");
let p: Project;
afterEach(() => p?.cleanup());

function repo(fr = FR, amd = AMD): Project {
  p = new Project(null);
  p.write("spec-ctx.toml", TOML);
  p.write("docs/spec/fr.md", fr);
  p.write("docs/spec/amd.md", amd);
  p.write("bugs/BUG-0001.md", "# BUG-0001 Lost row\nThe export loses a row.\n\nRefs: AMD-002, FR-004\n");
  return p;
}
const STALE = ["STALEFR1", "STALEFR4", "OLDAMD2", "OLDAMD3"];

describe("current text on a card", () => {
  test("SCN-QRY-031-1 an amended entry prints the text of the latest amendment at any depth", async () => {
    repo();
    const r = await p.run("context", "FR-001");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/^-- FR-001 \| docs\/spec\/fr\.md:3 \| active \| requested \| [^\n]*\| current: AMD-005$/m);
    expect(r.out).toContain("NEWAMD5");
    for (const s of STALE) expect(r.out).not.toContain(s);
  });

  test("SCN-QRY-031-2 the body prints once", async () => {
    repo();
    const r = await p.run("context", "FR-001");
    expect(r.out.split("NEWAMD5").length - 1).toBe(1);
    expect(r.out).toMatch(/^-- AMD-005 \| /m);
    // the card that holds the body is the first one. The other card prints its head only.
    const r2 = await p.run("bundle", "AMD-005", "FR-001");
    expect(r2.out.split("NEWAMD5").length - 1).toBe(1);
    expect(r2.out).toMatch(/^-- AMD-005 \| [^\n]*\n### |^-- AMD-005 \| [^\n]*\n## AMD-005/m);
    expect(r2.out.trimEnd().split("\n").pop()).toMatch(/^-- FR-001 \| .*current: AMD-005$/);
  });

  test("SCN-QRY-031-3 the JSON block names the current entry", async () => {
    repo();
    const r = await p.run("context", "FR-001", "--json");
    const blocks = JSON.parse(r.out).blocks as { id: string; current?: string }[];
    expect(blocks.find((b) => b.id === "FR-001")?.current).toBe("AMD-005");
    expect(blocks.find((b) => b.id === "AMD-005")?.current).toBeUndefined();
  });

  test("SCN-QRY-032-3 a requested stale ID prints with the label and the successor text", async () => {
    repo();
    const r = await p.run("bundle", "FR-004");
    expect(r.out).toMatch(/^-- FR-004 \| [^\n]*\| current: FR-005$/m);
    expect(r.out).toContain("TOKEN5");
    expect(r.out).not.toContain("STALEFR4");
  });
});

describe("stale entries in a walk and in query", () => {
  test("SCN-QRY-032-1 related lists the current ID in place of a stale one", async () => {
    repo();
    const r = await p.run("related", "BUG-0001");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/^\w+\s+AMD-005 /m);
    expect(r.out).toMatch(/^\w+\s+FR-005 /m);
    expect(r.out).not.toMatch(/^\w+\s+AMD-002 /m);
    expect(r.out).not.toMatch(/^\w+\s+FR-004 /m);
    // the same with --all
    const a = await p.run("related", "BUG-0001", "--all");
    expect(a.out).not.toMatch(/^\w+\s+AMD-002 /m);
  });

  test("a bundle of a bug holds the current text and no stale text", async () => {
    repo();
    const r = await p.run("bundle", "BUG-0001");
    expect(r.out).toContain("NEWAMD5");
    expect(r.out).toContain("TOKEN5");
    for (const s of STALE) expect(r.out).not.toContain(s);
  });

  test("SCN-QRY-032-2 query keeps a stale entry and labels it", async () => {
    repo();
    const r = await p.run("query", "export");
    expect(r.out).toMatch(/^FR-001 .*current: AMD-005$/m);
    expect(r.out).toMatch(/^AMD-002 .*current: AMD-005$/m);
    expect(r.out).not.toMatch(/^AMD-005 .*current:/m);
    const s = await p.run("query", "share", "--kind", "fr");
    expect(s.out).toMatch(/^FR-004 .*current: FR-005$/m);
  });

  test("SCN-QRY-032-4 an edge reads from the side of the listed entry", async () => {
    repo("# FR\n\n### FR-001 Export\nText.\n", "# A\n\n## AMD-001 Header\nNew.\n\nAmends: FR-001\n");
    const fr = await p.run("related", "FR-001");
    expect(fr.out).toMatch(/^\w+\s+AMD-001 .*amends FR-001/m);
    const amd = await p.run("related", "AMD-001");
    expect(amd.out).toMatch(/^\w+\s+FR-001 .*amended by AMD-001/m);
    expect(fr.out + amd.out).not.toMatch(/ref (from|to)/);
  });
});
