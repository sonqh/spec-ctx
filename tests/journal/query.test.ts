// Covers: REQ-JRN-009, REQ-JRN-010, REQ-JRN-011, REQ-JRN-012, REQ-JRN-015
import { describe, expect, test } from "vitest";
import { journalLine, MAX_LINE } from "../../src/journal/journal.ts";
import type { JournalSink } from "../../src/journal/note.ts";
import { buildAsk, buildQuery, fitQuery, safeNote } from "../../src/journal/query.ts";
import type { Entry } from "../../src/index/types.ts";

function map(spec: Record<string, string>): Map<string, Entry> {
  const m = new Map<string, Entry>();
  for (const [id, kind] of Object.entries(spec)) m.set(id, { id, kind } as unknown as Entry);
  return m;
}
const RUN = { exit: 0, ms: 5, version: "9.9.9", at: "2026-12-10T10:00:00.000Z" };
const sink = (query?: JournalSink["query"]): JournalSink => ({ root: "/x", cmd: "context", signals: new Set(), query });
const blocks = (...ids: string[]) => ids.map((id) => ({ id }));

describe("query builder", () => {
  test("SCN-JRN-009-1 two bodies and one omitted card", () => {
    const ids = map({ "REQ-AAA-001": "req", "REQ-AAA-002": "req", "REQ-AAA-003": "req" });
    const q = buildQuery(ids, ["REQ-AAA-001"], { body_omitted: ["REQ-AAA-003"], blocks: blocks("REQ-AAA-001", "REQ-AAA-002", "REQ-AAA-003") });
    expect(q.ask).toEqual(["REQ-AAA-001"]);
    expect(q.omit).toEqual(["REQ-AAA-003"]);
    expect(q.n).toEqual({ ask: 1, body: 2, omit: 1 });
    expect("body" in q).toBe(false);
    expect(JSON.parse(journalLine(sink(q), RUN)).q.n).toEqual({ ask: 1, body: 2, omit: 1 });
  });

  test("SCN-JRN-010-1 200 omitted IDs give a line under 4096 characters", () => {
    const spec: Record<string, string> = {};
    const omit: string[] = [];
    for (let i = 0; i < 200; i++) {
      const id = `REQ-AAA-${String(i).padStart(3, "0")}`;
      spec[id] = "req";
      omit.push(id);
    }
    const q = buildQuery(map(spec), ["REQ-AAA-000"], { body_omitted: omit, blocks: blocks(...omit) });
    const line = journalLine(sink(q), RUN);
    expect(line.length).toBeLessThan(MAX_LINE);
    const r = JSON.parse(line);
    expect(r.q.cut).toBe(true);
    expect(r.q.n.omit).toBe(200);
    expect(r.q.omit.length).toBe(48);
  });

  test("SCN-JRN-010-2 the writer drops omit first, then ask", () => {
    const long = (i: number) => `REQ-${"A".repeat(70)}-${String(i).padStart(3, "0")}`;
    const ask = Array.from({ length: 32 }, (_, i) => long(i));
    const omit = Array.from({ length: 48 }, (_, i) => long(100 + i));
    const fits = (q: { ask: string[]; omit?: string[] }) => JSON.stringify(q).length < 3000;
    const q = { ask, omit, n: { ask: 32, body: 0, omit: 48 } };
    const out = fitQuery(q, fits);
    expect(out.omit).toBeUndefined();
    expect(out.ask.length).toBe(32);
    expect(out.cut).toBe(true);
    const out2 = fitQuery(q, () => false);
    expect(out2.ask).toEqual([]);
    expect(out2.n).toEqual(q.n);
    // through the line writer: both lists at their limits are over 4096 characters
    const full = journalLine(sink(q), RUN);
    expect(full.length).toBeLessThan(MAX_LINE);
    const r = JSON.parse(full).q;
    expect(r.omit).toBeUndefined();
    expect(r.cut).toBe(true);
    expect(r.n.omit).toBe(48);
  });

  test("SCN-JRN-011-1 code, test, and path stay out of the lists, and the counts keep them", () => {
    const ids = map({ "REQ-AAA-001": "req", "src/a.ts": "code", "tests/a.test.ts": "test" });
    const q = buildQuery(ids, ["src/a.ts"], { body_omitted: ["tests/a.test.ts", "REQ-AAA-001"], blocks: blocks("REQ-AAA-001", "src/a.ts", "tests/a.test.ts") });
    expect(q.ask).toEqual([]);
    expect(q.omit).toEqual(["REQ-AAA-001"]);
    expect(q.n).toEqual({ ask: 1, body: 1, omit: 2 });
    expect(JSON.stringify(q)).not.toContain("src/");
    expect(JSON.stringify(q)).not.toContain("tests/");
  });

  test("SCN-JRN-011-2 every list item is a req, scn, or adr ID", () => {
    const ids = map({ "REQ-AAA-001": "req", "SCN-AAA-001-1": "scn", "ADR-001": "adr", "t/1.1": "task", "t/D1": "decision", "f.ts": "code" });
    const all = Object.keys(Object.fromEntries(ids));
    const q = buildQuery(ids, [...all, "free text query"], { body_omitted: all, blocks: blocks(...all) });
    for (const id of [...q.ask, ...(q.omit ?? [])]) expect(["req", "scn", "adr"]).toContain(ids.get(id)!.kind);
    expect(q.ask).toEqual(["REQ-AAA-001", "SCN-AAA-001-1", "ADR-001"]);
    expect(JSON.stringify(q)).not.toContain("free text");
  });

  test("SCN-JRN-011-3 a task and a decision of the change add-mfa reach no list", () => {
    const ids = map({ "add-mfa/1.1": "task", "add-mfa/D1": "decision", "REQ-AAA-001": "req" });
    const q = buildQuery(ids, ["add-mfa/1.1"], { body_omitted: ["add-mfa/D1", "REQ-AAA-001"], blocks: blocks("add-mfa/1.1", "add-mfa/D1", "REQ-AAA-001") });
    const line = journalLine(sink(q), RUN);
    expect(line).not.toContain("add-mfa");
    expect(JSON.parse(line).q.n).toEqual({ ask: 1, body: 1, omit: 2 });
  });

  test("SCN-JRN-012-1 the bundle ask has ask and n.ask only", () => {
    const ids = map({ "REQ-AAA-001": "req", "REQ-AAA-002": "req" });
    const q = buildAsk(ids, ["REQ-AAA-001", "REQ-AAA-002", "REQ-AAA-001"]);
    expect(q).toEqual({ ask: ["REQ-AAA-001", "REQ-AAA-002"], n: { ask: 2 } });
    const r = JSON.parse(journalLine(sink(q), RUN)).q;
    expect(Object.keys(r).sort()).toEqual(["ask", "n"]);
  });

  test("a list cut to its limit sets cut", () => {
    const spec: Record<string, string> = {};
    const asked: string[] = [];
    for (let i = 0; i < 40; i++) {
      const id = `REQ-AAA-${String(i).padStart(3, "0")}`;
      spec[id] = "req";
      asked.push(id);
    }
    const q = buildAsk(map(spec), asked);
    expect(q.ask.length).toBe(32);
    expect(q.cut).toBe(true);
    expect(q.n.ask).toBe(40);
  });

  test("a non-zero exit adds no q, and a line with no q stays as it is", () => {
    const q = buildAsk(map({ "REQ-AAA-001": "req" }), ["REQ-AAA-001"]);
    expect(JSON.parse(journalLine(sink(q), { ...RUN, exit: 2 })).q).toBeUndefined();
    expect(journalLine(sink(), RUN)).toBe('{"at":"2026-12-10T10:00:00.000Z","cmd":"context","exit":0,"ms":5,"signals":[],"v":1,"version":"9.9.9"}');
  });

  test("SCN-JRN-015-1 safeNote swallows a throwing builder and leaves the sink with no q", () => {
    const s = sink();
    expect(() => safeNote({ journal: s }, () => { throw new Error("boom"); })).not.toThrow();
    expect(s.query).toBeUndefined();
    expect(() => safeNote({}, () => { throw new Error("boom"); })).not.toThrow();
  });
});
