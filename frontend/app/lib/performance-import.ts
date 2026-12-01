// The monthly performance pack: reads the Commercial division Excel workbook (the one built by the monthly KPI update,
// ICTGlobe\Divisions\Worksheets\Commercial\<month>\CRM_KPI_Commercial_North.xlsx) and turns it into a plain report.
// This is a port of SLiM v1's parser (com_north_performance.html). It runs in the browser; the server then validates the
// report again (backend/routes/performance.js) before saving it. The SheetJS module is passed in so this file stays
// light and can be tested without a browser.
//
// Sheets used: "Actual Performance" (required), "Account Portfolio", "Services Breakdown", "Client Portfolio",
// "SOF Register", "_Highlights" (all optional). Other sheets are ignored.

export interface PackMonth {
  month: string; partial: boolean; newMrc: number; vsTargetPct: number; upgradeMrc: number; renewalMrc: number; nrcGp: number; vsNrcPct: number; sofCount: number;
}
export interface PackRep { name: string; target: { newMrc: number; nrcGp: number }; months: PackMonth[] }
export interface PackAccount { rep: string; total: number; active: number; stopped: number; direct: number; resellers: number; vsp: number; pctReseller: number; highlight: string }
export interface PackServices { reps: string[]; rows: { service: string; mrc: Record<string, number> }[] }
export type ClientType = "Reseller" | "Direct" | "VSP" | "Wholesale";
export interface PackClient {
  rep: string; name: string; type: ClientType; lastOrder: string; orders: number; stoppedDate: string; active: boolean; partner: string;
  /** connectivity, voice, cloud, software, hardware, support */
  svc: boolean[];
}
export interface PackSof { ref: string; company: string; type: string; date: string; term: string }
export interface PackHighlight { icon?: string; type?: string; name: string; lines: [string, string][] }

export interface PackReport {
  period: string;
  months: string[];
  reps: PackRep[];
  accounts: PackAccount[] | null;
  services: PackServices | null;
  clients: PackClient[];
  sofs: PackSof[];
  highlights: Record<string, PackHighlight> | null;
}

export interface ParseSummary {
  sheets: { name: string; found: boolean; note: string }[];
  warnings: string[];
}

export const LIMITS = { clients: 5000, sofs: 8000 };

type Row = unknown[];
type XLSXLike = { read: (d: ArrayBuffer, o: { type: "array" }) => { SheetNames: string[]; Sheets: Record<string, unknown> }; utils: { sheet_to_json: (s: unknown, o: { header: 1; defval: string }) => Row[] } };

const text = (v: unknown) => String(v ?? "").trim();
const toNum = (v: unknown): number => { const n = parseFloat(String(v ?? "").replace(/[R,\s]/g, "")); return isNaN(n) ? 0 : n; };
// "0.38" (a ratio) and "38" (already a percentage) both mean 38%.
const decToPct = (v: number) => (v > 5 ? Math.round(v) : Math.round(v * 100));
const isEmptyRow = (row: Row) => row.slice(1).every((v) => v === "" || v === null || v === undefined || v === 0);

// Match a name in the sheet (e.g. "CHANTELLE LINFORD", "Chantelle Linfor...") to one of the division's reps, by first name.
const makeMatcher = (reps: string[]) => (name: string): string | undefined => {
  const lower = name.toLowerCase();
  const first = lower.split(/\s+/)[0] ?? "";
  return reps.find((rn) => {
    const fr = rn.toLowerCase().split(/\s+/)[0];
    return lower.includes(fr) || (first.length >= 3 && fr.includes(first));
  });
};

const sheetFind = (names: string[], patt: RegExp) => names.find((n) => patt.test(n));

const clientType = (raw: string): ClientType => {
  const s = raw.toLowerCase();
  if (s.includes("reseller") || s === "r") return "Reseller";
  if (s.includes("vsp") || s === "v") return "VSP";
  if (s.includes("wholesale") || s === "w") return "Wholesale";
  return "Direct";
};

