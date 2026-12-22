/** Quotes every cell and defuses values a spreadsheet would run as a formula. */
export function toCsv(rows: Record<string, unknown>[], columns: [key: string, label: string][]): string {
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replaceAll('"', '""')}"`;
  };
  return "\uFEFF" + [columns.map(([, l]) => cell(l)), ...rows.map((r) => columns.map(([k]) => cell(r[k])))].map((r) => r.join(",")).join("\r\n");
}
