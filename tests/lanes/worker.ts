// REQ-GOV-032 the retry of a worker in the lane tests. The commands come in as functions, so a unit test needs no process (101/D2).
export interface Run {
  code: number;
  out: string;
  err: string;
}
export interface Decision {
  action: string;
  state: string;
  task: string | null;
  command: string | null;
  reason: string | null;
}
export interface Io {
  next(): Promise<Decision>;
  start(command: string): Promise<Run>;
  wait(ms: number): Promise<void>;
}

const TRIES = 20;

/** The exit code and the stderr on one line, without the advice. A warning can stand before the refusal (101/D3). */
function reasonOf(r: Run): string {
  const err = r.err.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("Run ")).join(" ");
  return `exit ${r.code} ${err || "no stderr"}`;
}

/**
 * Run next and its command until the worker has a current task.
 * Two workers that lose together would meet again after the same time, so worker n waits n times 100 ms (101/D1).
 */
export async function takeLane(io: Io, worker: number): Promise<string> {
  const lost = new Map<string, number>();
  for (let i = 0; i < TRIES; i++) {
    const d = await io.next();
    if (d.action !== "start") throw new Error(`no lane: ${JSON.stringify(d)}`);
    const r = await io.start(d.command!);
    if (r.code === 0) return d.task!;
    const why = reasonOf(r);
    lost.set(why, (lost.get(why) ?? 0) + 1);
    await io.wait(worker * 100);
  }
  throw new Error(`${TRIES} starts lost: ${[...lost].map(([why, n]) => `${n}x ${why}`).join("; ")}`);
}
