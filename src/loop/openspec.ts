// REQ-LOOP-001 the OpenSpec command of the gate. The status probe of next is gone (075/D3). Change 076 removes the rest.

/** REQ-LOOP-001 the command that gate runs for OpenSpec. The env var wins over [gate] openspec (018/D2). */
export function openspecCommand(configured: string): string {
  return process.env.SPECCTX_OPENSPEC ?? configured;
}
