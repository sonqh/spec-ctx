// Covers: REQ-GOV-022, SCN-GOV-022-1, SCN-GOV-022-3
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

// biome-ignore lint/suspicious/noExplicitAny: a plain .mjs module with no types
const lib: any = await import(join(REPO, "scripts/upstream-lib.mjs"));

describe("upstream-lib", () => {
  test("SCN-GOV-022-1 compare takes its version from --version", () => {
    expect(lib.parseMode(["--compare", "--version", "9.9.9"], {})).toEqual({ mode: "compare", version: "9.9.9" });
    expect(() => lib.parseMode(["--compare"], {})).toThrow(/--version/);
    expect(() => lib.parseMode(["--list", "--version", "1.0.0"], {})).toThrow(/compare only/);
  });

  test("SCN-GOV-022-3 record keeps the pin and refuses the variable", () => {
    expect(lib.parseMode(["--record"], {}).mode).toBe("record");
    let code = 0;
    try {
      lib.parseMode(["--record"], { SPECCTX_UPSTREAM_CMD: "/bin/true" });
    } catch (e) {
      code = (e as { exitCode: number }).exitCode;
    }
    expect(code).toBe(2);
    expect(lib.parseMode(["--list"], { SPECCTX_UPSTREAM_CMD: "/bin/true" }).mode).toBe("list");
  });

  test("SCN-GOV-022-1 the variable replaces the npx call", () => {
    expect(lib.upstreamCmd("9.9.9", { SPECCTX_UPSTREAM_CMD: "node /tmp/fake.mjs --x" })).toEqual({
      cmd: "node", args: ["/tmp/fake.mjs", "--x"], env: { SPECCTX_UPSTREAM_VERSION: "9.9.9" },
    });
    const real = lib.upstreamCmd("2.2.0", {});
    expect(real.cmd).toBe("npx");
    expect(real.args).toContain("@fission-ai/openspec@2.2.0");
  });

  test("SCN-GOV-022-2 report prints a line for each difference and exits 1", () => {
    const out: string[] = [];
    expect(lib.report(["a differs", "b differs"], (l: string) => out.push(l))).toBe(1);
    expect(out).toEqual(["a differs", "b differs"]);
    expect(lib.report([], () => {})).toBe(0);
  });
});
