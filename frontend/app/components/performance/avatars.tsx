import { useId } from "react";
import { PALETTE } from "@/lib/palette";
import { CLAY_FIRST, ClayAvatar } from "./avatars3d";
import { MORE_COUNT, MORE_FIRST, MoreAvatar } from "./avatars-more";
import { MODERN_IDS, ModernAvatar, isModernId } from "./avatars-modern";

// Cartoon people for the sales reps: simple flat drawings in the app palette, so there is nothing to license. Each rep
// gets one automatically (from their name) until they, their manager or an admin picks another. A real photo can
// replace these later.
interface Look { skin: string; hair: string; style: "short" | "side" | "long" | "bun" | "curly" | "buzz"; shirt: string; bg: string; glasses?: boolean; beard?: boolean; smile: "open" | "soft" }

const BG = (id: string) => PALETTE.find((p) => p.id === id)!.color;
const ids = (n: number) => Array.from({ length: n }, (_, i) => `a${String(i + 1).padStart(2, "0")}`);
// 1 to 12 are the flat cartoons, 13 to 24 the soft 3D characters (avatars3d.tsx), 25 to 40 more funny ones and 41 to 48
// women with long or medium hair (avatars-more.tsx). Automatic pictures use the first 12.
// n01 to n12 are the modern robots, bugs and creatures (avatars-modern.tsx).
export const PEOPLE_IDS = ids(MORE_FIRST + MORE_COUNT);
export const AVATAR_IDS = [...PEOPLE_IDS, ...MODERN_IDS];
const AUTO_IDS = ids(12);

const LOOKS: Look[] = [
  { skin: "#F1C9A5", hair: "#3B2A20", style: "short", shirt: "#5B85FF", bg: BG("sky"), smile: "open" },
  { skin: "#8D5A3B", hair: "#161616", style: "curly", shirt: "#47CD9B", bg: BG("yellow"), smile: "open" },
  { skin: "#F7D9BF", hair: "#C46B2D", style: "long", shirt: "#A58CFF", bg: BG("teal"), smile: "soft" },
  { skin: "#C98B62", hair: "#2A1B14", style: "bun", shirt: "#F477B6", bg: BG("lime"), smile: "open" },
  { skin: "#F1C9A5", hair: "#D9B36A", style: "side", shirt: "#FFA05C", bg: BG("violet"), glasses: true, smile: "soft" },
  { skin: "#6B4430", hair: "#0F0F0F", style: "buzz", shirt: "#3FCBE2", bg: BG("orange"), beard: true, smile: "open" },
  { skin: "#E8B88F", hair: "#7A3E1D", style: "short", shirt: "#F5C451", bg: BG("pink"), beard: true, smile: "soft" },
  { skin: "#A9714B", hair: "#1E1410", style: "long", shirt: "#FF5C5C", bg: BG("sand"), smile: "open" },
  { skin: "#F7D9BF", hair: "#9AA3AF", style: "side", shirt: "#47CD9B", bg: BG("blue"), glasses: true, smile: "soft" },
  { skin: "#8D5A3B", hair: "#161616", style: "bun", shirt: "#5B85FF", bg: BG("red"), smile: "open" },
  { skin: "#E8B88F", hair: "#2A1B14", style: "curly", shirt: "#A58CFF", bg: BG("green"), glasses: true, smile: "open" },
  { skin: "#F1C9A5", hair: "#5B3A29", style: "long", shirt: "#FFA05C", bg: BG("slate"), smile: "soft" },
];

export const avatarFor = (name: string, chosen?: string | null) => {
  if (chosen && AVATAR_IDS.includes(chosen)) return chosen;
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AUTO_IDS[h % AUTO_IDS.length];
};

function Hair({ look }: { look: Look }) {
  const c = look.hair;
  switch (look.style) {
    case "long": return (<><path d="M24 52 Q22 20 50 18 Q78 20 76 52 L76 76 Q70 70 70 56 L30 56 Q30 70 24 76 Z" fill={c} /></>);
    case "bun": return (<><circle cx="50" cy="15" r="9" fill={c} /><path d="M27 44 Q28 22 50 22 Q72 22 73 44 Q60 32 50 32 Q40 32 27 44 Z" fill={c} /></>);
    case "curly": return (<>{[[30, 34], [38, 24], [50, 20], [62, 24], [70, 34], [27, 46], [73, 46]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="10" fill={c} />)}</>);
    case "side": return (<path d="M26 46 Q26 20 52 20 Q74 22 74 44 Q66 30 40 34 Q32 36 26 46 Z" fill={c} />);
    case "buzz": return (<path d="M28 42 Q30 24 50 24 Q70 24 72 42 Q60 34 50 34 Q40 34 28 42 Z" fill={c} opacity=".85" />);
    default: return (<path d="M27 46 Q26 20 50 20 Q74 20 73 46 Q66 32 50 32 Q34 32 27 46 Z" fill={c} />);
  }
}

