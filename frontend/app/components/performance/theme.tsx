import { useCallback, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

// The dark / light switch for the Performance pages (the division dashboard and the sales rep page). It is local to these
// pages and remembered in this browser, like the Product Wheel's own switch; the app-wide dark mode is still deferred.
export type PkTheme = "dark" | "light";
const KEY = "slim-performance-theme";
const listeners = new Set<() => void>();

const read = (): PkTheme => {
  try { return localStorage.getItem(KEY) === "light" ? "light" : "dark"; } catch { return "dark"; }
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
};

export function usePkTheme() {
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as PkTheme);
  const toggle = useCallback(() => {
    try { localStorage.setItem(KEY, read() === "dark" ? "light" : "dark"); } catch { /* private window: the switch just does not stick */ }
    listeners.forEach((l) => l());
  }, []);
  return { theme, toggle };
}

// Colours for the charts, which draw SVG and so cannot use the CSS variables.
export const chartTheme = (theme: PkTheme) => {
  const dark = theme === "dark";
  const ink = dark ? "255,255,255" : "15,30,46";
  return {
    TICK: { fill: `rgba(${ink},${dark ? 0.85 : 0.8})`, fontSize: 12 },
    GRID: `rgba(${ink},${dark ? 0.07 : 0.1})`,
    TIP: {
      contentStyle: { background: dark ? "#0f1e2e" : "#ffffff", border: `1px solid rgba(${ink},.2)`, borderRadius: 6, color: dark ? "#fff" : "#0f1e2e", fontSize: 13 },
      itemStyle: { color: dark ? "#fff" : "#0f1e2e" }, labelStyle: { color: dark ? "#fff" : "#0f1e2e" },
    } as const,
    LEGEND: { fontSize: 12, color: dark ? "#fff" : "#0f1e2e" },
    SEP: dark ? "rgba(12,22,40,.7)" : "rgba(255,255,255,.9)",
    CURSOR: { fill: `rgba(${ink},.05)` },
    ink: dark ? "#ffffff" : "#0f1e2e",
    gaugeCore: dark ? ["#16294a", "#0c1628"] : ["#ffffff", "#e5ecf5"],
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
