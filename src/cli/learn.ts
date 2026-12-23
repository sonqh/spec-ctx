// REQ-LEARN-003 REQ-LEARN-004 REQ-LEARN-005 REQ-LEARN-007 REQ-LEARN-010 the commands of the skill step and the learn step (ADR-017).
import type { Config } from "../config.ts";
import { matchesChange } from "../index/scan.ts";
import { type Experience, experiences, experiencesNow, readLessons, writeLesson, writeRan } from "../learn/records.ts";
import { changeOrder, decideNext, type Decision, ranCommand } from "../loop/next.ts";
import type { Io } from "../main.ts";
import { runCommand } from "../runcmd.ts";
import { dumps } from "../util/json.ts";
import { COMMANDS, type Parsed } from "./args.ts";
import { UsageExit } from "./errors.ts";

export interface LearnCtx {
  root: string;
  cfg: Config;
  p: Parsed;
  io: Io;
  json: boolean;
}

/** The change folder of `--change`, else the one that `next` takes first, else null. An unknown one exits 2. */
function changeOf(c: LearnCtx): string | null {
  const want = c.p.flags.change as string | undefined;
  const folders = changeOrder(c.root);
  if (want === undefined) return folders[0] ?? null;
  const folder = folders.find((f) => matchesChange(f, want));
  if (folder === undefined) throw new UsageExit(`no active change ${want}`);
  return folder;
}

const print = (c: LearnCtx, v: unknown, text: string): void => c.io.out(c.json ? dumps(v) + "\n" : text);

/** 096/D2 the decision of `next` for `--change`. The step rules live there, so no command here holds a second copy. */
async function decision(c: LearnCtx): Promise<Decision> {
  // an unknown change exits 2
  changeOf(c);
  const { loadIndex } = await import("../index/build.ts");
  const { data, rebuilt } = loadIndex(c.root, c.cfg);
  if (rebuilt) c.io.err("index rebuilt\n");
  return decideNext(c.root, c.cfg, data, c.p.flags.change as string | undefined);
}

/** Exit 1 with the action that `next` returns, and the command that shows it. */
function refuse(c: LearnCtx, what: string, d: Decision): number {
  const change = c.p.flags.change as string | undefined;
  const next = runCommand(c.cfg.cli.run, `next${change === undefined ? "" : ` --change ${change}`}`);
  c.io.err(`${c.p.command}: next does not ask for ${what}. It returns ${d.action}. No file changed. Run ${next}.\n`);
  return 1;
}

/** REQ-LEARN-003 the record of the skill that `next` asks for now. */
async function ran(c: LearnCtx): Promise<number> {
  const [name, ...words] = c.p.positional;
  if (name === undefined) throw new UsageExit("ran needs the name of a skill");
  const result = words.join(" ");
  if (!result.trim()) throw new UsageExit("the result must not be empty");
  const d = await decision(c);
  if (d.action !== "skill" || d.change === null || d.command !== ranCommand(c.cfg, d.change, name)) return refuse(c, `the skill ${name}`, d);
  const r = writeRan(c.root, d.change, { moment: d.state === "skill_plan" ? "plan" : "review", name, result });
  print(c, { change: d.change, moment: r.moment, name, path: r.path }, `recorded ${name} for ${d.change}\n`);
  return 0;
}

/** One line: the date, the kind, the task or change, and the reason. The key of a lesson is last. */
const line = (x: Experience): string => `  ${x.at.slice(0, 10)}  ${x.kind.padEnd(8)}  ${x.ref}  ${x.text}${x.key ? ` (${x.key})` : ""}\n`;
const list = (xs: Experience[]): string => xs.map(line).join("") || "  none\n";

/** REQ-LEARN-005 the two lists, and then the three answers. It writes nothing. */
function show(c: LearnCtx): number {
  const extra = c.p.positional[0];
  if (extra !== undefined) {
    const subs = COMMANDS.filter((x) => x.startsWith("learn ")).map((x) => x.slice("learn ".length));
    throw new UsageExit(`learn: unknown subcommand ${extra}. Use ${subs.join(", ")}`);
  }
  const change = changeOf(c);
  const r = experiences(c.root, change, (l) => c.io.err(`warning: ${l}\n`));
  const form = (args: string): string => `  ${runCommand(c.cfg.cli.run, `learn ${args}`)}${change === null ? "" : ` --change ${change}`}\n`;
  print(c, r, [
    `now, ${change === null ? "with no active change" : `in ${change}`}:\n`, list(r.now),
    "before:\n", list(r.before),
    "Look for a fault that came back, or that the user corrected. Then give one answer:\n",
    form('none "<why>"'), form('test <file> "<fault>" --run "<command>"'), form('propose "<fix>"'),
  ].join(""));
  return 0;
}

const STEP = "the learn step";

/** REQ-LEARN-007 the keys of the notes that the step shows. No other change asks for them after the answer (096/D7). */
const shownNotes = (c: LearnCtx, change: string): string[] =>
  experiencesNow(c.root, change, (l) => c.io.err(`warning: ${l}\n`)).flatMap((x) => (x.kind === "note" ? [x.key!] : [])).sort();

/** REQ-LEARN-007 `learn none` and `learn propose`. Each writes one file that closes the learn step. */
async function answer(c: LearnCtx, kind: "none" | "propose"): Promise<number> {
  const text = c.p.positional.join(" ");
  if (!text.trim()) throw new UsageExit("the text must not be empty");
  const d = await decision(c);
  if (d.action !== "learn" || d.change === null) return refuse(c, STEP, d);
  const l = writeLesson(c.root, { kind, change: d.change, text, notes: shownNotes(c, d.change) });
  print(c, { change: d.change, key: l.key, kind, path: l.path }, `learned: ${kind}${kind === "propose" ? ` ${l.key}` : ""}, for ${d.change}\n`);
  return 0;
}

/** REQ-LEARN-004 one file for each correction, at each step, also with no active change. */
function noteOf(c: LearnCtx): number {
  const l = writeLesson(c.root, { kind: "note", change: changeOf(c), text: c.p.positional.join(" ") });
  print(c, { key: l.key, path: l.path }, `noted ${l.key}\n`);
  return 0;
}

/** REQ-LEARN-010 the owner does not want a proposal. The file of the proposal stays. */
function drop(c: LearnCtx): number {
  const [key, ...why] = c.p.positional;
  if (key === undefined) throw new UsageExit("learn drop needs the key of a proposal");
  const lessons = readLessons(c.root, (l) => c.io.err(`warning: ${l}\n`));
  if (!lessons.some((l) => l.kind === "propose" && l.key === key)) throw new UsageExit(`no proposal ${key}`);
  const old = lessons.find((l) => l.kind === "drop" && l.proposal === key);
  const l = old ?? writeLesson(c.root, { kind: "drop", change: null, text: why.join(" "), proposal: key });
  print(c, { path: l.path, proposal: key }, old ? `${key} is dropped already\n` : `dropped ${key}\n`);
  return 0;
}

export async function runLearn(c: LearnCtx): Promise<number> {
  switch (c.p.command) {
    case "ran":
      return ran(c);
    case "learn":
      return show(c);
    case "learn none":
      return answer(c, "none");
    case "learn propose":
      return answer(c, "propose");
    case "learn note":
      return noteOf(c);
    case "learn drop":
      return drop(c);
  }
  throw new UsageExit(`unknown command: ${c.p.command}`);
}
