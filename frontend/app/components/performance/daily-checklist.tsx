import { useState } from "react";
import { FileSpreadsheet, Printer } from "lucide-react";
import { exportRows } from "@/lib/export-workbook";
import { giaTime } from "./ai-section";
import type { ChecklistItem } from "@/lib/cel-gia";

// The task list GIA recommends for one person: tick things off on screen (the ticks are remembered on this device for the day), export to Excel, or print / save as PDF.
// Shared by every division's personal pages. It only needs a list of items, so any division can feed it.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const TONE = { High: "r", Medium: "a", Low: "n" } as const;

function printList(title: string, sub: string, items: ChecklistItem[]) {
  const rows = items.map((i) => `<tr><td class="b">&#9744;</td><td>${esc(i.priority)}</td><td>${esc(i.order)}</td><td><b>${esc(i.task)}</b><br><span>${esc(i.why)}</span></td><td class="n"></td></tr>`).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    body{font:12px/1.4 Arial,sans-serif;color:#111;margin:24px}h1{font-size:20px;margin:0 0 2px}p{margin:0 0 14px;color:#555}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eef2f6}
    td.b{width:24px;text-align:center;font-size:16px}td.n{width:22%}td span{color:#555}tr{page-break-inside:avoid}</style></head>
    <body><h1>${esc(title)}</h1><p>${esc(sub)}</p><table><thead><tr><th></th><th>Priority</th><th>Order</th><th>Task</th><th>Notes</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(f);
  const w = f.contentWindow!;
  w.document.open(); w.document.write(html); w.document.close();
  setTimeout(() => { w.focus(); w.print(); setTimeout(() => f.remove(), 1500); }, 250);
}

// `when` is the moment it was asked for and `source` says what it was written from ("open tickets"), for the title lines under the heading.
export function DailyChecklist({ id, title, when, source, items, file, onClose }: { id: string; title: string; when: Date | string; source: string; items: ChecklistItem[]; file: string; onClose: () => void }) {
  const stamp = `Globe Intelligent Agent - Task list generated on ${giaTime(when)}`;
  const note = `This is a suggested task list by Gia only, generated from the ${source}.`;
  // The ticks are kept in this browser for the day, by task, so they are still there when the person leaves the page and comes back.
  const today = new Date().toISOString().slice(0, 10);
  const key = `slim-tasklist:${id}:${title}:${today}`;
  const [done, setDone] = useState<Set<string>>(() => { try { return new Set<string>(JSON.parse(localStorage.getItem(key) || "[]")); } catch { return new Set<string>(); } });
  const [err, setErr] = useState(false);
  const toggle = (t: string) => setDone((s) => { const n = new Set(s); if (n.has(t)) n.delete(t); else n.add(t); try { localStorage.setItem(key, JSON.stringify([...n])); } catch { /* private window: ticks just are not kept */ } return n; });
  const doExcel = () => exportRows(["Done", "Priority", "Order", "Task", "Why", "Notes"], items.map((i, n) => [done.has(i.task) ? "Yes" : "", i.priority, i.order, i.task, i.why, ""]), { file, sheet: "Task list" }).catch(() => setErr(true));
  return (
    <div className="sec" id={id}>
      <div className="hd">{title} <span className="badge" style={{ marginLeft: 8 }}>{items.filter((i) => done.has(i.task)).length} of {items.length} done</span></div>
      <p className="gia-stamp" style={{ marginBottom: 2 }}><b>{stamp}</b></p>
      <p className="muted" style={{ fontSize: "var(--fs-sm)", margin: "0 0 10px" }}>{note}</p>
      <div className="tools">
        <button type="button" className="pill xl" style={{ marginLeft: 0 }} onClick={doExcel} disabled={!items.length}><FileSpreadsheet size={14} aria-hidden />Export to Excel</button>
        <button type="button" className="pill xl" style={{ marginLeft: 0 }} onClick={() => printList(title, `${stamp}. ${note}`, items)} disabled={!items.length}><Printer size={14} aria-hidden />Print / save as PDF</button>
        <button type="button" className="pill" onClick={onClose}>Hide task list</button>
        {err ? <span className="muted" style={{ color: "var(--pk-bad)" }}>The Excel file could not be made.</span> : null}
      </div>
      <div className="card chk">
        {items.length ? items.map((i, n) => (
          <label key={n} className={`chk-row ${done.has(i.task) ? "done" : ""}`}>
            <input type="checkbox" checked={done.has(i.task)} onChange={() => toggle(i.task)} />
            <span className="chk-body"><b>{i.task}</b><small>{i.why}</small></span>
            <span className={`bdg ${TONE[i.priority]}`}>{i.priority}</span>
          </label>
        )) : <div className="muted" style={{ padding: 18, textAlign: "center" }}>Nothing needs doing from the numbers today. 🎉</div>}
      </div>
      <p className="muted" style={{ marginTop: 10 }}>Built by simple rules, most urgent first. A starting point to adjust, not an instruction. Your ticks are remembered on this device for today.</p>
    </div>
  );
}
