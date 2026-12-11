import { useEffect } from "react";

// The colours of the new page look (light and dark), used by the dashboard layout and the profile page.
export const PAGE_LOOK = {
  light: { "--background": "#F5F5F5", "--foreground": "#000000", "--muted-foreground": "#000000", "--border": "#9AA5B4", "--sidebar": "#F0F0F0", "--slim-blue": "#072CB6" },
  dark: { "--background": "#34373E", "--card": "#1C1E22", "--popover": "#1C1E22", "--muted-foreground": "#FFFFFF", "--foreground": "#FFFFFF", "--border": "rgba(255,255,255,.22)", "--slim-blue": "#7C97FF" },
} as const;

// Puts the dark class and the colours on the page root while the look is active, so pop-ups (drawn outside the page) follow too.
export function usePageLook(active: boolean, theme: "dark" | "light") {
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    const vars = PAGE_LOOK[theme === "dark" ? "dark" : "light"];
    if (theme === "dark") root.classList.add("dark");
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    return () => { root.classList.remove("dark"); Object.keys(vars).forEach((k) => root.style.removeProperty(k)); };
  }, [active, theme]);
}
