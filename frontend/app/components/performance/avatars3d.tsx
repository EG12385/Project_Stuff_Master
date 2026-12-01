import { useId, type ReactNode } from "react";
import { PALETTE } from "@/lib/palette";
import { darker, lighter } from "./charts3d";

// Twelve soft "clay" style characters (pictures 13 to 24): rounded shapes with light and shadow so they look a little
// 3D, each with a small funny detail (moustache, headphones, chef hat, party hat, cat hood, space helmet and so on).
// Drawn in code in the app palette, so there is nothing to license. A real photo can replace them later.
type Acc = "mustache" | "shades" | "phones" | "chef" | "party" | "cat" | "astro" | "nerd" | "cowboy" | "bear" | "tophat" | "pigtails";
type Mouth = "grin" | "open" | "smirk" | "tongue";
type HairStyle = "short" | "afro" | "long" | "bald" | "swoop" | "pig";
interface Clay { acc: Acc; skin: string; hair: string; hairStyle: HairStyle; shirt: string; bg: string; mouth: Mouth; freckles?: boolean }

const BG = (id: string) => PALETTE.find((p) => p.id === id)!.color;

export const CLAY_FIRST = 12; // index of picture 13
const LOOKS: Clay[] = [
  { acc: "mustache", skin: "#F1C9A5", hair: "#3B2A20", hairStyle: "swoop", shirt: "#5B85FF", bg: BG("yellow"), mouth: "smirk" },
  { acc: "shades", skin: "#8D5A3B", hair: "#161616", hairStyle: "afro", shirt: "#F477B6", bg: BG("teal"), mouth: "grin" },
  { acc: "phones", skin: "#E8B88F", hair: "#7A3E1D", hairStyle: "short", shirt: "#47CD9B", bg: BG("violet"), mouth: "tongue" },
  { acc: "chef", skin: "#C98B62", hair: "#2A1B14", hairStyle: "short", shirt: "#F4F6FA", bg: BG("orange"), mouth: "grin" },
  { acc: "party", skin: "#F7D9BF", hair: "#C46B2D", hairStyle: "long", shirt: "#A58CFF", bg: BG("sky"), mouth: "open" },
  { acc: "cat", skin: "#F1C9A5", hair: "#5B3A29", hairStyle: "bald", shirt: "#FFA05C", bg: BG("pink"), mouth: "smirk" },
  { acc: "astro", skin: "#A9714B", hair: "#1E1410", hairStyle: "short", shirt: "#E8EEF6", bg: BG("slate"), mouth: "grin" },
  { acc: "nerd", skin: "#F7D9BF", hair: "#8A5A2B", hairStyle: "swoop", shirt: "#3FCBE2", bg: BG("lime"), mouth: "open" },
  { acc: "cowboy", skin: "#E8B88F", hair: "#3B2A20", hairStyle: "short", shirt: "#C46B2D", bg: BG("sand"), mouth: "smirk" },
  { acc: "bear", skin: "#C98B62", hair: "#2A1B14", hairStyle: "bald", shirt: "#8D6A4F", bg: BG("green"), mouth: "grin" },
  { acc: "tophat", skin: "#F7D9BF", hair: "#B8BEC8", hairStyle: "bald", shirt: "#2F3A55", bg: BG("blue"), mouth: "smirk" },
  { acc: "pigtails", skin: "#F1C9A5", hair: "#C46B2D", hairStyle: "pig", shirt: "#FF5C5C", bg: BG("red"), mouth: "grin", freckles: true },
];

