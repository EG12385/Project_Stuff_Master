import { useId } from "react";

// Twelve modern characters (ids n01 to n12): four robots, four bugs and four creatures and shapes. Drawn in code with
// soft gradients so they look a little 3D, so there is nothing to license. They sit beside the older people characters.
export const MODERN_IDS = Array.from({ length: 12 }, (_, i) => `n${String(i + 1).padStart(2, "0")}`);
export const isModernId = (id: string) => /^n(0[1-9]|1[0-2])$/.test(id);

type G = (c: string) => string;
interface Look { name: string; group: "Robots" | "Bugs" | "Creatures and shapes"; bg: string; draw: (g: G, id: string) => string }

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a), y = rgb(b);
  return "#" + x.map((v, i) => ("0" + Math.round(v + (y[i] - v) * t).toString(16)).slice(-2)).join("");
};
const light = (c: string) => mix(c, "#ffffff", 0.55);
const dark = (c: string) => mix(c, "#000000", 0.35);
const shadow = '<ellipse cx="50" cy="90" rx="26" ry="5" fill="rgba(0,0,0,.18)"/>';
const shine = (x: number, y: number, rx: number, ry: number) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".4" transform="rotate(-25 ${x} ${y})"/>`;

export const MODERN: Look[] = [
  { name: "Visor bot", group: "Robots", bg: "#bcd4ff", draw: (g) => shadow + `<rect x="32" y="76" width="36" height="16" rx="7" fill="${g("#7e93bd")}"/><line x1="50" y1="22" x2="50" y2="31" stroke="#5b6b8a" stroke-width="3"/><circle cx="50" cy="19" r="5" fill="${g("#ff5a5a")}"/><rect x="17" y="47" width="8" height="15" rx="4" fill="${g("#7e93bd")}"/><rect x="75" y="47" width="8" height="15" rx="4" fill="${g("#7e93bd")}"/><rect x="23" y="30" width="54" height="46" rx="15" fill="${g("#a9bfe8")}"/><rect x="30" y="43" width="40" height="20" rx="10" fill="#1c2740"/><circle cx="41" cy="53" r="4.5" fill="#5ef2ff"/><circle cx="59" cy="53" r="4.5" fill="#5ef2ff"/>` + shine(36, 36, 10, 4) },
  { name: "Cyclops", group: "Robots", bg: "#ffd9b0", draw: (g) => shadow + `<rect x="32" y="76" width="36" height="16" rx="7" fill="${g("#d9822b")}"/><rect x="23" y="26" width="54" height="50" rx="14" fill="${g("#ff9e45")}"/><circle cx="50" cy="46" r="14" fill="${g("#f4f7fb")}"/><circle cx="50" cy="47" r="7" fill="#25314d"/><circle cx="47" cy="44" r="2.4" fill="#fff"/><line x1="40" y1="66" x2="60" y2="66" stroke="#8a4a10" stroke-width="2.5" stroke-linecap="round"/><line x1="43" y1="70" x2="57" y2="70" stroke="#8a4a10" stroke-width="2.5" stroke-linecap="round"/><circle cx="29" cy="32" r="2.5" fill="#8a4a10"/><circle cx="71" cy="32" r="2.5" fill="#8a4a10"/>` + shine(36, 33, 10, 4) },
  { name: "Screen bot", group: "Robots", bg: "#c4f1de", draw: (g) => shadow + `<rect x="34" y="78" width="32" height="14" rx="6" fill="${g("#4fae88")}"/><path d="M38 28 L30 12 M62 28 L70 12" stroke="#3d8a6b" stroke-width="3" stroke-linecap="round" fill="none"/><rect x="20" y="26" width="60" height="52" rx="10" fill="${g("#6fd1a8")}"/><rect x="27" y="33" width="46" height="38" rx="6" fill="#16352b"/><rect x="36" y="42" width="6" height="10" rx="3" fill="#7dffc4"/><rect x="58" y="42" width="6" height="10" rx="3" fill="#7dffc4"/><path d="M40 60 Q50 68 60 60" stroke="#7dffc4" stroke-width="3" fill="none" stroke-linecap="round"/>` + shine(30, 31, 8, 3) },
  { name: "Dome bot", group: "Robots", bg: "#e3d6ff", draw: (g) => shadow + `<rect x="34" y="78" width="32" height="14" rx="6" fill="${g("#8d6fe0")}"/><circle cx="19" cy="56" r="6" fill="${g("#8d6fe0")}"/><circle cx="81" cy="56" r="6" fill="${g("#8d6fe0")}"/><path d="M22 70 L22 54 Q22 24 50 24 Q78 24 78 54 L78 70 Q78 78 70 78 L30 78 Q22 78 22 70 Z" fill="${g("#a98cf5")}"/><circle cx="38" cy="52" r="6.5" fill="#241a4a"/><circle cx="62" cy="52" r="6.5" fill="#241a4a"/><circle cx="36" cy="49.5" r="2.2" fill="#fff"/><circle cx="60" cy="49.5" r="2.2" fill="#fff"/><circle cx="29" cy="64" r="4" fill="#ff9ec7" opacity=".8"/><circle cx="71" cy="64" r="4" fill="#ff9ec7" opacity=".8"/><path d="M43 65 Q50 71 57 65" stroke="#241a4a" stroke-width="2.5" fill="none" stroke-linecap="round"/>` + shine(36, 34, 11, 4) },
  { name: "Ladybug", group: "Bugs", bg: "#d8f0c0", draw: (g) => shadow + `<path d="M40 24 Q34 14 28 14 M60 24 Q66 14 72 14" stroke="#222" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="50" cy="60" r="29" fill="${g("#e63946")}"/><path d="M50 31 L50 89" stroke="#3a0a10" stroke-width="2.5"/><circle cx="38" cy="52" r="5" fill="#1d1d1d"/><circle cx="62" cy="52" r="5" fill="#1d1d1d"/><circle cx="36" cy="70" r="4.5" fill="#1d1d1d"/><circle cx="64" cy="70" r="4.5" fill="#1d1d1d"/><path d="M34 33 Q50 18 66 33 Q50 40 34 33 Z" fill="${g("#2a2a2a")}"/><circle cx="44" cy="31" r="2.4" fill="#fff"/><circle cx="56" cy="31" r="2.4" fill="#fff"/>` + shine(38, 46, 9, 4) },
  { name: "Bee", group: "Bugs", bg: "#fff0b8", draw: (g, id) => shadow + `<ellipse cx="34" cy="38" rx="13" ry="8" fill="#cfeeff" opacity=".8" transform="rotate(-30 34 38)"/><ellipse cx="66" cy="38" rx="13" ry="8" fill="#cfeeff" opacity=".8" transform="rotate(30 66 38)"/><clipPath id="${id}b"><ellipse cx="50" cy="60" rx="28" ry="24"/></clipPath><ellipse cx="50" cy="60" rx="28" ry="24" fill="${g("#ffc83a")}"/><g clip-path="url(#${id}b)"><rect x="30" y="30" width="9" height="60" fill="#2b2b2b"/><rect x="52" y="30" width="9" height="60" fill="#2b2b2b"/></g><circle cx="40" cy="52" r="4" fill="#1d1d1d"/><circle cx="62" cy="52" r="4" fill="#1d1d1d"/><circle cx="39" cy="50.5" r="1.4" fill="#fff"/><circle cx="61" cy="50.5" r="1.4" fill="#fff"/><path d="M44 64 Q51 70 58 64" stroke="#1d1d1d" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M42 36 Q40 24 34 22 M58 36 Q60 24 66 22" stroke="#2b2b2b" stroke-width="2.5" fill="none" stroke-linecap="round"/>` + shine(38, 50, 9, 4) },
  { name: "Butterfly", group: "Bugs", bg: "#ffd6ea", draw: (g) => `<ellipse cx="32" cy="42" rx="19" ry="17" fill="${g("#b25cf0")}"/><ellipse cx="68" cy="42" rx="19" ry="17" fill="${g("#b25cf0")}"/><ellipse cx="35" cy="66" rx="14" ry="12" fill="${g("#ff6fae")}"/><ellipse cx="65" cy="66" rx="14" ry="12" fill="${g("#ff6fae")}"/><circle cx="30" cy="40" r="5" fill="#fff" opacity=".7"/><circle cx="70" cy="40" r="5" fill="#fff" opacity=".7"/><rect x="45" y="32" width="10" height="46" rx="5" fill="#2e2140"/><circle cx="50" cy="31" r="7" fill="#2e2140"/><path d="M47 26 Q43 16 38 15 M53 26 Q57 16 62 15" stroke="#2e2140" stroke-width="2" fill="none" stroke-linecap="round"/>` + shine(26, 36, 8, 3) },
  { name: "Beetle", group: "Bugs", bg: "#c8eef0", draw: (g) => shadow + `<path d="M16 58 L30 62 M16 72 L31 70 M84 58 L70 62 M84 72 L69 70" stroke="#14504f" stroke-width="3" stroke-linecap="round"/><ellipse cx="50" cy="62" rx="25" ry="29" fill="${g("#1fa3a0")}"/><path d="M50 34 L50 90" stroke="#0d4a49" stroke-width="2.5"/><circle cx="50" cy="29" r="12" fill="${g("#245a63")}"/><circle cx="45" cy="28" r="2.4" fill="#fff"/><circle cx="55" cy="28" r="2.4" fill="#fff"/><path d="M42 20 Q38 10 32 12 M58 20 Q62 10 68 12" stroke="#14504f" stroke-width="3" fill="none" stroke-linecap="round"/>` + shine(40, 54, 8, 4) },
  { name: "Blob alien", group: "Creatures and shapes", bg: "#ffe2c4", draw: (g) => shadow + `<path d="M24 80 Q18 50 34 38 Q50 28 66 38 Q82 50 76 80 Q50 90 24 80 Z" fill="${g("#7ad94f")}"/><path d="M38 40 L34 22 M62 40 L66 22" stroke="#4a9a2c" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="34" cy="20" r="7" fill="#fff"/><circle cx="66" cy="20" r="7" fill="#fff"/><circle cx="35" cy="21" r="3.2" fill="#1d2b12"/><circle cx="65" cy="21" r="3.2" fill="#1d2b12"/><path d="M40 62 Q50 72 60 62" stroke="#1d2b12" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="34" cy="58" r="3" fill="#4a9a2c" opacity=".5"/><circle cx="66" cy="58" r="3" fill="#4a9a2c" opacity=".5"/>` + shine(38, 50, 9, 4) },
  { name: "Cube", group: "Creatures and shapes", bg: "#dbe6ff", draw: (g) => shadow + `<polygon points="50,22 78,38 50,54 22,38" fill="#a8c1ff"/><polygon points="22,38 50,54 50,86 22,70" fill="${g("#5b85ff")}"/><polygon points="78,38 50,54 50,86 78,70" fill="#3659c9"/><circle cx="33" cy="58" r="3.4" fill="#fff"/><circle cx="42" cy="63" r="3.4" fill="#fff"/><path d="M31 69 Q38 74 44 73" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>` },
  { name: "Gem", group: "Creatures and shapes", bg: "#ffe0ef", draw: (g) => shadow + `<polygon points="30,34 70,34 84,50 50,88 16,50" fill="${g("#ff5fa2")}"/><polygon points="30,34 50,50 16,50" fill="#ffa6cd"/><polygon points="70,34 50,50 84,50" fill="#e0407f"/><polygon points="30,34 50,34 50,50" fill="#ffc2dd" opacity=".8"/><polygon points="16,50 50,50 50,88" fill="#d63a79" opacity=".55"/><polygon points="84,50 50,50 50,88" fill="#a3205a" opacity=".5"/>` },
  { name: "Planet", group: "Creatures and shapes", bg: "#d6d9ff", draw: (g) => `<circle cx="50" cy="50" r="23" fill="${g("#ff9340")}"/><ellipse cx="50" cy="52" rx="40" ry="10" fill="none" stroke="#ffe4a8" stroke-width="5" transform="rotate(-20 50 52)"/><circle cx="80" cy="26" r="6" fill="${g("#cfd8ff")}"/><circle cx="20" cy="78" r="2" fill="#fff"/><circle cx="82" cy="78" r="1.6" fill="#fff"/><circle cx="16" cy="24" r="1.6" fill="#fff"/>` + shine(40, 40, 8, 4) },
];

export const modernName = (id: string) => MODERN[Math.max(0, MODERN_IDS.indexOf(id))]?.name ?? "Avatar";

export function ModernAvatar({ id, size = 96, round = false }: { id: string; size?: number | string; round?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const look = MODERN[Math.max(0, MODERN_IDS.indexOf(id))];
  let defs = "";
  const g: G = (c) => {
    const k = `${uid}g${defs.length}`;
    defs += `<radialGradient id="${k}" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="${light(c)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${dark(c)}"/></radialGradient>`;
    return `url(#${k})`;
  };
  const body = look.draw(g, uid);
  const bg = g(look.bg);
  const clip = round ? '<circle cx="50" cy="50" r="50"/>' : '<rect width="100" height="100"/>';
  const base = round ? `<circle cx="50" cy="50" r="50" fill="${bg}"/>` : `<rect width="100" height="100" fill="${bg}"/>`;
  const html = `<defs><clipPath id="${uid}c">${clip}</clipPath>${defs}</defs><g clip-path="url(#${uid}c)">${base}${body}</g>`;
  return <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={look.name} style={{ display: "block" }} dangerouslySetInnerHTML={{ __html: html }} />;
}
