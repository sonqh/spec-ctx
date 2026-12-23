// REQ-LEARN-004 REQ-LEARN-005 REQ-LEARN-010 the commands of the learn step (ADR-017).
import type { Config } from "../config.ts";
import { matchesChange } from "../index/scan.ts";
import { type Experience, experiences, readLessons, writeLesson } from "../learn/records.ts";
import { changeOrder } from "../loop/next.ts";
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
  const answer = (args: string): string => `  ${runCommand(c.cfg.cli.run, `learn ${args}`)}${change === null ? "" : ` --change ${change}`}\n`;
  print(c, r, [
    `now, ${change === null ? "with no active change" : `in ${change}`}:\n`, list(r.now),
    "before:\n", list(r.before),
    "Look for a fault that came back, or that the user corrected. Then give one answer:\n",
    answer('none "<why>"'), answer('test <file> "<fault>" --run "<command>"'), answer('propose "<fix>"'),
  ].join(""));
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
    case "learn":
      return show(c);
    case "learn note":
      return noteOf(c);
    case "learn drop":
      return drop(c);
  }
  throw new UsageExit(`unknown command: ${c.p.command}`);
}