export function parseWorkbook(XLSX: XLSXLike, data: ArrayBuffer, repNames: string[]): { report: PackReport; summary: ParseSummary } {
  const wb = XLSX.read(data, { type: "array" });
  const rows = (name: string) => XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: "" });
  const matchRep = makeMatcher(repNames);
  const summary: ParseSummary = { sheets: [], warnings: [] };

  /* ---- Actual Performance (required) ---- */
  const perfSheet = sheetFind(wb.SheetNames, /actual.?perf|performance/i) ?? wb.SheetNames[0];
  if (!perfSheet) throw new Error("The workbook has no sheets.");
  const perf = new Map<string, PackRep>(repNames.map((n) => [n, { name: n, target: { newMrc: 0, nrcGp: 0 }, months: [] }]));
  let cur: PackRep | null = null;
  for (const row of rows(perfSheet)) {
    const a = text(row[0]); const b = text(row[1]);
    if (/^meetings.?data/i.test(a)) break;
    if (!a) continue;
    if (!b && isEmptyRow(row)) { const m = matchRep(a); if (m) { cur = perf.get(m)!; continue; } }
    if (/^rep$/i.test(a) || !cur) continue;
    if (/target/i.test(a) && /all.?months/i.test(b)) { cur.target = { newMrc: toNum(row[2]), nrcGp: toNum(row[6]) }; continue; }
    const month = b.replace(/\s*\*\s*$/, "").trim();
    if (!month || /all.?months/i.test(month)) continue;
    cur.months.push({
      month, partial: /\*/.test(b), newMrc: toNum(row[2]), vsTargetPct: decToPct(toNum(row[3])), upgradeMrc: toNum(row[4]), renewalMrc: toNum(row[5]),
      nrcGp: toNum(row[6]), vsNrcPct: decToPct(toNum(row[7])), sofCount: Math.round(toNum(row[8])),
    });
  }
  const months: string[] = [];
  perf.forEach((r) => r.months.forEach((m) => { if (!months.includes(m.month)) months.push(m.month); }));
  if (months.length === 0) throw new Error('Could not find performance data. The workbook needs an "Actual Performance" sheet with a section per sales rep and one row per month.');
  const reps = [...perf.values()].filter((r) => r.months.length > 0);
  repNames.forEach((n) => { if (!reps.some((r) => r.name === n)) summary.warnings.push(`${n} has no rows in "${perfSheet}", so they are left out of the performance figures.`); });
  summary.sheets.push({ name: perfSheet, found: true, note: `${reps.length} sales reps, ${months.length} months (${months[0]} to ${months[months.length - 1]})` });

  /* ---- Account Portfolio ---- */
  let accounts: PackAccount[] | null = null;
  const accSheet = sheetFind(wb.SheetNames, /account.?port/i) ?? wb.SheetNames.find((n) => /account/i.test(n) && !/client/i.test(n));
  if (accSheet) {
    const r = rows(accSheet);
    let hdr = r.findIndex((row) => /sales.?rep/i.test(text(row[0])));
    const out: PackAccount[] = [];
    for (let i = Math.max(0, hdr) + 1; i < r.length; i++) {
      const name = text(r[i][0]);
      if (!name || /total|grand|key.?high|★/i.test(name)) break;
      if (!r[i].slice(1).some((v) => v !== "")) continue;
      const rep = matchRep(name); if (!rep) continue;
      const pct = toNum(r[i][7]);
      out.push({ rep, total: toNum(r[i][1]), active: toNum(r[i][2]), stopped: toNum(r[i][3]), direct: toNum(r[i][4]), resellers: toNum(r[i][5]), vsp: toNum(r[i][6]), pctReseller: Math.round((pct > 1 ? pct : pct * 100) * 10) / 10, highlight: "" });
    }
    accounts = out.length ? out : null;
  }
  summary.sheets.push({ name: accSheet ?? "Account Portfolio", found: !!accounts, note: accounts ? `${accounts.length} reps` : "not found, so the account numbers are left out" });

  /* ---- Services Breakdown ---- */
  let services: PackServices | null = null;
  const svcSheet = sheetFind(wb.SheetNames, /service/i) ?? sheetFind(wb.SheetNames, /deal.?type|breakdown/i);
  if (svcSheet) {
    const map = new Map<string, Record<string, number>>();
    let rep: string | undefined;
    for (const row of rows(svcSheet)) {
      const a = text(row[0]); const b = text(row[1]);
      if (!b || /^service.?cat|^category|^notes/i.test(b)) continue;
      if (a) { const m = matchRep(a); if (m) rep = m; }
      if (!rep || /^sales.?rep|^total|^grand/i.test(b)) continue;
      const mrc = typeof row[2] === "number" ? (row[2] as number) : toNum(row[2]);
      const entry = map.get(b) ?? {};
      entry[rep] = (entry[rep] ?? 0) + mrc;
      map.set(b, entry);
    }
    const out = [...map.entries()].map(([service, mrc]) => ({ service, mrc })).filter((e) => Object.values(e.mrc).some((v) => v > 0));
    if (out.length) services = { reps: repNames.filter((n) => out.some((e) => (e.mrc[n] ?? 0) > 0)), rows: out };
  }
  summary.sheets.push({ name: svcSheet ?? "Services Breakdown", found: !!services, note: services ? `${services.rows.length} service categories` : "not found, so the services charts are left out" });

  /* ---- Client Portfolio ---- */
  let clients: PackClient[] = [];
  const cliSheet = sheetFind(wb.SheetNames, /client.?port/i) ?? sheetFind(wb.SheetNames, /client/i);
  if (cliSheet) {
    let rep: string | undefined; let section: boolean | null = null;
    for (const row of rows(cliSheet)) {
      const a = text(row[0]); if (!a) continue;
      const m = matchRep(a);
      if (m && isEmptyRow(row)) { rep = m; section = null; continue; }
      if (!rep || /^client.?name$/i.test(a) || /total|grand|key.?high|★/i.test(a)) continue;
      if (/active.?client|^✓/i.test(a) && !/inactive|stopped/i.test(a)) { section = true; continue; }
      if (/inactive|stopped.?client|^✗/i.test(a)) { section = false; continue; }
      const status = text(row[5]);
      if (/^status$/i.test(status)) continue;
      const partner = text(row[6]);
      clients.push({
        rep, name: a, type: clientType(text(row[1])), lastOrder: text(row[2]) === "—" ? "" : text(row[2]), orders: toNum(row[3]),
        stoppedDate: text(row[4]) === "—" ? "" : text(row[4]), active: section !== null ? section : status ? !/stop/i.test(status) : true,
        partner: partner === "—" ? "" : partner, svc: [7, 8, 9, 10, 11, 12].map((i) => /^y/i.test(text(row[i]))),
      });
    }
    if (clients.length > LIMITS.clients) { summary.warnings.push(`The client list has ${clients.length} rows. Only the first ${LIMITS.clients} are kept.`); clients = clients.slice(0, LIMITS.clients); }
  }
  summary.sheets.push({ name: cliSheet ?? "Client Portfolio", found: clients.length > 0, note: clients.length ? `${clients.length} clients (${clients.filter((c) => c.active).length} active)` : "not found, so the rep client lists show no billing clients" });

  /* ---- SOF Register ---- */
  let sofs: PackSof[] = [];
  if (wb.SheetNames.includes("SOF Register")) {
    for (const row of rows("SOF Register").slice(1)) {
      const ref = text(row[0]); if (!/^\d+$/.test(ref)) continue; // the register has a note line that starts with a number
      sofs.push({ ref, company: text(row[1]), type: text(row[2]), date: text(row[3]), term: text(row[4]) });
    }
    if (sofs.length > LIMITS.sofs) { summary.warnings.push(`The SOF register has ${sofs.length} rows. Only the first ${LIMITS.sofs} are kept.`); sofs = sofs.slice(0, LIMITS.sofs); }
  }
  summary.sheets.push({ name: "SOF Register", found: sofs.length > 0, note: sofs.length ? `${sofs.length} active SOFs` : "not found, so the SOF numbers are left out" });

  /* ---- _Highlights (JSON in cell A1) ---- */
  let highlights: Record<string, PackHighlight> | null = null;
  if (wb.SheetNames.includes("_Highlights")) {
    try {
      const raw = JSON.parse(text(rows("_Highlights")[0]?.[0]));
      const out: Record<string, PackHighlight> = {};
      for (const [k, v] of Object.entries(raw as Record<string, { icon?: string; type?: string; name?: string; lines?: [string, string][] }>)) {
        const rep = matchRep(k); if (!rep) continue;
        out[rep] = { icon: v.icon, type: v.type, name: String(v.name ?? k), lines: (v.lines ?? []).map(([a, b]) => [String(a), String(b)] as [string, string]).slice(0, 12) };
      }
      highlights = Object.keys(out).length ? out : null;
    } catch { /* the highlights are optional */ }
  }
  summary.sheets.push({ name: "_Highlights", found: !!highlights, note: highlights ? `${Object.keys(highlights).length} reps` : "not found, so no key highlights" });

  return { report: { period: months[months.length - 1], months, reps, accounts, services, clients, sofs, highlights }, summary };
}
