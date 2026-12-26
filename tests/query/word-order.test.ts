// Covers: REQ-QRY-043
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { defaults } from "../../src/config.ts";
import { bundle } from "../../src/graph/bundle.ts";
import { buildIndex } from "../../src/index/build.ts";
import { withNames } from "../../src/index/names.ts";
import type { Entry } from "../../src/index/types.ts";
import { Project, REPO } from "../helpers.ts";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

const FILLER = "The answer holds each part of the sum, and the reader sees all of it at once on one page. ".repeat(4).trim();
const req = (n: number, title: string, text = FILLER): string => `### Requirement: REQ-TH-00${n} ${title}\n${text}\n\n`;

interface B {
  text: string;
  omitted: string[];
  body_omitted: string[];
  blocks: { id: string; status: string; reason: string }[];
}

/** One change with these delta sections and one task line. */
function project(delta: string, task: string, main?: string): Project {
  const q = new Project(null);
  if (main) q.write("openspec/specs/thing/spec.md", `# thing\n\n${main}`);
  q.write("openspec/changes/009-add-x/specs/thing/spec.md", delta);
  q.write("openspec/changes/009-add-x/tasks.md", `# Tasks\n\n- [ ] 1.1 ${task}\n`);
  return q;
}
async function context(...args: string[]): Promise<B> {
  const r = await p!.run("context", "009/1.1", "--json", ...args);
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out) as B;
}
const reqs = (b: B): string[] => b.blocks.filter((x) => x.id.startsWith("REQ-")).map((x) => x.id);
const SIX = `## ADDED Requirements\n\n${["Login form", "Audit log", "Price list", "Dark mode", "Export", "Retry count"].map((t, i) => req(i + 1, t)).join("")}`;

