// REQ-VER-018 REQ-VER-019 read the JUnit reports of a project and link each test to its scenarios (112/D1, 112/D5).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { SCN_PARTS } from "../ids/grammar.ts";
import { globBase, globRe } from "../util/glob.ts";
import { cmpStr } from "../util/pystr.ts";

export type TestState = "passed" | "failed" | "skipped";

export interface TestResult {
  name: string;
  state: TestState;
  /** REQ-VER-019 the scenarios that the name of the test or of its class holds */
  scenarios: string[];
}

export interface Report {
  file: string;
  tests: TestResult[];
  /** the reason that the file cannot be read as a report, or null. With a reason, `tests` is empty. */
  error: string | null;
}

class XmlError extends Error {}

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

function decode(s: string): string {
  return s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex: string | undefined, dec: string | undefined, name: string | undefined) => {
    if (name !== undefined) return ENTITIES[name] ?? all;
    const n = hex !== undefined ? parseInt(hex, 16) : Number(dec);
    return n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });
}

type Attrs = Record<string, string>;
type OnOpen = (name: string, attrs: Attrs) => void;

const NAME = /[^\s/>=<"']+/y;
const ATTR = /\s+([^\s/>=<"']+)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y;
const TAG_END = /\s*(\/?)>/y;

/** 112/D5 the elements of an XML text in order. It throws when a tag, a comment, or the root does not close. */
function walkXml(text: string, open: OnOpen, close: () => void): void {
  const stack: string[] = [];
  let roots = 0;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const past = (end: string, from: number, what: string): number => {
    const at = text.indexOf(end, from);
    if (at < 0) throw new XmlError(`${what} does not end`);
    return at + end.length;
  };
  const match = (re: RegExp, at: number): RegExpExecArray | null => {
    re.lastIndex = at;
    return re.exec(text);
  };
  for (;;) {
    const lt = text.indexOf("<", i);
    const between = text.slice(i, lt < 0 ? undefined : lt);
    if (!stack.length && between.trim()) throw new XmlError("text outside the root element");
    if (lt < 0) break;
    if (text.startsWith("<!--", lt)) i = past("-->", lt + 4, "a comment");
    else if (text.startsWith("<![CDATA[", lt)) i = past("]]>", lt + 9, "a CDATA section");
    else if (text.startsWith("<?", lt)) i = past("?>", lt + 2, "an instruction");
    else if (text.startsWith("<!", lt)) i = past(">", lt + 2, "a declaration");
    else if (text[lt + 1] === "/") {
      i = past(">", lt + 2, "a tag");
      const name = text.slice(lt + 2, i - 1).trim();
      const top = stack.pop();
      if (top !== name) throw new XmlError(`</${name}> closes ${top === undefined ? "nothing" : `<${top}>`}`);
      close();
    } else {
      const m = match(NAME, lt + 1);
      if (!m) throw new XmlError("a tag has no name");
      if (!stack.length && ++roots > 1) throw new XmlError("a second root element");
      let at = lt + 1 + m[0].length;
      const attrs: Attrs = {};
      for (let a = match(ATTR, at); a; a = match(ATTR, at)) {
        attrs[a[1]!] = decode(a[2] ?? a[3] ?? "");
        at += a[0].length;
      }
      const end = match(TAG_END, at);
      if (!end) throw new XmlError(`<${m[0]}> is not a complete tag`);
      i = at + end[0].length;
      open(m[0], attrs);
      if (end[1]) close();
      else stack.push(m[0]);
    }
  }
  if (stack.length) throw new XmlError(`<${stack.at(-1)}> does not close`);
  if (!roots) throw new XmlError("the file has no element");
}

// REQ-VER-019 one separator for the whole ID, so SCN_UA_004_2 counts and a mix does not
const FORMS = ["-", "_"].map((sep) => new RegExp(`(?<![A-Z0-9])${SCN_PARTS.replace(/-(?=\()/g, sep)}`, "g"));

/** REQ-VER-019 the scenario IDs in a name, with `-` */
export function scenarioIds(name: string): string[] {
  const out = new Set<string>();
  for (const re of FORMS) for (const m of name.matchAll(re)) out.add(`SCN-${m[1]}-${m[2]}-${m[3]}`);
  return [...out];
}

/** REQ-VER-018 the tests of one JUnit text. It throws when the text is no report. */
export function parseJunit(text: string): TestResult[] {
  const tests: TestResult[] = [];
  const path: string[] = [];
  let cur: TestResult | null = null;
  walkXml(
    text,
    (el, attrs) => {
      if (!path.length && el !== "testsuites" && el !== "testsuite") throw new XmlError(`the root is <${el}>, not <testsuites>`);
      const parent = path.at(-1);
      if (el === "testcase") {
        const off = attrs.status === "notrun" || attrs.status === "disabled";
        // no suite name: node writes a failed parent test as a suite with no failure, and its passed steps would hide that
        const all = [attrs.classname ?? "", attrs.name ?? ""];
        cur = { name: attrs.name ?? "", state: off ? "skipped" : "passed", scenarios: [...new Set(all.flatMap(scenarioIds))] };
        tests.push(cur);
      } else if (cur && parent === "testcase") {
        if (el === "failure" || el === "error") cur.state = "failed";
        else if (el === "skipped" && cur.state !== "failed") cur.state = "skipped";
      }
      path.push(el);
    },
    () => {
      if (path.pop() === "testcase") cur = null;
    },
  );
  return tests;
}

const SKIP_DIRS = new Set(["node_modules", ".git"]);

/** REQ-VER-018 the files that match the globs, sorted, with `/`. It follows no link to a folder, and it enters no other checkout. */
export function reportFiles(root: string, globs: readonly string[]): string[] {
  const out = new Set<string>();
  for (const g of globs.map(cleanGlob)) {
    const re = globRe(g);
    // with no `**` the depth of the glob bounds the walk
    const depth = g.includes("**") ? Infinity : g.split("/").length;
    const visit = (rel: string): void => {
      let list;
      try {
        list = readdirSync(join(root, rel), { withFileTypes: true });
      } catch {
        return;
      }
      // a worktree below the root has its own agent and its own reports (ADR-016)
      if (rel && list.some((d) => d.name === ".git")) return;
      for (const d of list) {
        const p = rel ? `${rel}/${d.name}` : d.name;
        if (d.isDirectory()) {
          if (!SKIP_DIRS.has(d.name) && p.split("/").length < depth) visit(p);
        } else if (re.test(p) && isFile(join(root, p))) out.add(p);
      }
    };
    visit(globBase(g));
  }
  return [...out].sort(cmpStr);
}

function isFile(abs: string): boolean {
  try {
    return statSync(abs).isFile();
  } catch {
    return false;
  }
}

const cleanGlob = (g: string): string => g.replace(/^(?:\.\/+)+/, "");

/** REQ-TASK-025 true for a path that the globs name */
export function reportMatcher(globs: readonly string[]): (path: string) => boolean {
  const res = globs.map((g) => globRe(cleanGlob(g)));
  return (p) => res.some((re) => re.test(p));
}

export function readReport(root: string, file: string): Report {
  try {
    return { file, tests: parseJunit(readFileSync(join(root, file), "utf8")), error: null };
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    return { file, tests: [], error: e instanceof XmlError ? e.message : code ?? String(e) };
  }
}

const RANK: Record<TestState, number> = { passed: 0, skipped: 1, failed: 2 };

/** REQ-VER-019 the worst state, or null with no test */
export function worst(states: readonly TestState[]): TestState | null {
  return states.reduce<TestState | null>((a, b) => (a === null || RANK[b] > RANK[a] ? b : a), null);
}
