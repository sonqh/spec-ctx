// Covers: REQ-IDX-032
import { mkdirSync, renameSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { loadConfig } from "../../src/config.ts";
import { mtimeMsOf, setMtimeMs } from "../../src/index/clock.ts";
import { scannedOf, scanner, walk } from "../../src/index/scan.ts";
import { COVERS, Project } from "../helpers.ts";

const REBUILT = "index rebuilt";
const CHANGES = "openspec/changes";
let p: Project;
beforeEach(() => {
  p = new Project();
  p.write(`${CHANGES}/old-name/tasks.md`, "## 1. Alpha\n\n- [ ] 1.1 Write the row [REQ-AAA-001] Verify: `test -d openspec`\n");
});
afterEach(() => p.cleanup());

describe("the scan digest", () => {
  test("SCN-IDX-032-1 a renamed change folder, and then its move into the archive, give a new index", async () => {
    await p.build();
    expect((await p.run("context", "old-name/1.1")).err).not.toContain(REBUILT);
    // a rename keeps the mtime of each file, and so the count and the newest mtime of the walk
    renameSync(p.path(`${CHANGES}/old-name`), p.path(`${CHANGES}/new-name`));
    const renamed = await p.run("context", "new-name/1.1");
    expect(renamed.err).toContain(REBUILT);
    expect(renamed.code, renamed.err).toBe(0);
    expect(renamed.out).toContain(`-- new-name/1.1 | ${CHANGES}/new-name/tasks.md:3 |`);
    const old = await p.run("context", "old-name/1.1");
    expect(old.code, old.err).toBe(2);
    expect(old.err).toContain("unknown id(s): old-name/1.1");

    mkdirSync(p.path(`${CHANGES}/archive`), { recursive: true });
    renameSync(p.path(`${CHANGES}/new-name`), p.path(`${CHANGES}/archive/2026-01-01-new-name`));
    const moved = await p.run("context", "new-name/1.1");
    expect(moved.err).toContain(REBUILT);
    expect(moved.code, moved.err).toBe(0);
    expect(moved.out).toContain(`${CHANGES}/archive/2026-01-01-new-name/tasks.md:3 |`);
  });

  test("SCN-IDX-032-2 an edit of [scan] tests that names a file of src/ gives a new index", async () => {
    p.write("src/row.spec.ts", `// ${COVERS}REQ-AAA-001\n`);
    await p.build();
    expect((await p.run("related", "REQ-AAA-001")).out).not.toContain("src/row.spec.ts");
    p.write("spec-ctx.toml", `[scan]\ntests = ["tests/**", "src/**/*.spec.ts"]\n`);
    const r = await p.run("related", "REQ-AAA-001");
    expect(r.err).toContain(REBUILT);
    expect(r.out).toContain("test  src/row.spec.ts:1");
    expect((await p.run("related", "REQ-AAA-001")).err).not.toContain(REBUILT);
  });

  test("REQ-IDX-032 the task pattern is a part of the digest, and a second walk gives the same one", () => {
    const cfg = loadConfig(p.root);
    const files = walk(scanner(p.root, cfg));
    const { digest } = scannedOf(p.root, cfg, files);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(scannedOf(p.root, cfg, walk(scanner(p.root, cfg))).digest).toBe(digest);
    expect(scannedOf(p.root, { ...cfg, ids: { ...cfg.ids, task_pattern: "T\\d+" } }, files).digest).not.toBe(digest);
  });

  test("SCN-IDX-032-3 an index with no digest rebuilds once", async () => {
    const { scanned, ...rest } = await p.build();
    const at = mtimeMsOf(p.path(".ctx/index.json"))!;
    p.write(".ctx/index.json", JSON.stringify({ ...rest, scanned: { count: scanned.count, newest_mtime_ms: scanned.newest_mtime_ms } }));
    setMtimeMs(p.path(".ctx/index.json"), at);
    expect((await p.run("query", "x")).err).toContain(REBUILT);
    expect((await p.run("query", "x")).err).not.toContain(REBUILT);
  });
});
