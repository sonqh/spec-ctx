export const exportReport = (rows: string[][]): string => rows.map((r) => r.join(",")).join("\n");
