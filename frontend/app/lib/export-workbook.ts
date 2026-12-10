// "Export workbook": turns a table that is on the screen into an .xlsx file, exactly as shown (same columns, same filters).
// The last three columns are left empty so a manager can give out the work and share the file with the team.
// The workbook library is loaded only when someone exports, so it does not slow the rest of the app.
const NUMBER = /^-?\d+(\.\d+)?$/;
const RAND = /^R\s?-?[\d\s]+(\.\d+)?$/;

const cell = (text: string): string | number => {
  const t = text.replace(/\s+/g, " ").trim();
  if (NUMBER.test(t)) return Number(t);
  if (RAND.test(t)) return Number(t.replace(/[R\s]/g, ""));
  return t === "–" ? "" : t;
};

export async function exportTable(table: HTMLTableElement, opts: { file: string; sheet: string }) {
  const head = Array.from(table.querySelectorAll("thead th")).map((th) => (th.textContent ?? "").trim());
  const rows = Array.from(table.querySelectorAll("tbody tr"))
    .filter((tr) => tr.querySelectorAll("td").length === head.length)
    .map((tr) => Array.from(tr.querySelectorAll("td")).map((td) => cell((td as HTMLElement).innerText ?? td.textContent ?? "")));
  const XLSX = (await import("xlsx")) as any;
  const ws = XLSX.utils.aoa_to_sheet([[...head, "Assigned to", "Action / notes", "Due date"], ...rows.map((r) => [...r, "", "", ""])]);
  ws["!cols"] = [...head, "Assigned to", "Action / notes", "Due date"].map((h, i) => ({ wch: Math.min(60, Math.max(String(h).length + 2, ...rows.slice(0, 200).map((r) => String(r[i] ?? "").length + 2))) }));
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length, 1), c: head.length + 2 } }) };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, opts.sheet.replace(/[\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1");
  XLSX.writeFile(wb, opts.file);
  return rows.length;
}

// Same idea for a list that is not an on-screen table (e.g. GIA's daily check list): a header row and the rows.
export async function exportRows(head: string[], rows: (string | number)[][], opts: { file: string; sheet: string }) {
  const XLSX = (await import("xlsx")) as any;
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
  ws["!cols"] = head.map((h, i) => ({ wch: Math.min(70, Math.max(h.length + 2, ...rows.map((r) => String(r[i] ?? "").length + 2))) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, opts.sheet.replace(/[\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1");
  XLSX.writeFile(wb, opts.file);
  return rows.length;
}
