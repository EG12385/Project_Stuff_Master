// The SLiM colour palette: 12 soft colours used consistently across the app (agents, charts, status colours).
// Each has a main colour and a darker shade for outlines and text. Estelle's rule: the same soft colours everywhere,
// not the bright Tailwind defaults. The agent editor offers exactly these 12 (backend/libs/agent-palette.js lists the ids).

export const PALETTE = [
  { id: "blue", name: "Blue", color: "#5B85FF", dark: "#2F55D6" },
  { id: "sky", name: "Sky", color: "#6CC3F0", dark: "#1E7BB0" },
  { id: "teal", name: "Teal", color: "#3FCBE2", dark: "#08869E" },
  { id: "green", name: "Green", color: "#47CD9B", dark: "#1A8463" },
  { id: "lime", name: "Lime", color: "#A8D86A", dark: "#5A8A1C" },
  { id: "yellow", name: "Yellow", color: "#F5C451", dark: "#B7791F" },
  { id: "orange", name: "Orange", color: "#FFA05C", dark: "#C2540E" },
  { id: "red", name: "Red", color: "#FF5C5C", dark: "#B3261E" },
  { id: "pink", name: "Pink", color: "#F477B6", dark: "#B82C72" },
  { id: "violet", name: "Violet", color: "#A58CFF", dark: "#6B46F5" },
  { id: "slate", name: "Slate", color: "#94A3B8", dark: "#475569" },
  { id: "sand", name: "Sand", color: "#D8B48A", dark: "#8C6239" },
] as const;

export type PaletteId = (typeof PALETTE)[number]["id"];
export type PaletteColor = (typeof PALETTE)[number];

export const colorOf = (id: string): PaletteColor => PALETTE.find((p) => p.id === id) ?? PALETTE[0];

// Named hex values for charts and status colours, e.g. C.green, C.blue.
export const C = Object.fromEntries(PALETTE.map((p) => [p.id, p.color])) as Record<PaletteId, string>;
