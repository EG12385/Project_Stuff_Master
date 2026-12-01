// ICTGlobe's business year starts on 1 March: Q1 = Mar to May, Q2 = Jun to Aug, Q3 = Sep to Nov, Q4 = Dec to Feb.
// A financial year is named by the year it starts in (Mar 2026 to Feb 2027 = FY2026).
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export const QUARTER_RANGE: Record<number, string> = { 1: "Mar to May", 2: "Jun to Aug", 3: "Sep to Nov", 4: "Dec to Feb" };

// "Jun 2026", "Sept 2026" and "June 2026" all work.
export const parseMonthLabel = (label: string): { month: number; year: number } | null => {
  const m = /^([A-Za-z]{3})[A-Za-z]*\s+(\d{4})$/.exec(label.trim());
  if (!m) return null;
  const month = MONTHS.indexOf(m[1].toLowerCase());
  return month < 0 ? null : { month, year: +m[2] };
};

export const fiscalOf = (label: string): { fy: number; q: 1 | 2 | 3 | 4 } | null => {
  const p = parseMonthLabel(label);
  if (!p) return null;
  return { fy: p.month >= 2 ? p.year : p.year - 1, q: (Math.floor(((p.month - 2 + 12) % 12) / 3) + 1) as 1 | 2 | 3 | 4 };
};

export const quarterLabel = (fy: number, q: number) => `Q${q} (${QUARTER_RANGE[q]})`;