describe("the order for an uncited task", () => {
  test("SCN-QRY-043-1 the requirement that shares words prints first with its text, and each other one keeps its card", async () => {
    // the words after Verify: name the audit log, and they do not count
    p = project(SIX, "Show how often the client did a retry. Verify: `run audit log audit log`");
    const b = await context("--budget", "1500");
    expect(reqs(b)).toEqual(["REQ-TH-006", "REQ-TH-001", "REQ-TH-002", "REQ-TH-003", "REQ-TH-004", "REQ-TH-005"]);
    expect(b.body_omitted).toEqual(["REQ-TH-001", "REQ-TH-002", "REQ-TH-003", "REQ-TH-004", "REQ-TH-005"]);
    expect(b.omitted).toEqual([]);
  });

  test("SCN-QRY-043-2 with no shared word the order is the one of the IDs", async () => {
    p = project(SIX, "Paint the shed. Verify: `true`");
    expect(reqs(await context())).toEqual(["REQ-TH-001", "REQ-TH-002", "REQ-TH-003", "REQ-TH-004", "REQ-TH-005", "REQ-TH-006"]);
  });

  test("SCN-QRY-043-3 a cited task keeps the order of the IDs", async () => {
    p = project(SIX, "Show how often the client did a retry. [REQ-TH-001] Verify: `true`");
    const b = await context();
    expect(reqs(b)).toEqual(["REQ-TH-001", "REQ-TH-002", "REQ-TH-003", "REQ-TH-004", "REQ-TH-005", "REQ-TH-006"]);
    expect(b.text).not.toContain("note:");
  });

  test("SCN-QRY-043-4 Chinese and Japanese text", async () => {
    const cases: [string, string[], string][] = [
      ["实现会话超时提醒", ["密码登录", "导出报表", "会话超时"], "系统必须保持此行为。"],
      ["セッションの期限を短くする", ["パスワードログイン", "帳票の出力", "セッション期限"], "システムはこれを守る。"],
    ];
    for (const [task, titles, text] of cases) {
      p = project(`## ADDED Requirements\n\n${titles.map((t, i) => req(i + 1, t, text)).join("")}`, task);
      expect(reqs(await context()), task).toEqual(["REQ-TH-003", "REQ-TH-001", "REQ-TH-002"]);
      p.cleanup();
    }
  });

  test("SCN-QRY-043-5 the pending text of each requirement comes before the main text of any", async () => {
    const two = (old: string): string => req(1, "Login form", `${FILLER} ${old}`) + req(2, "Audit log", `${FILLER} ${old}`);
    p = project(`## MODIFIED Requirements\n\n${two("Pending.")}`, "Show the log. Verify: `true`", two("Main."));
    const b = await context("--budget", "1400");
    expect(b.blocks.filter((x) => x.id.startsWith("REQ-")).map((x) => [x.id, x.status])).toEqual([["REQ-TH-002", "modified"], ["REQ-TH-001", "modified"]]);
    expect(b.text.match(/Pending\./g)).toHaveLength(2);
    expect(b.text).not.toContain("Main.");
    expect(b.omitted).toEqual(["REQ-TH-002", "REQ-TH-001"]);
    // with room for all, each main version follows its pending version
    expect((await context()).blocks.filter((x) => x.id.startsWith("REQ-")).map((x) => [x.id, x.status])).toEqual([
      ["REQ-TH-002", "modified"], ["REQ-TH-002", "active"], ["REQ-TH-001", "modified"], ["REQ-TH-001", "active"],
    ]);
  });

  test("SCN-QRY-043-6 the archived tasks of this repository, with each ID removed", () => {
    p = new Project(null);
    const root = p.root;
    // an open change can modify a labelled requirement, so the copy holds none
    for (const d of ["openspec/specs", "openspec/changes/archive"]) cpSync(join(REPO, d), join(root, d), { recursive: true });
    const cfg = defaults();
    const before = buildIndex(root, cfg).entries;
    // an edit keeps each line on its place, so `file:line` names one requirement in both trees
    const REQ = /REQ-[A-Z0-9]+-\d+/;
    for (const f of new Set(before.filter((e) => e.kind === "req" || e.kind === "task").map((e) => join(root, e.file)))) {
      writeFileSync(f, readFileSync(f, "utf8").replace(/^(#{3,4} (?:Requirement|Scenario): )\[?(?:REQ|SCN)-[\w-]+\]? /gm, "$1").replace(new RegExp(` ?\\[${REQ.source}(?:, ${REQ.source})*\\]`, "g"), "").replace(new RegExp(REQ.source, "g"), "it"));
    }
    const at = (e: { file: string; line: number }): string => `${e.file}:${e.line}`;
    const main = new Map(before.filter((e) => e.kind === "req" && e.change === "main").map((e) => [e.id, at(e)]));
    const folder = (e: Entry): string => e.file.split(/\/(?:specs\/|tasks\.md)/)[0]!;
    const inChange = new Map<string, Set<string>>();
    for (const e of before) if (e.kind === "req" && e.status === "archived" && main.has(e.id)) inChange.set(folder(e), (inChange.get(folder(e)) ?? new Set()).add(e.id));
    // the citations are the answer. A change with few requirements, or a task that cites them all, says nothing about an order.
    const labels = before.filter((t) => t.kind === "task" && Number(t.id.split("/")[0]) <= 108).flatMap((t) => {
      const own = inChange.get(folder(t)) ?? new Set<string>();
      const need = [...new Set(t.refs)].filter((r) => own.has(r));
      return own.size >= 4 && need.length && need.length < own.size ? [{ t, need: need.map((r) => main.get(r)!) }] : [];
    }).filter((_, k) => k % 3 === 0);
    expect(labels.length).toBeGreaterThan(100);

    const data = buildIndex(root, cfg);
    expect(data.entries.filter((e) => e.kind === "req")).toEqual([]);
    const entries = withNames(data);
    const taskAt = new Map(entries.filter((e) => e.kind === "task").map((e) => [at(e), e]));
    const n = { need: 0, card: 0, text: 0, first: 0 };
    for (const { t, need } of labels) {
      const b = bundle(root, entries, [t.id], 8000, 1, { task: taskAt.get(at(t))! });
      const shown = b.blocks.filter((x) => x.id.includes("#"));
      const cut = new Set(b.body_omitted);
      if (shown[0] && need.includes(at(shown[0]))) n.first++;
      for (const x of need) {
        const hit = shown.find((s) => at(s) === x);
        n.need++;
        if (hit) n.card++;
        if (hit && !cut.has(hit.id)) n.text++;
      }
    }
    const share = [n.card / n.need, n.text / n.need, n.first / labels.length];
    const wanted = [0.95, 0.7, 0.7];
    share.forEach((s, k) => expect(s, `${["card", "text", "first"][k]} of ${n.need} labels, ${labels.length} tasks`).toBeGreaterThanOrEqual(wanted[k]!));
  }, 60000);
});

test("REQ-QRY-043 the lines of several uncited tasks count together", async () => {
  p = project(SIX, "Draw the export. Verify: `true`\n- [ ] 1.2 Draw the price. Verify: `true`");
  const r = await p.run("bundle", "009/1.1", "009/1.2", "--json");
  expect(reqs(JSON.parse(r.out) as B).slice(0, 2)).toEqual(["REQ-TH-005", "REQ-TH-003"]);
});