// A rep's picture: their real profile picture if they have one, otherwise the cartoon (chosen or automatic).
export function RepPicture({ name, photo, chosen, round = false }: { name: string; photo?: string | null; chosen?: string | null; round?: boolean }) {
  if (photo) return <img src={photo} alt={`${name}`} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", borderRadius: round ? "50%" : undefined }} />;
  return <CartoonAvatar id={avatarFor(name, chosen)} size="100%" round={round} />;
}

export function CartoonAvatar({ id, size = 96, round = false }: { id: string; size?: number | string; round?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (isModernId(id)) return <ModernAvatar id={id} size={size} round={round} />;
  const index = Math.max(0, AVATAR_IDS.indexOf(id));
  if (index >= MORE_FIRST) return <MoreAvatar index={index} size={size} round={round} />;
  if (index >= CLAY_FIRST) return <ClayAvatar index={index} size={size} round={round} />;
  const look = LOOKS[index];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="Cartoon picture" style={{ display: "block" }}>
      <defs>
        <clipPath id={`c${uid}`}>{round ? <circle cx="50" cy="50" r="50" /> : <rect width="100" height="100" />}</clipPath>
        <linearGradient id={`b${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={look.bg} /><stop offset="1" stopColor={look.bg} stopOpacity=".72" /></linearGradient>
      </defs>
      <g clipPath={`url(#c${uid})`}>
        <rect width="100" height="100" fill={`url(#b${uid})`} />
        <circle cx="78" cy="22" r="14" fill="rgba(255,255,255,.18)" />
        {look.style === "long" && <path d="M24 52 Q22 20 50 18 Q78 20 76 52 L76 80 L24 80 Z" fill={look.hair} />}
        <path d="M12 100 Q14 76 38 72 L62 72 Q86 76 88 100 Z" fill={look.shirt} />
        <path d="M40 72 L50 84 L60 72 Z" fill="rgba(255,255,255,.85)" />
        <rect x="43" y="60" width="14" height="14" rx="5" fill={look.skin} />
        <rect x="43" y="66" width="14" height="6" fill="rgba(0,0,0,.12)" />
        <ellipse cx="50" cy="46" rx="21" ry="24" fill={look.skin} />
        <ellipse cx="29.5" cy="48" rx="3.5" ry="5" fill={look.skin} /><ellipse cx="70.5" cy="48" rx="3.5" ry="5" fill={look.skin} />
        {look.beard && <path d="M30 52 Q32 72 50 72 Q68 72 70 52 Q62 62 50 62 Q38 62 30 52 Z" fill={look.hair} opacity=".9" />}
        <Hair look={look} />
        <ellipse cx="41" cy="46" rx="2.6" ry="3.2" fill="#1b1b1b" /><ellipse cx="59" cy="46" rx="2.6" ry="3.2" fill="#1b1b1b" />
        <circle cx="42" cy="44.8" r=".9" fill="#fff" /><circle cx="60" cy="44.8" r=".9" fill="#fff" />
        <path d="M36 40 Q41 37.5 46 40 M54 40 Q59 37.5 64 40" stroke={look.hair} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        {look.smile === "open"
          ? <path d="M42 56 Q50 65 58 56 Q50 59 42 56 Z" fill="#7a2a2a" stroke="#7a2a2a" strokeWidth="1" strokeLinejoin="round" />
          : <path d="M43 57 Q50 62 57 57" stroke="#7a2a2a" strokeWidth="2" fill="none" strokeLinecap="round" />}
        <circle cx="36" cy="54" r="3" fill="rgba(255,120,120,.3)" /><circle cx="64" cy="54" r="3" fill="rgba(255,120,120,.3)" />
        {look.glasses && <g fill="none" stroke="#2a2a2a" strokeWidth="1.8"><circle cx="41" cy="46" r="7" /><circle cx="59" cy="46" r="7" /><path d="M48 46 H52" /></g>}
      </g>
    </svg>
  );
}
