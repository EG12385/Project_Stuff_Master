import { useCallback, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

// The ONE light / dark choice for SLiM, remembered in this browser. The menu and the header always follow it; each page follows it
// once it has a dark look (the Performance pages so far). Pages without a dark look keep a light content area inside the dark frame.
// Light is the default. A choice made earlier on the Performance pages (the old key) is still respected.
export type PkTheme = "dark" | "light";
const KEY = "slim-theme";
const OLD_KEY = "slim-performance-theme";
const listeners = new Set<() => void>();

const read = (): PkTheme => {
  try {
    const v = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    return v === "dark" ? "dark" : "light";
  } catch { return "light"; }
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
};

export function usePkTheme() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as PkTheme);
  const toggle = useCallback(() => {
    try { localStorage.setItem(KEY, read() === "dark" ? "light" : "dark"); } catch { /* private window: the switch just does not stick */ }
    listeners.forEach((l) => l());
  }, []);
  return { theme, toggle };
}

// Colours for the charts, which draw SVG and so cannot use the CSS variables.
export const chartTheme = (theme: PkTheme) => {
  const dark = theme === "dark";
  const ink = dark ? "255,255,255" : "0,0,0";
  return {
    TICK: { fill: `rgb(${ink})`, fontSize: 13 },
    GRID: `rgba(${ink},${dark ? 0.07 : 0.1})`,
    TIP: {
      contentStyle: { background: dark ? "#1C1E22" : "#ffffff", border: `1px solid rgba(${ink},.2)`, borderRadius: 6, color: dark ? "#fff" : "#0f1e2e", fontSize: 13 },
      itemStyle: { color: dark ? "#fff" : "#0f1e2e" }, labelStyle: { color: dark ? "#fff" : "#0f1e2e" },
    } as const,
    LEGEND: { fontSize: 13, color: dark ? "#fff" : "#0f1e2e" },
    SEP: dark ? "rgba(28,30,34,.7)" : "rgba(255,255,255,.9)",
    CURSOR: { fill: `rgba(${ink},.05)` },
    ink: dark ? "#ffffff" : "#0f1e2e",
    gaugeCore: dark ? ["#2A2D33", "#1C1E22"] : ["#ffffff", "#e5ecf5"],
    gaugeOff: `rgba(${ink},.12)`,
  };
};

export function ThemeToggle({ className = "pk-theme-btn" }: { className?: string }) {
  const { theme, toggle } = usePkTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" className={className} onClick={toggle} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  );
}

// In dark mode the division colours (some are dark greens, purples and reds) are mixed with white so a title can be read on a dark card.
export const lighten = (hex: string, amount: number) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, "0")).join("")}`;
};
