// Covers: REQ-DIST-016, REQ-DIST-002, SCN-DIST-016-2
import { afterEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync } from "node:fs";
import { join } from "node:path";
import { cleanEnv, Project, REPO } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const CLI = join(REPO, "dist/cli.js");
// A recording npx. Any call writes a file. init must not call it, with or without the two variables.
const fake = (file: string): string => `#!/bin/sh\necho "$@" > "${file}"\nexit 1\n`;

describe("init under a nested npx", () => {
  test("SCN-DIST-016-2 init starts no npx under the two variables", () => {
    p = new Project(null);
    p.write("bin/npx", fake(p.path("bin/ran.txt")));
    chmodSync(p.path("bin/npx"), 0o755);
    const r = spawnSync(process.execPath, [CLI, "init", "--root", p.root], {
      encoding: "utf8",
      env: cleanEnv({
        npm_config_package: "@fission-ai/openspec@1.0.0",
        npm_config_call: "specctx init",
        PATH: `${p.path("bin")}:${process.env.PATH ?? ""}`,
        HOME: p.root,
      }),
    });
    expect(r.status, r.stdout).toBe(0);
    expect(existsSync(p.path("bin/ran.txt"))).toBe(false);
    expect(r.stdout).not.toContain("note:");
  });
});