export function ClayAvatar({ index, size = 96, round = false }: { index: number; size?: number | string; round?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const u = (s: string) => `${s}${uid}`;
  const url = (s: string) => `url(#${u(s)})`;
  const L = LOOKS[Math.max(0, Math.min(LOOKS.length - 1, index - CLAY_FIRST))];
  const hairDark = darker(L.hair, 0.35);
  const skinShade = darker(L.skin, 0.2);
  const shirtDark = darker(L.shirt, 0.25);
  const white = (o: number) => `rgba(255,255,255,${o})`;

  const hairBack = (): ReactNode => {
    if (L.hairStyle === "afro") return <g fill={url("hair")}><circle cx="50" cy="38" r="28" />{[[27, 44, 9], [73, 44, 9], [34, 20, 10], [66, 20, 10], [50, 13, 10]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>;
    if (L.hairStyle === "long") return <path d="M23 50 Q20 16 50 15 Q80 16 77 50 L78 82 Q70 78 68 62 L32 62 Q30 78 22 82 Z" fill={url("hair")} />;
    if (L.hairStyle === "pig") return <g><circle cx="21" cy="60" r="8.5" fill={url("hair")} /><circle cx="79" cy="60" r="8.5" fill={url("hair")} /><circle cx="27" cy="50" r="3" fill="#FF5C5C" /><circle cx="73" cy="50" r="3" fill="#FF5C5C" /></g>;
    return null;
  };
  const hairFront = (): ReactNode => {
    if (L.hairStyle === "bald") return null;
    const d = L.hairStyle === "swoop" ? "M27 48 Q25 20 52 20 Q76 22 73 46 Q66 30 42 33 Q32 36 27 48 Z"
      : L.hairStyle === "long" ? "M28 46 Q28 22 50 21 Q72 22 72 46 Q60 30 44 34 Q34 38 28 46 Z"
      : "M28 46 Q27 22 50 21 Q73 22 72 46 Q66 32 50 32 Q34 32 28 46 Z";
    return <g><path d={d} fill={url("hair")} /><ellipse cx="42" cy="26" rx="9" ry="3" fill={white(0.22)} transform="rotate(-12 42 26)" /></g>;
  };
  const hoodBack = (): ReactNode => {
    if (L.acc === "cat") return (
      <g fill={darker(L.shirt, 0.12)}>
        <path d="M26 38 L24 8 L46 22 Z" /><path d="M74 38 L76 8 L54 22 Z" />
        <path d="M29 30 L28 15 L40 23 Z" fill="#FFB7CF" /><path d="M71 30 L72 15 L60 23 Z" fill="#FFB7CF" />
        <circle cx="50" cy="48" r="31" />
      </g>
    );
    if (L.acc === "bear") return (
      <g fill={darker(L.shirt, 0.1)}>
        <circle cx="26" cy="24" r="9.5" /><circle cx="74" cy="24" r="9.5" /><circle cx="26" cy="24" r="5" fill={lighter(L.shirt, 0.35)} /><circle cx="74" cy="24" r="5" fill={lighter(L.shirt, 0.35)} />
        <circle cx="50" cy="48" r="31" />
      </g>
    );
    return null;
  };

  const mouth = (): ReactNode => {
    if (L.mouth === "grin") return (
      <g>
        <path d="M40.5 59 Q50 71 59.5 59 Q50 62 40.5 59 Z" fill="#6b1f2a" stroke="#6b1f2a" strokeWidth="1" strokeLinejoin="round" />
        <path d="M42 59.6 Q50 62.6 58 59.6 L57.2 62 Q50 64.6 42.8 62 Z" fill="#fff" />
        <ellipse cx="50" cy="66.6" rx="3.6" ry="2" fill="#EF7B8A" />
      </g>
    );
    if (L.mouth === "open") return (
      <g><ellipse cx="50" cy="62" rx="4.6" ry="5.2" fill="#6b1f2a" /><ellipse cx="50" cy="65" rx="3" ry="2" fill="#EF7B8A" /><path d="M46.2 58.6 Q50 59.8 53.8 58.6 L53.4 60.4 Q50 61.4 46.6 60.4 Z" fill="#fff" /></g>
    );
    if (L.mouth === "tongue") return (
      <g><path d="M41 59 Q50 66 59 59" stroke="#6b1f2a" strokeWidth="2.2" fill="none" strokeLinecap="round" /><path d="M46.5 62.4 Q50 71 53.5 62.4 Z" fill="#EF7B8A" stroke="#d65c6e" strokeWidth=".8" strokeLinejoin="round" /></g>
    );
    return <path d="M42 60 Q50 65 59 58" stroke="#6b1f2a" strokeWidth="2.2" fill="none" strokeLinecap="round" />;
  };

  const accessory = (): ReactNode => {
    switch (L.acc) {
      case "mustache": return (
        <g>
          <path d="M50 58.4 Q43 54.6 35.5 59.4 Q40 63 44.5 60.8 Q48 60.4 50 59.6 Q52 60.4 55.5 60.8 Q60 63 64.5 59.4 Q57 54.6 50 58.4 Z" fill={url("hair")} stroke={hairDark} strokeWidth=".6" />
          <path d="M50 77 L39 70.5 L39 83 Z" fill="#E04545" /><path d="M50 77 L61 70.5 L61 83 Z" fill="#C73B3B" /><circle cx="50" cy="77" r="3" fill="#B02A2A" />
        </g>
      );
      case "shades": return (
        <g>
          <rect x="31" y="43.5" width="16.5" height="12" rx="5.5" fill="#15181f" /><rect x="52.5" y="43.5" width="16.5" height="12" rx="5.5" fill="#15181f" />
          <path d="M47.5 47 Q50 45.4 52.5 47" stroke="#15181f" strokeWidth="2.2" fill="none" />
          <path d="M34 46 L39 46 M55.5 46 L60.5 46" stroke={white(0.55)} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M30 47 L26 46 M70 47 L74 46" stroke="#15181f" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
      case "phones": return (
        <g>
          <path d="M25 50 Q24 20 50 19.5 Q76 20 75 50" stroke="#2b3340" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <rect x="21" y="44" width="9" height="16" rx="4.5" fill={url("cup")} /><rect x="70" y="44" width="9" height="16" rx="4.5" fill={url("cup")} />
          <rect x="22.5" y="46" width="2.4" height="8" rx="1.2" fill={white(0.45)} /><rect x="71.5" y="46" width="2.4" height="8" rx="1.2" fill={white(0.45)} />
        </g>
      );
      case "chef": return (
        <g>
          <g fill={url("hat")}><circle cx="36" cy="19" r="9" /><circle cx="50" cy="13" r="10.5" /><circle cx="64" cy="19" r="9" /><rect x="32" y="20" width="36" height="12" rx="3" /></g>
          <rect x="32" y="27" width="36" height="6" rx="3" fill="#E6EBF3" />
          <path d="M42 8 Q47 5 52 7" stroke={white(0.7)} strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="45" cy="84" r="1.8" fill="#C5CEDB" /><circle cx="55" cy="84" r="1.8" fill="#C5CEDB" />
        </g>
      );
      case "party": return (
        <g>
          <path d="M50 3 L65 30 Q50 35 35 30 Z" fill={url("cone")} />
          <path d="M44 14 L58 20 M41 21 L61 28" stroke={white(0.75)} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="50" cy="4" r="4" fill="#F5C451" /><circle cx="49" cy="3" r="1.3" fill={white(0.7)} />
          <path d="M35.5 30 Q31 52 36 66 M64.5 30 Q69 52 64 66" stroke={white(0.55)} strokeWidth=".9" fill="none" />
          <g><circle cx="14" cy="22" r="2.2" fill="#F5C451" /><circle cx="86" cy="30" r="2.2" fill="#47CD9B" /><circle cx="10" cy="50" r="1.8" fill="#FF5C5C" /><circle cx="90" cy="56" r="2" fill="#A58CFF" /><rect x="80" y="12" width="5" height="2.4" rx="1" fill="#F477B6" transform="rotate(30 82 13)" /></g>
        </g>
      );
      case "cat": return (
        <g>
          <path d="M26 54 Q23 22 50 21 Q77 22 74 54" stroke={lighter(L.shirt, 0.12)} strokeWidth="7" fill="none" strokeLinecap="round" />
          <path d="M26 54 Q23 22 50 21 Q77 22 74 54" stroke={white(0.25)} strokeWidth="1.4" fill="none" strokeDasharray="1 3" transform="translate(0 -2)" />
          <path d="M33 60 L20 57 M33 63 L20 65 M67 60 L80 57 M67 63 L80 65" stroke={white(0.8)} strokeWidth="1" strokeLinecap="round" />
          <path d="M47.4 56 L52.6 56 L50 59 Z" fill="#FF8FB0" />
          <path d="M44 78 L44 90 M56 78 L56 90" stroke={white(0.8)} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
      case "astro": return (
        <g>
          <circle cx="50" cy="49" r="31.5" fill="rgba(170,210,255,.18)" stroke={white(0.8)} strokeWidth="2.6" />
          <path d="M28 36 Q33 25 46 21" stroke={white(0.8)} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M70 60 Q66 70 58 74" stroke={white(0.35)} strokeWidth="2" fill="none" strokeLinecap="round" />
          <rect x="22" y="73" width="56" height="10" rx="5" fill={url("ring")} />
          <circle cx="36" cy="88" r="3.4" fill="#FF5C5C" /><circle cx="46" cy="88" r="3.4" fill="#F5C451" />
        </g>
      );
      case "nerd": return (
        <g>
          <path d="M44 22 Q42 12 49 11 Q47 17 52 21 Z" fill={url("hair")} />
          <g fill="rgba(200,230,255,.2)" stroke="#23262e" strokeWidth="2.4"><circle cx="40" cy="49" r="8.6" /><circle cx="60" cy="49" r="8.6" /></g>
          <path d="M48.6 48 Q50 46.6 51.4 48" stroke="#23262e" strokeWidth="2.2" fill="none" /><rect x="48.4" y="45.6" width="3.2" height="4.4" rx="1" fill="#fff" opacity=".85" transform="rotate(-18 50 48)" />
          <path d="M34 44 L38 41.5" stroke={white(0.7)} strokeWidth="1.6" strokeLinecap="round" />
          <rect x="46.8" y="58.8" width="3" height="4.2" rx="1" fill="#fff" stroke="#d7dce5" strokeWidth=".5" /><rect x="50.2" y="58.8" width="3" height="4.2" rx="1" fill="#fff" stroke="#d7dce5" strokeWidth=".5" />
          <rect x="43" y="74" width="14" height="14" rx="2" fill="#fff" opacity=".9" /><rect x="45" y="77" width="10" height="2" fill="#3FCBE2" /><rect x="45" y="81" width="7" height="2" fill="#C5CEDB" />
        </g>
      );
      case "cowboy": return (
        <g>
          <path d="M33 31 Q32 8 50 8 Q68 8 67 31 Q50 25 33 31 Z" fill={url("hatb")} />
          <rect x="33" y="24" width="34" height="5" rx="2" fill="#7A3E1D" /><rect x="47" y="23.4" width="6" height="6.4" rx="1.4" fill="#F5C451" />
          <path d="M14 33 Q50 20 86 33 Q86 38 50 36 Q14 38 14 33 Z" fill={url("hatb")} />
          <path d="M20 34 Q50 26 80 34" stroke={white(0.25)} strokeWidth="1.4" fill="none" />
          <g fill={hairDark} opacity=".45">{[[40, 66], [44, 68], [48, 69.4], [52, 69.4], [56, 68], [60, 66], [37, 62], [63, 62], [42, 71], [50, 72], [58, 71]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".9" />)}</g>
        </g>
      );
      case "bear": return (
        <g>
          <path d="M26 54 Q23 22 50 21 Q77 22 74 54" stroke={lighter(L.shirt, 0.12)} strokeWidth="7" fill="none" strokeLinecap="round" />
          <ellipse cx="50" cy="59" rx="8" ry="6" fill={lighter(L.skin, 0.4)} opacity=".6" />
          <ellipse cx="50" cy="55.4" rx="3.4" ry="2.4" fill="#3a2418" /><ellipse cx="49" cy="54.6" rx="1" ry=".7" fill={white(0.7)} />
          <path d="M44 78 L44 90 M56 78 L56 90" stroke={white(0.8)} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
      case "tophat": return (
        <g>
          <rect x="36" y="4" width="28" height="23" rx="3" fill={url("top")} /><rect x="36" y="20" width="28" height="5" fill="#C73B3B" />
          <ellipse cx="50" cy="28" rx="28" ry="5" fill={url("top")} /><path d="M40 8 L40 22" stroke={white(0.25)} strokeWidth="2" strokeLinecap="round" />
          <path d="M50 58.8 Q42 55 35 60 Q40 64 45 61.4 Q48 60.8 50 60 Q52 60.8 55 61.4 Q60 64 65 60 Q58 55 50 58.8 Z" fill="#E5E9F0" stroke="#aab3c2" strokeWidth=".6" />
          <circle cx="59" cy="49" r="7.4" fill="rgba(255,255,255,.12)" stroke="#D9A82A" strokeWidth="1.8" /><path d="M64 55 Q70 66 66 82" stroke="#D9A82A" strokeWidth="1" fill="none" />
          <path d="M43 40.4 Q48 36 54 40.4" stroke="#B8BEC8" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </g>
      );
      case "pigtails": return (
        <g>
          <g transform="translate(68 28)"><g fill="#FF8FB0">{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-4.2" rx="2.9" ry="3.6" transform={`rotate(${a})`} />)}</g><circle r="2.5" fill="#F5C451" /></g>
        </g>
      );
      default: return null;
    }
  };

  const browLeft = L.mouth === "smirk" ? "M35.5 41 Q41 37.6 46.5 40.6" : L.mouth === "open" ? "M35.5 40.4 Q41 36.4 46.5 40.4" : "M35.5 42 Q41 39.6 46.5 42";
  const browRight = L.mouth === "smirk" ? "M53.5 42 Q59 39.4 64.5 42" : L.mouth === "open" ? "M53.5 40.4 Q59 36.4 64.5 40.4" : "M53.5 42 Q59 39.6 64.5 42";

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="Picture" style={{ display: "block" }}>
      <defs>
        <clipPath id={u("clip")}>{round ? <circle cx="50" cy="50" r="50" /> : <rect width="100" height="100" />}</clipPath>
        <radialGradient id={u("bg")} cx=".3" cy=".25" r=".95"><stop offset="0" stopColor={lighter(L.bg, 0.5)} /><stop offset=".6" stopColor={L.bg} /><stop offset="1" stopColor={darker(L.bg, 0.22)} /></radialGradient>
        <radialGradient id={u("skin")} cx=".36" cy=".3" r=".85"><stop offset="0" stopColor={lighter(L.skin, 0.32)} /><stop offset=".55" stopColor={L.skin} /><stop offset="1" stopColor={darker(L.skin, 0.28)} /></radialGradient>
        <linearGradient id={u("hair")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={lighter(L.hair, 0.32)} /><stop offset=".5" stopColor={L.hair} /><stop offset="1" stopColor={hairDark} /></linearGradient>
        <linearGradient id={u("shirt")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={lighter(L.shirt, 0.3)} /><stop offset=".55" stopColor={L.shirt} /><stop offset="1" stopColor={shirtDark} /></linearGradient>
        <linearGradient id={u("hat")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#D5DCE8" /></linearGradient>
        <linearGradient id={u("cone")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FF9CCB" /><stop offset="1" stopColor="#D7458F" /></linearGradient>
        <linearGradient id={u("cup")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7FD3F5" /><stop offset="1" stopColor="#2B7BA8" /></linearGradient>
        <linearGradient id={u("ring")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4F7FB" /><stop offset="1" stopColor="#A9B4C6" /></linearGradient>
        <linearGradient id={u("hatb")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#C98B62" /><stop offset="1" stopColor="#6B4430" /></linearGradient>
        <linearGradient id={u("top")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a5368" /><stop offset="1" stopColor="#14171f" /></linearGradient>
        <filter id={u("blur")} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" /></filter>
      </defs>
      <g clipPath={`url(#${u("clip")})`}>
        <rect width="100" height="100" fill={url("bg")} />
        <ellipse cx="50" cy="96" rx="36" ry="6" fill="rgba(0,0,0,.2)" filter={url("blur")} />
        {hairBack()}
        {hoodBack()}
        {/* shoulders and shirt */}
        <path d="M8 100 Q10 74 36 70 L64 70 Q90 74 92 100 Z" fill={url("shirt")} />
        <path d="M17 100 Q19 82 34 75" stroke={white(0.28)} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M42 70 L50 80 L58 70 Z" fill={shirtDark} opacity=".55" />
        {/* neck and the head's shadow on it */}
        <rect x="43" y="60" width="14" height="15" rx="6" fill={skinShade} />
        <ellipse cx="50" cy="69" rx="13" ry="4.5" fill="rgba(0,0,0,.22)" filter={url("blur")} />
        {/* head */}
        <ellipse cx="28.5" cy="52" rx="4.2" ry="5.2" fill={url("skin")} /><ellipse cx="71.5" cy="52" rx="4.2" ry="5.2" fill={url("skin")} />
        <ellipse cx="28.8" cy="52" rx="1.9" ry="2.8" fill="rgba(220,110,110,.3)" /><ellipse cx="71.2" cy="52" rx="1.9" ry="2.8" fill="rgba(220,110,110,.3)" />
        <ellipse cx="50" cy="48" rx="22" ry="23.5" fill={url("skin")} />
        <ellipse cx="41" cy="31" rx="9" ry="4.6" fill={white(0.2)} transform="rotate(-24 41 31)" />
        {/* face */}
        <circle cx="35" cy="57" r="4.6" fill="rgba(255,110,120,.34)" filter={url("blur")} /><circle cx="65" cy="57" r="4.6" fill="rgba(255,110,120,.34)" filter={url("blur")} />
        {L.freckles && <g fill="#B5764A" opacity=".55">{[[36, 54], [39, 56], [34, 57], [64, 54], [61, 56], [66, 57]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".9" />)}</g>}
        <ellipse cx="41" cy="49" rx="3.4" ry="4" fill="#1d1a1a" /><ellipse cx="59" cy="49" rx="3.4" ry="4" fill="#1d1a1a" />
        <circle cx="42.3" cy="47.4" r="1.3" fill="#fff" /><circle cx="60.3" cy="47.4" r="1.3" fill="#fff" /><circle cx="40" cy="51" r=".7" fill={white(0.7)} /><circle cx="58" cy="51" r=".7" fill={white(0.7)} />
        <path d={browLeft} stroke={hairDark} strokeWidth="2" fill="none" strokeLinecap="round" /><path d={browRight} stroke={hairDark} strokeWidth="2" fill="none" strokeLinecap="round" />
        <ellipse cx="50" cy="55" rx="2.3" ry="1.7" fill={skinShade} opacity=".55" /><ellipse cx="49.4" cy="54.4" rx=".9" ry=".6" fill={white(0.6)} />
        {mouth()}
        {hairFront()}
        {accessory()}
      </g>
    </svg>
  );
}
