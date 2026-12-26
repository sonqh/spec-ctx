// Covers: REQ-QRY-042
import { afterEach, describe, expect, test } from "vitest";
import { INDEX_FILES, NO_ID_FIXTURE, Project } from "../helpers.ts";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

const ok = async (...args: string[]): Promise<string> => {
  const r = await p!.run(...args);
  expect(r.code, r.err).toBe(0);
  return r.out;
};
/** The first two columns and the last one of each `related` line. */
const rows = (out: string): string[] => out.trimEnd().split("\n").map((l) => l.split("  ")).map((c) => `${c[1]} ${c.at(-1)}`);
const files = (): Map<string, string> => {
  const s = p!.snapshot();
  for (const f of INDEX_FILES) s.delete(f);
  return s;
};
const req = (title: string, text = "It SHALL hold."): string => `### Requirement: ${title}\n${text}\n\n#### Scenario: Case\n- **WHEN** a\n- **THEN** b\n`;

describe("lookups in a project with no ID", () => {
  test("SCN-QRY-042-1 context prints each requirement of the delta by its name and changes no file", async () => {
    p = new Project(NO_ID_FIXTURE);
    const before = files();
    const b = JSON.parse(await ok("context", "add-mfa/1.1", "--json"));
    expect(b.blocks.filter((x: any) => x.reason === "delta in change of add-mfa/1.1").map((x: any) => x.id).sort())
      .toEqual(["user-auth#second-factor", "user-auth#session-timeout", "user-auth#trusted-device"]);
    for (const s of ["#### Scenario: Valid code", "#### Scenario: Idle session", "#### Scenario: Trusted device skips the prompt"]) expect(b.text).toContain(s);
    // a name has no evidence state, and the task keeps its own
    expect(b.blocks.filter((x: any) => x.id.includes("#")).map((x: any) => x.evidence)).toEqual([null, null, null, null, null]);
    // the delta renames this one, so the main spec still has the old title
    expect(b.blocks.find((x: any) => x.id === "user-auth#remember-device")).toMatchObject({ file: "openspec/specs/user-auth/spec.md", reason: "delta of add-mfa" });
    expect(b.text).not.toContain("unverified");
    expect(b.blocks[0]).toMatchObject({ id: "add-mfa/1.1", evidence: "no evidence" });
    expect(await ok("task", "start", "add-mfa/1.3")).toContain("-- user-auth#second-factor | ");
    const after = files();
    after.delete(".ctx/current.json");
    expect(after).toEqual(before);
  });

  test("SCN-QRY-042-2 the name that query prints works in bundle and related, and an unknown name exits 2", async () => {
    p = new Project(NO_ID_FIXTURE);
    const name = (await ok("query", "timeout")).split("  ")[0]!;
    expect(name).toBe("user-auth#session-timeout");
    expect(await ok("bundle", name)).toContain(`-- ${name} | openspec/changes/add-mfa/specs/user-auth/spec.md:23 | modified | requested | declared\n### Requirement: Session timeout\n`);
    expect(await ok("bundle", name, "--block")).toBe("### Requirement: Session timeout\nThe system SHALL end a session after 15 minutes without activity.\n\n#### Scenario: Idle session\n- **WHEN** a user is idle for 15 minutes\n- **THEN** the session ends\n");
    expect(rows(await ok("related", name))).toEqual([`${name} main version of ${name}`, `cap/user-auth capability of ${name}`]);
    for (const cmd of ["bundle", "context", "related"]) {
      const r = await p.run(cmd, "user-auth#no-such-title");
      expect([r.code, r.out], cmd).toEqual([2, ""]);
      expect(r.err, cmd).toContain("unknown id");
    }
  });

  test("SCN-QRY-042-3 a nested capability", async () => {
    p = new Project(null);
    p.write("openspec/specs/core/auth/spec.md", `# auth\n\n${req("Password login")}\n${req("Lockout")}`);
    p.write("openspec/changes/add-mfa/specs/core/auth/spec.md", `## ADDED Requirements\n\n${req("Second factor")}\n## MODIFIED Requirements\n\n${req("Lockout", "It SHALL hold longer.")}`);
    p.write("openspec/changes/add-mfa/tasks.md", "# Tasks\n\n- [ ] 1.1 Ask for the code\n");
    const out = await ok("context", "add-mfa/1.1");
    expect(out).toContain("-- core/auth#second-factor | openspec/changes/add-mfa/specs/core/auth/spec.md:3 | active | delta in change of add-mfa/1.1 | structural\n");
    expect(out).toContain("It SHALL hold longer.");
    expect(rows(await ok("related", "cap/core/auth"))).toEqual([
      "core/auth#lockout requirement in cap/core/auth", "core/auth#lockout main version of core/auth#lockout",
      "core/auth#password-login requirement in cap/core/auth", "core/auth#second-factor requirement in cap/core/auth",
    ]);
    expect((await p.run("related", "cap/core/none")).err).toBe("unknown id cap/core/none\n");
  });

  test("SCN-QRY-042-4 a task of an archived change gets the main requirement of its delta header", async () => {
    for (const [dir, eol] of [["openspec", "\n"], ["openspec", "\r\n"], ["work", "\n"]] as const) {
      p = new Project(null);
      if (dir === "work") p.write("spec-ctx.toml", '[scan]\nspecs = ["work/specs/**/spec.md"]\nchanges = ["work/changes/**/*.md"]\n');
      const write = (path: string, text: string): void => p!.write(`${dir}/${path}`, text.replaceAll("\n", eol));
      write("specs/core/auth/spec.md", `# auth\n\n${req("Password login")}\n${req("Lockout")}`);
      write("changes/archive/2026-01-02-add-lockout/specs/core/auth/spec.md", `## ADDED Requirements\n\n${req("Lockout", "The first text.")}`);
      write("changes/archive/2026-01-02-add-lockout/tasks.md", "# Tasks\n\n- [x] 1.1 Count the bad passwords\n");
      const b = JSON.parse(await ok("context", "add-lockout/1.1", "--json"));
      expect(b.blocks.map((x: any) => [x.id, x.file, x.reason]), JSON.stringify([dir, eol])).toEqual([
        ["add-lockout/1.1", `${dir}/changes/archive/2026-01-02-add-lockout/tasks.md`, "requested"],
        ["core/auth#lockout", `${dir}/specs/core/auth/spec.md`, "delta of add-lockout"],
      ]);
      expect(b.text).not.toContain("The first text.");
      p.cleanup();
    }
  });

  test("SCN-QRY-042-5 check reports each header, and check, stats, status, next, and impact print no name", async () => {
    p = new Project(NO_ID_FIXTURE);
    p.write("src/login.ts", "// the login form\n");
    const check = await p.run("check");
    expect(check.code).toBe(1);
    const specs = ["specs/user-auth", "specs/profile-schema", "changes/add-mfa/specs/user-auth"].map((d) => p!.read(`openspec/${d}/spec.md`)).join("\n");
    expect(check.out.match(/ {2}missing-id {2}/g)).toHaveLength(specs.match(/^#{3,4} (?:Requirement|Scenario):/gm)!.length);
    for (const args of [["check"], ["check", "--strict"], ["stats"], ["status"], ["next"], ["impact", "src/login.ts"]]) {
      for (const json of [[], ["--json"]]) expect((await p.run(...args, ...json)).out, args.join(" ")).not.toContain("user-auth#");
    }
  });
});
