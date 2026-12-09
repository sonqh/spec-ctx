// Covers: REQ-QRY-035, SCN-QRY-035-1, SCN-QRY-035-2, SCN-QRY-035-3, SCN-QRY-035-4
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

const POINT = "to search by words, run: ";
let p: Project;
let o: Project;
beforeAll(async () => {
  p = new Project();
  await p.build();
  o = new Project();
  o.write("spec-ctx.toml", '[cli]\nrun = "npx spec-ctx"\n');
  await o.build();
});
afterAll(() => {
  p.cleanup();
  o.cleanup();
});

describe("REQ-QRY-035 free text in context", () => {
  test("SCN-QRY-035-1 one quoted text exits 2 with the pointer on stderr and nothing on stdout", async () => {
    const r = await p.run("context", "how does login work");
    expect(r.code).toBe(2);
    expect(r.out).toBe("");
    expect(r.err).toBe(`no such file: how does login work\n${POINT}specctx query how does login work\n`);
  });

  test("SCN-QRY-035-1 a word with neither a slash nor a dot gets the pointer", async () => {
    const r = await p.run("context", "lockfile");
    expect(r.code).toBe(2);
    expect(r.out).toBe("");
    expect(r.err).toBe(`no such file: lockfile\n${POINT}specctx query lockfile\n`);
  });

  test("SCN-QRY-035-1 the pointer uses the [cli] run prefix", async () => {
    const r = await o.run("context", "how does login work");
    expect(r.code).toBe(2);
    expect(r.err).toContain(`${POINT}npx spec-ctx query how does login work\n`);
  });

  test("SCN-QRY-035-2 several words give the usage error with the pointer, two IDs give it without", async () => {
    const r = await p.run("context", "how", "does", "login", "work");
    expect(r.code).toBe(2);
    expect(r.out).toBe("");
    expect(r.err).toBe(`specctx: context takes one task, ID, path, or change\n${POINT}specctx query how does login work\n`);
    const two = await p.run("context", "REQ-AAA-001", "REQ-AAA-002");
    expect(two.code).toBe(2);
    expect(two.err).toBe("specctx: context takes one task, ID, path, or change\n");
  });

  test("SCN-QRY-035-3 a missing file and an unknown ID get no pointer", async () => {
    const f = await p.run("context", "src/missing.ts");
    expect(f.code).toBe(2);
    expect(f.err).toContain("no such file: src/missing.ts");
    expect(f.err).not.toContain(POINT);
    const u = await p.run("context", "REQ-NOPE-001");
    expect(u.code).toBe(2);
    expect(u.err).toContain("unknown id");
    expect(u.err).not.toContain(POINT);
  });

  test("SCN-QRY-035-4 the words are shell-quoted", async () => {
    const r = await p.run("context", "don't use $HOME");
    expect(r.code).toBe(2);
    expect(r.err).toContain(`${POINT}specctx query 'don'\\''t' use '$HOME'\n`);
  });
});
