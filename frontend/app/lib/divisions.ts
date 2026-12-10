// Shared 9-division taxonomy. `color` = the bright brand hexes used on the EXCO
// division cards; `vintage` = the muted palette used on the KPI / Reporting views.
export const DIVISIONS = [
  { key: "executive", label: "Executive", color: "#D46D25", vintage: "#C89F65" },
  { key: "finance", label: "Finance", color: "#92003A", vintage: "#9E6B70" },
  { key: "operations", label: "Operations", color: "#91008D", vintage: "#6E7A5A" },
  { key: "commercial_north", label: "Commercial [North]", color: "#266210", vintage: "#7D8C6E" },
  { key: "commercial_south", label: "Commercial [South]", color: "#266210", vintage: "#566B52" },
  { key: "enterprise", label: "Enterprise", color: "#499A13", vintage: "#A98467" },
  { key: "support_resellers", label: "Support [Resellers]", color: "#1B4EF5", vintage: "#607B8B" },
  { key: "support_service_edge", label: "Support [Service Edge]", color: "#1B4EF5", vintage: "#7A8CA0" },
  { key: "projects", label: "Projects", color: "#C13383", vintage: "#9B7A8C" },
];

export const DIVISION_LABEL: Record<string, string> = Object.fromEntries(DIVISIONS.map((d) => [d.key, d.label]));
export const DIVISION_VINTAGE: Record<string, string> = Object.fromEntries(DIVISIONS.map((d) => [d.key, d.vintage]));
export const DIVISION_COLOR: Record<string, string> = Object.fromEntries(DIVISIONS.map((d) => [d.key, d.color])); // the EXCO Divisional Updates colours
export const DIVISION_ORDER: Record<string, number> = Object.fromEntries(DIVISIONS.map((d, i) => [d.key, i]));
