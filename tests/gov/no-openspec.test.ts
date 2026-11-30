// Covers: REQ-GOV-015, SCN-GOV-015-2
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, Project, REPO } from "../helpers.ts";

const SCRIPT = join(REPO, "scripts/no-openspec.sh");
let p: Project;
afterEach(() => p?.cleanup());

describe("the OpenSpec shim", () => {
  test("SCN-GOV-015-2 selftest proves the shim with its own directories", () => {
    const r = spawnSync("bash", [SCRIPT, "selftest"], { encoding: "utf8", env: cleanEnv({ PATH: process.env.PATH ?? "" }) });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toContain("selftest ok");
  });

  test("SCN-GOV-015-2 a call writes a marker, and assert fails and names it", () => {
    p = new Project(null);
    const dir = p.path("shim");
    const set = spawnSync("bash", [SCRIPT, "setup", dir], { encoding: "utf8" });
    expect(set.status, set.stderr).toBe(0);
    const env = cleanEnv({ PATH: `${dir}/bin:${process.env.PATH ?? ""}` });
    const call = spawnSync("npx", ["-y", "@fission-ai/openspec@latest", "validate"], { encoding: "utf8", env });
    expect(call.status).toBe(127);
    expect(readdirSync(join(dir, "markers")).length).toBe(1);
    const bad = spawnSync("bash", [SCRIPT, "assert", dir], { encoding: "utf8" });
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain("npx -y @fission-ai/openspec@latest validate");
  });

  test("SCN-GOV-015-2 a clean shim passes assert", () => {
    p = new Project(null);
    const dir = p.path("shim");
    spawnSync("bash", [SCRIPT, "setup", dir], { encoding: "utf8" });
    expect(existsSync(join(dir, "bin/openspec"))).toBe(true);
    const ok = spawnSync("bash", [SCRIPT, "assert", dir], { encoding: "utf8" });
    expect(ok.status, ok.stderr).toBe(0);
  });

  test("SCN-GOV-015-2 a second setup keeps a marker that a call wrote before it", () => {
    p = new Project(null);
    const dir = p.path("shim");
    spawnSync("bash", [SCRIPT, "setup", dir], { encoding: "utf8" });
    const env = cleanEnv({ PATH: `${dir}/bin:${process.env.PATH ?? ""}` });
    spawnSync("openspec", ["validate"], { encoding: "utf8", env });
    spawnSync("bash", [SCRIPT, "setup", dir], { encoding: "utf8" });
    expect(readdirSync(join(dir, "markers")).length).toBe(1);
    expect(spawnSync("bash", [SCRIPT, "assert", dir], { encoding: "utf8" }).status).toBe(1);
  });
});
