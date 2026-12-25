// Covers: REQ-CHK-029, SCN-CHK-029-1, SCN-CHK-029-2, SCN-CHK-029-3, SCN-CHK-029-4, SCN-CHK-029-5
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { rmSync } from "node:fs";
import { Project } from "../helpers.ts";
import { agreeingReport, shim } from "../gate/shim.ts";

// `next` stops at the proposal for the owner. The branch goes to CI then, so the gate must be green there.

let p: Project;
const C = "002-ids";
const DIR = `openspec/changes/${C}`;
const NO_DELTA = "Change must have at least one delta";

beforeEach(() => {
  p = new Project();
  p.write(`${DIR}/.openspec.yaml`, "schema: spec-driven\ncreated: 2026-12-25\n");
  p.write(`${DIR}/proposal.md`, "## Why\n\nA test change.\n");
});
afterEach(() => p.cleanup());

/** the exit code and the output of the three commands that read the validator */
async function runs(): Promise<{ name: string; code: number; out: string }[]> {
  await p.build();
  const out = [];
  for (const args of [["check", "--strict"], ["gate"], ["gate", "--strict"]]) {
    const r = await p.run(...args);
    out.push({ name: args.join(" "), code: r.code, out: r.out + r.err });
  }
  return out;
}

describe("a change with only its proposal", () => {
  test("SCN-CHK-029-1 check and gate accept it, while next waits for the owner", async () => {
    for (const design of [false, true]) {
      if (design) p.write(`${DIR}/design.md`, "# Design\n");
      await p.build();
      expect(JSON.parse((await p.run("next", "--json", "--change", C)).out)).toMatchObject({ state: "plan_stop", human: true });
      for (const r of await runs()) {
        expect(r.code, `design ${design}, ${r.name}: ${r.out}`).toBe(0);
        expect(r.out, `design ${design}, ${r.name}`).not.toContain("invalid-spec");
      }
    }
  });

  test("SCN-CHK-029-2 a task file or a spec file with no delta brings the finding back", async () => {
    for (const [file, text] of [
      ["tasks.md", "# Tasks\n\n## 1. Work\n\n- [ ] 1.1 Work on `src/a.ts`. [REQ-AAA-001] Verify: `test -f tests/a.cases.ts`\n"],
      ["specs/notes/spec.md", "# notes\n"],
    ] as const) {
      p.write(`${DIR}/${file}`, text);
      for (const r of await runs()) {
        expect(r.code, `${file}, ${r.name}`).toBe(1);
        expect(r.out, `${file}, ${r.name}`).toContain(NO_DELTA);
      }
      rmSync(p.path(`${DIR}/${file}`));
    }
  });

  test("SCN-CHK-029-3 a change with no proposal or with another schema keeps the finding", async () => {
    const refused = async (what: string): Promise<void> => {
      for (const r of await runs()) {
        expect(r.code, `${what}, ${r.name}`).toBe(1);
        expect(r.out, `${what}, ${r.name}`).toContain(NO_DELTA);
      }
    };
    p.write(`${DIR}/.openspec.yaml`, "schema: other\ncreated: 2026-12-25\n");
    await refused("another schema");
    p.write(`${DIR}/.openspec.yaml`, "schema: spec-driven\ncreated: 2026-12-25\n");
    rmSync(p.path(`${DIR}/proposal.md`));
    await refused("no proposal");
  });

  test("SCN-CHK-029-4 archive refuses it, and the upstream step keeps the verdict of OpenSpec", async () => {
    const before = p.snapshot();
    const a = await p.run("archive", C, "-y");
    expect(a.code).toBe(1);
    expect(a.out + a.err).toContain(NO_DELTA);
    expect(p.snapshot()).toEqual(before);
    p.write("spec-ctx.toml", `[gate]\nopenspec = "${shim(p, "refuses", { exit: 1, report: agreeingReport(p, true) }).path}"\n`);
    const g = await p.run("gate", "--strict");
    expect(g.code).toBe(1);
    expect(g.out).toContain(`validate: ok (strict)\nupstream: fail\nchange/${C}\n`);
    expect(g.out).not.toContain("differs from native");
  });

  test("SCN-CHK-029-5 another fault of the same change still prints, without the missing delta", async () => {
    p.append(`${DIR}/.openspec.yaml`, "surprise: 1\n");
    await p.build();
    const r = await p.run("check", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain("surprise");
    expect(r.out).not.toContain(NO_DELTA);
  });
});
