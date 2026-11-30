import { STATUS_LABEL, type ProductRef, type Scenario } from "@/components/tools/solutions-architect/types";

export type ProductLookup = Record<string, { name: string; category: string }>;

// jsPDF's built-in fonts only cover Western characters; swap or drop anything else.
const clean = (t: string) =>
  t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-")
    .replace(/…/g, "...").replace(/ /g, " ").replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");

export const scenarioPdfName = (s: Scenario) =>
  `Solutions Architect - ${s.title}`.replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim().slice(0, 90) + ".pdf";

type RGB = [number, number, number];
const BLUE: RGB = [8, 55, 238], INK: RGB = [25, 25, 25], GREY: RGB = [95, 99, 110];

/**
 * Builds a PDF of the scenario exactly as the person is viewing it and downloads it.
 * Returns the file name. The PDF library is loaded only when this is called.
 */
export async function downloadScenarioPdf(s: Scenario, products: ProductLookup, askedBy: string): Promise<string> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const M = 48, textW = W - 2 * M;
  let y = M;

  const need = (h: number) => { if (y + h > H - 60) { doc.addPage(); y = M; } };
  const font = (size: number, style: "normal" | "bold" | "italic", color: RGB) => {
    doc.setFont("helvetica", style); doc.setFontSize(size); doc.setTextColor(color[0], color[1], color[2]);
  };
  const para = (text: string, o: { size?: number; style?: "normal" | "bold" | "italic"; color?: RGB; indent?: number; gap?: number } = {}) => {
    const { size = 10, style = "normal", color = INK, indent = 0, gap = 4 } = o;
    font(size, style, color);
    const lh = size * 1.4;
    for (const line of doc.splitTextToSize(clean(text), textW - indent) as string[]) {
      need(lh); doc.text(line, M + indent, y + size); y += lh;
    }
    y += gap;
  };
  const heading = (t: string) => { y += 8; need(34); para(t, { size: 12, style: "bold", color: BLUE, gap: 5 }); };
  const bullets = (items: string[]) => items.forEach((t) => {
    need(16); doc.setFillColor(GREY[0], GREY[1], GREY[2]); doc.circle(M + 4, y + 6, 1.5, "F");
    para(t, { indent: 14, gap: 3 });
  });
  const numbered = (items: string[]) => items.forEach((t, i) => {
    need(16); font(10, "normal", GREY); doc.text(`${i + 1}.`, M, y + 10);
    para(t, { indent: 18, gap: 3 });
  });
  const productList = (refs: ProductRef[]) => refs.forEach((r) => {
    const p = products[r.productId];
    need(34); para(p ? `${p.name}  (${p.category})` : r.productId, { style: "bold", gap: 1 });
    if (r.why) para(r.why, { indent: 12, color: GREY, gap: 5 });
  });

  // ---- header
  para("ICTGlobe  |  Solutions Architect", { size: 9, style: "bold", color: BLUE, gap: 6 });
  para(s.title, { size: 19, style: "bold", gap: 4 });
  para(`Status: ${STATUS_LABEL[s.status]}`, { size: 10, style: "bold", color: s.status === "approved" ? [22, 120, 70] : [160, 90, 10], gap: 2 });
  if (s.customerType) para(s.customerType, { color: GREY, gap: 6 });
  if (s.situation) para(`"${s.situation}"`, { style: "italic", gap: 4 });
  if (s.profile) para(s.profile, { color: GREY, gap: 8 });

  // ---- notice
  const notice = s.status === "approved"
    ? "Reviewed by an ICTGlobe Solutions Architect. Scope, pricing and availability are still confirmed per quote by a solutions architect or product specialist."
    : "Draft for discussion. This scenario is still under review by an ICTGlobe Solutions Architect. Confirm scope, pricing and availability with a solutions architect or product specialist before quoting a customer.";
  font(9.5, "normal", [95, 60, 5]);
  const nLines = doc.splitTextToSize(clean(notice), textW - 20) as string[];
  const nH = nLines.length * 13.5 + 14;
  need(nH + 6);
  doc.setFillColor(254, 243, 199); doc.roundedRect(M, y, textW, nH, 4, 4, "F");
  nLines.forEach((l, i) => doc.text(l, M + 10, y + 16 + i * 13.5));
  y += nH + 6;

  // ---- content
  if (s.questionsToAsk.length) { heading("Questions to ask"); numbered(s.questionsToAsk); }
  if (s.core.length || s.optional.length) {
    heading("Suggested solution");
    if (s.core.length) { para("CORE", { size: 8.5, style: "bold", color: GREY, gap: 3 }); productList(s.core); }
    if (s.optional.length) { para("OPTIONAL ADD-ONS", { size: 8.5, style: "bold", color: GREY, gap: 3 }); productList(s.optional); }
  }
  if (s.checkBeforeQuoting.length) { heading("Check before quoting"); bullets(s.checkBeforeQuoting); }
  if (s.talkingPoints.length) { heading("Talking points"); bullets(s.talkingPoints); }
  if (s.watchOuts.length) { heading("Watch-outs"); bullets(s.watchOuts); }
  if (s.confirmWithProfessionalServices.length) { heading("Confirm with a solutions architect or product specialist"); bullets(s.confirmWithProfessionalServices); }
  heading("Expert advice");
  para(s.status === "under_review"
    ? "Under review. An ICTGlobe Solutions Architect is still checking this scenario."
    : s.expertAdvice || "Approved by an ICTGlobe Solutions Architect.");

  // ---- footer on every page
  const when = new Date().toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" });
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    font(8, "normal", GREY);
    doc.setDrawColor(215, 215, 215); doc.line(M, H - 44, W - M, H - 44);
    doc.text(clean(`Generated from SLiM on ${when}${askedBy ? ` by ${askedBy}` : ""}. Not a quotation.`), M, H - 30);
    doc.text(`Page ${i} of ${pages}`, W - M, H - 30, { align: "right" });
  }

  const name = scenarioPdfName(s);
  doc.save(name);
  return name;
}
