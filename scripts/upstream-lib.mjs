// REQ-GOV-022 shared parts of the four recorders and of upstream-check.mjs.
// The command comes from SPECCTX_UPSTREAM_CMD in compare mode only. --record refuses it and keeps the pin.
export const VAR = "SPECCTX_UPSTREAM_CMD";
export const FLOOR = "2.2.0";

/** Parse the argv after the script name. Returns { mode, version }. mode is record, list, oracle, or compare. Throws a usage error. */
export function parseMode(argv, env = process.env) {
  const flags = argv.filter((a) => a.startsWith("--") && a !== "--version");
  const mode = flags.includes("--compare") ? "compare" : flags.includes("--record") ? "record" : flags.includes("--oracle") ? "oracle" : flags.includes("--list") ? "list" : null;
  if (!mode) throw usage("no mode");
  const at = argv.indexOf("--version");
  const version = at >= 0 ? argv[at + 1] : undefined;
  if (mode === "compare") {
    if (!version || version.startsWith("--")) throw usage("--compare needs --version <v>");
  } else if (at >= 0) {
    throw usage("--version works with --compare only");
  }
  if (mode !== "compare" && mode !== "list" && env[VAR]) throw usage(`${VAR} works with --compare only`);
  return { mode, version };
}

function usage(message) {
  const e = new Error(message);
  e.exitCode = 2;
  return e;
}

/** The command, its leading arguments, and extra env that run upstream at one version. A fake command reads the version from SPECCTX_UPSTREAM_VERSION. */
export function upstreamCmd(version, env = process.env) {
  if (env[VAR]) {
    const [cmd, ...args] = env[VAR].split(" ").filter(Boolean);
    return { cmd, args, env: { SPECCTX_UPSTREAM_VERSION: version } };
  }
  return { cmd: "npx", args: ["-y", `@fission-ai/openspec@${version}`], env: {} };
}

/** Print one line per difference. Return the exit code. */
export function report(lines, log = console.log) {
  for (const l of lines) log(l);
  return lines.length ? 1 : 0;
}
