// Covers: REQ-IDX-020, SCN-IDX-020-1, SCN-IDX-020-2, SCN-IDX-020-3, SCN-IDX-020-4, SCN-IDX-020-5
import { describe, expect, test } from "vitest";
import { amendMaps, cmpOrder, numberOf, prefixOf } from "../../src/index/amend.ts";
import type { Entry } from "../../src/index/types.ts";

function e(id: string, o: Partial<Entry> = {}): Entry {
  return { id, kind: "fr", file: "f.md", line: 1, title: "", text: "", change: "main", status: "active", canonical: true, refs: [], ...o };
}
const cur = (es: Entry[]) => Object.fromEntries(amendMaps(es).current);

describe("current entry of an ID", () => {
  test("order key is the number, then the ID text", () => {
    expect(numberOf("AMD-012")).toBe(12);
    expect(prefixOf("AMD-012")).toBe("AMD-");
    expect(numberOf("SCN-QRY-031-4")).toBe(4);
    expect(cmpOrder("AMD-009", "AMD-010")).toBeLessThan(0);
    expect(cmpOrder("AMD-002", "PATCH-002")).toBeLessThan(0);
  });

  test("SCN-IDX-020-1 amended twice", () => {
    const es = [e("FR-001"), e("AMD-001", { amends: ["FR-001"] }), e("AMD-002", { amends: ["FR-001"] })];
    const m = amendMaps(es);
    expect(Object.fromEntries(m.current)).toEqual({ "FR-001": "AMD-002", "AMD-001": "AMD-002" });
    expect([...m.stale]).toEqual(["AMD-001"]);
  });

  test("SCN-IDX-020-2 chain", () => {
    const es = [e("FR-001"), e("AMD-001", { amends: ["FR-001"] }), e("AMD-002", { amends: ["AMD-001"] })];
    expect(cur(es)).toEqual({ "FR-001": "AMD-002", "AMD-001": "AMD-002" });
  });

  test("SCN-IDX-020-3 superseded, and the successor amended", () => {
    const es = [e("FR-004"), e("FR-005", { supersedes: ["FR-004"] }), e("AMD-003", { amends: ["FR-005"] })];
    const m = amendMaps(es);
    expect(m.current.get("FR-004")).toBe("AMD-003");
    expect(m.current.get("FR-005")).toBe("AMD-003");
    expect(m.stale.has("FR-004")).toBe(true);
    expect(m.stale.has("FR-005")).toBe(false);
  });

  test("SCN-IDX-020-4 an archived edge counts for nothing", () => {
    const es = [e("FR-001"), e("AMD-001", { amends: ["FR-001"], status: "archived" }), e("AMD-002", { amends: ["FR-001"], status: "removed" })];
    expect(cur(es)).toEqual({});
    expect([...amendMaps(es).stale]).toEqual([]);
  });

  test("SCN-IDX-020-5 mixed depth, the highest key among all amenders wins", () => {
    const es = [
      e("FR-001"),
      e("AMD-003", { amends: ["FR-001"] }),
      e("AMD-002", { amends: ["FR-001"] }),
      e("AMD-005", { amends: ["AMD-002"] }),
    ];
    const m = amendMaps(es);
    expect(m.current.get("FR-001")).toBe("AMD-005");
    expect([...m.stale].sort()).toEqual(["AMD-002", "AMD-003"]);
  });

  test("a cycle ends and an entry with no edge gets empty maps", () => {
    const es = [e("AMD-001", { amends: ["AMD-002"] }), e("AMD-002", { amends: ["AMD-001"] })];
    expect(() => amendMaps(es)).not.toThrow();
    const none = amendMaps([e("FR-001")]);
    expect(none.current.size).toBe(0);
    expect(none.stale.size).toBe(0);
  });

  test("a supersede cycle ends", () => {
    const es = [e("FR-001", { supersedes: ["FR-002"] }), e("FR-002", { supersedes: ["FR-001"] })];
    expect(() => amendMaps(es)).not.toThrow();
  });
});
