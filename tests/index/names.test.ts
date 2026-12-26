// Covers: REQ-IDX-029
import { afterEach, describe, expect, test } from "vitest";
import { nameOf } from "../../src/index/names.ts";
import { NO_ID_FIXTURE, Project } from "../helpers.ts";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

const spec = (...titles: string[]): string => `# spec\n\n## Requirements\n\n${titles.map((t) => `### Requirement: ${t}\nThe system SHALL do ${t}.\n\n#### Scenario: Case\n- **WHEN** a\n- **THEN** b\n`).join("\n")}`;
const byId = (list: any[], id: string): any[] => (list ?? []).filter((e) => e.id === id);

describe("names of requirements with no ID", () => {
  test("SCN-IDX-029-1 a header with no ID gets a record in names, and none in entries", async () => {
    p = new Project(NO_ID_FIXTURE);
    const idx = await p.build();
    const [e] = byId(idx.names, "user-auth#password-login");
    expect(e).toMatchObject({ kind: "req", named: true, file: "openspec/specs/user-auth/spec.md", line: 15, title: "Password login", change: "main", status: "active", canonical: true, refs: [] });
    expect(e.text).toContain("password");
    expect(e.text).toContain("**when**");
    expect(idx.entries.filter((x: any) => x.id.includes("#") || x.named)).toEqual([]);
    expect(idx.names.map((x: any) => x.id)).toEqual([...idx.names.map((x: any) => x.id)].sort());
  });

  test("SCN-IDX-029-2 a nested folder and long titles that start alike", async () => {
    p = new Project(null);
    const a = "The scan pack builds the bundle on a local branch and never pushes it";
    const b = "The scan pack builds the bundle on a local branch and says what comes next";
    expect(a.slice(0, 50)).toBe(b.slice(0, 50));
    p.write("openspec/specs/core/auth/spec.md", spec(a, b));
    const idx = await p.build();
    const ids = idx.names.map((x: any) => x.id);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
    for (const id of ids) {
      expect(id).toMatch(/^core\/auth#the-scan-pack-builds-the-bundle-on-a~[0-9a-f]{4}$/);
      expect([...id.split("#")[1].split("~")[0]].length).toBeLessThanOrEqual(40);
    }
    expect(byId(idx.entries, "cap/core/auth")).toHaveLength(1);
  });

  test("SCN-IDX-029-1 a capability folder called archive holds current specs", async () => {
    p = new Project(null);
    p.write("openspec/specs/archive/spec.md", spec("Keep old files"));
    p.write("openspec/specs/core/archive/spec.md", spec("Keep old files", "REQ-AR-001 Drop old files"));
    const idx = await p.build();
    expect(idx.names.map((e: any) => [e.id, e.status])).toEqual([["archive#keep-old-files", "active"], ["core/archive#keep-old-files", "active"]]);
    expect(byId(idx.entries, "REQ-AR-001").map((e) => e.status)).toEqual(["active"]);
  });

  test("SCN-IDX-029-2 titles that differ only in signs get two names, and markup or case makes no new title", async () => {
    p = new Project(null);
    p.write("openspec/specs/math/spec.md", spec("Support C", "Support `Go`"));
    p.write("openspec/changes/more/specs/math/spec.md", "## ADDED Requirements\n\n### Requirement: Support C++\nIt SHALL hold.\n\n## MODIFIED Requirements\n\n### Requirement: Support go\nIt SHALL hold.\n");
    const names: any[] = (await p.build()).names;
    const c = names.filter((e) => e.title.startsWith("Support C"));
    expect(c.map((e) => e.title).sort()).toEqual(["Support C", "Support C++"]);
    expect(c.every((e) => e.canonical)).toBe(true);
    for (const e of c) expect(e.id).toMatch(/^math#support-c~[0-9a-f]{4}$/);
    expect(c[0].id).not.toBe(c[1].id);
    expect(byId(names, "math#support-go").map((e) => e.change).sort()).toEqual(["main", "more"]);
  });

  test("SCN-IDX-029-3 the pending copy and the main copy share one name, and the change wins", async () => {
    p = new Project(NO_ID_FIXTURE);
    const idx = await p.build();
    const copies = byId(idx.names, "user-auth#session-timeout");
    expect(copies.map((e) => [e.change, e.status, e.canonical]).sort()).toEqual([["add-mfa", "modified", true], ["main", "active", false]]);
    expect(byId(idx.names, "user-auth#second-factor").map((e) => e.status)).toEqual(["active"]);
  });

  test("SCN-IDX-029-3 a removed requirement is never canonical", async () => {
    p = new Project(null);
    p.write("openspec/specs/thing/spec.md", spec("Old rule"));
    p.write("openspec/changes/drop/specs/thing/spec.md", "## REMOVED Requirements\n\n### Requirement: Old rule\n**Reason**: gone\n");
    const copies = byId((await p.build()).names, "thing#old-rule");
    expect(copies.map((e) => [e.change, e.status, e.canonical]).sort()).toEqual([["drop", "removed", false], ["main", "active", true]]);
  });

  test("SCN-IDX-029-4 an ID, an archived header, and a file outside a capability give no name", async () => {
    p = new Project(null);
    p.write("openspec/specs/thing/spec.md", spec("REQ-TH-001 Thing", "[REQ-TH-002] More"));
    p.write("openspec/changes/archive/2026-01-01-old/specs/thing/spec.md", "## ADDED Requirements\n\n### Requirement: Old header\nIt SHALL hold.\n");
    p.write("openspec/changes/new/design.md", "# Design\n\n### Requirement: Quoted header\n");
    p.write("openspec/changes/new/specs/notes.md", "### Requirement: No folder\n");
    const idx = await p.build();
    expect(idx).not.toHaveProperty("names");
    expect(byId(idx.entries, "REQ-TH-001")).toHaveLength(1);
  });

  test("REQ-IDX-029 the parts of a name", () => {
    const f = "openspec/specs/user-auth/spec.md";
    expect(nameOf(f, "Session timeout")).toBe("user-auth#session-timeout");
    expect(nameOf(f, "`login` SHALL refuse a bad  password!")).toBe("user-auth#login-shall-refuse-a-bad-password");
    // 40 characters stay whole, 41 do not
    expect(nameOf(f, "a".repeat(40))).toBe(`user-auth#${"a".repeat(40)}`);
    expect(nameOf(f, "a".repeat(41))).toMatch(/^user-auth#a{40}~[0-9a-f]{4}$/);
    // a word that ends at the limit stays whole
    expect(nameOf(f, `${"a".repeat(38)} b cc`)).toMatch(/^user-auth#a{38}-b~[0-9a-f]{4}$/);
    expect(nameOf(f, "Thời gian phiên")).toBe("user-auth#thời-gian-phiên");
    expect(nameOf(f, "セッションの期限")).toBe("user-auth#セッションの期限");
    // one title in two Unicode forms gives one name
    expect(nameOf(f, "Café".normalize("NFD"))).toBe(nameOf(f, "Café".normalize("NFC")));
    expect(nameOf(f, "!!!")).toBeNull();
    expect(nameOf("openspec/specs/spec.md", "Title")).toBeNull();
    expect(nameOf("openspec/changes/specs/specs/auth/spec.md", "Title")).toBe("auth#title");
  });
});
