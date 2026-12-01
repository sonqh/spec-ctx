// Covers: REQ-GOV-024, SCN-GOV-024-1, SCN-GOV-024-2
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, REPO } from "../helpers.ts";

interface FileKeys { source: string; tag: string; keys: string[]; operationKeys?: string[]; operationIds?: string[]; operationIdsSource?: string }
const LIST = JSON.parse(readFileSync(join(REPO, "scripts/upstream-keys.json"), "utf8")) as Record<string, FileKeys | string>;
const CONFIG = LIST["config.yaml"] as FileKeys;
const META = LIST[".openspec.yaml"] as FileKeys;
let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

/** The top level keys of a YAML file, and the keys at the next level under `operations:` entries. A line scan is enough for the files that spec-ctx writes. */
function keysOf(text: string): { top: string[]; ops: string[]; opIds: string[] } {
  const top: string[] = [];
  const opIds: string[] = [];
  const ops: string[] = [];
  let inOps = false;
  for (const line of text.split("\n")) {
    const t = /^([A-Za-z_][\w-]*):/.exec(line);
    if (t) { top.push(t[1] as string); inOps = t[1] === "operations"; continue; }
    const id = /^ {2}([A-Za-z_][\w-]*):/.exec(line);
    if (inOps && id) opIds.push(id[1] as string);
    const o = /^ {4}([A-Za-z_][\w-]*):/.exec(line);
    if (inOps && o) ops.push(o[1] as string);
  }
  return { top, ops, opIds };
}

/** The keys that a file holds and its list does not define. */
function undefinedKeys(text: string, def: FileKeys): string[] {
  const { top, ops, opIds } = keysOf(text);
  return [...top.filter((k) => !def.keys.includes(k)), ...opIds.filter((k) => !(def.operationIds ?? []).includes(k)).map((k) => `operations.${k}`), ...ops.filter((k) => !(def.operationKeys ?? []).includes(k)).map((k) => `operations.*.${k}`)];
}

function write(): { config: string; meta: string } {
  tmp = mkdtempSync(join(tmpdir(), "upstream-keys-"));
  const env = cleanEnv({ PATH: process.env.PATH ?? "" });
  for (const args of [["init", "--all", "--root", tmp], ["new", "change", "chg", "--root", tmp]]) {
    const r = spawnSync("node", [join(REPO, "dist/cli.js"), ...args], { encoding: "utf8", env });
    expect(r.status, r.stdout + r.stderr).toBe(0);
  }
  return { config: readFileSync(join(tmp, "openspec/config.yaml"), "utf8"), meta: readFileSync(join(tmp, "openspec/changes/chg/.openspec.yaml"), "utf8") };
}

describe("upstream key lists", () => {
  test("SCN-GOV-024-1 written keys match the list of their file", () => {
    expect(CONFIG.source).toContain("project-config.ts");
    expect(CONFIG.tag).toBe("v2.2.0");
    expect(META.source).toContain("change-metadata");
    const { config, meta } = write();
    expect(keysOf(config).top).toContain("operations");
    expect(keysOf(config).ops).toContain("guidance");
    expect(keysOf(config).opIds.length).toBeGreaterThan(0);
    expect(CONFIG.operationIds).toEqual(["apply", "archive"]);
    expect(CONFIG.operationIdsSource).toContain("project-config.ts line 8");
    expect(undefinedKeys(config, CONFIG)).toEqual([]);
    expect(undefinedKeys(meta, META)).toEqual([]);
  });

  test("SCN-GOV-024-2 a key that the list lacks is named", () => {
    const { config, meta } = write();
    expect(undefinedKeys(config, { ...CONFIG, keys: CONFIG.keys.filter((k) => k !== "schema") })).toEqual(["schema"]);
    expect(undefinedKeys(meta, { ...META, keys: META.keys.filter((k) => k !== "created") })).toEqual(["created"]);
    expect(undefinedKeys(config, { ...CONFIG, operationKeys: [] })).toContain("operations.*.guidance");
    expect(undefinedKeys(config, { ...CONFIG, operationIds: ["apply"] })).toEqual(["operations.archive"]);
  });
});
