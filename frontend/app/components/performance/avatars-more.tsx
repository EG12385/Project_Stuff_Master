import { useId } from "react";
import { darker, lighter } from "./charts3d";

// Pictures 25 to 48: more soft "clay" characters (see avatars3d.tsx for 13 to 24). 25 to 40 are the funny ones (wizard,
// pirate, fox hoodie and so on), 41 to 48 are women with long or medium hair whose fringe stays clear of the eyes. They are
// drawn from fixed settings in this file (no user text goes in), so the markup is built as a string.
type Acc = "wizard" | "pirate" | "punk" | "granny" | "winter" | "hero" | "fox" | "panda" | "bunny" | "detective" | "support" | "boss" | "unicorn" | "viking" | "duck" | "frog" | "fem";
type Hair = "bald" | "short" | "long" | "slick" | "lwave" | "lstraight" | "bob" | "lob" | "lcurly" | "pony";
type Mouth = "grin" | "smile" | "beard";
interface More { n: string; acc: Acc; skin: string; hair: string; hs: Hair; shirt: string; bg: string; m: Mouth; ear?: "hoop" | "pearl" | "stud"; band?: string; glasses?: boolean; freckles?: boolean }

export const MORE_FIRST = 24; // index of picture 25
export const MORE_COUNT = 24;
export const MORE: More[] = [
  { n: "Wizard", acc: "wizard", skin: "#F7D9BF", hair: "#DDE2EA", hs: "bald", shirt: "#6B5BD6", bg: "#A58CFF", m: "beard" },
  { n: "Pirate", acc: "pirate", skin: "#C98B62", hair: "#2A1B14", hs: "bald", shirt: "#2F3A55", bg: "#3FCBE2", m: "grin" },
  { n: "Punk", acc: "punk", skin: "#E8B88F", hair: "#F477B6", hs: "bald", shirt: "#3a3a44", bg: "#F5C451", m: "smile" },
  { n: "Cool granny", acc: "granny", skin: "#F1C9A5", hair: "#D5DAE2", hs: "short", shirt: "#F477B6", bg: "#47CD9B", m: "smile" },
  { n: "Winter", acc: "winter", skin: "#F7D9BF", hair: "#8A5A2B", hs: "short", shirt: "#5B85FF", bg: "#CFE3F5", m: "grin" },
  { n: "Hero", acc: "hero", skin: "#8D5A3B", hair: "#161616", hs: "short", shirt: "#3B6FE0", bg: "#FFA05C", m: "grin" },
  { n: "Fox", acc: "fox", skin: "#F1C9A5", hair: "#5B3A29", hs: "bald", shirt: "#F08A3C", bg: "#A8DB5A", m: "smile" },
  { n: "Panda", acc: "panda", skin: "#E8B88F", hair: "#2A1B14", hs: "bald", shirt: "#F4F6FA", bg: "#47CD9B", m: "grin" },
  { n: "Bunny", acc: "bunny", skin: "#F7D9BF", hair: "#C46B2D", hs: "bald", shirt: "#F9B8D2", bg: "#A58CFF", m: "beard" },
  { n: "Detective", acc: "detective", skin: "#C98B62", hair: "#2A1B14", hs: "short", shirt: "#8D6A4F", bg: "#E3C9A0", m: "smile" },
  { n: "Support hero", acc: "support", skin: "#A9714B", hair: "#1E1410", hs: "short", shirt: "#3FCBE2", bg: "#6CC3F0", m: "grin" },
  { n: "The boss", acc: "boss", skin: "#F1C9A5", hair: "#2A1B14", hs: "slick", shirt: "#26304A", bg: "#9AA7BA", m: "smile" },
  { n: "Unicorn", acc: "unicorn", skin: "#F7D9BF", hair: "#C9A8FF", hs: "long", shirt: "#F477B6", bg: "#9FE3F2", m: "grin" },
  { n: "Viking", acc: "viking", skin: "#E8B88F", hair: "#C46B2D", hs: "bald", shirt: "#7A4A2B", bg: "#6CC3F0", m: "beard" },
  { n: "Duck hat", acc: "duck", skin: "#F1C9A5", hair: "#5B3A29", hs: "short", shirt: "#47CD9B", bg: "#F5C451", m: "grin" },
  { n: "Frog hoodie", acc: "frog", skin: "#C98B62", hair: "#2A1B14", hs: "bald", shirt: "#5DB85A", bg: "#F477B6", m: "grin" },
  // women: long and medium hair, fringe swept to the side so the eyes are clear
  { n: "Auburn waves", acc: "fem", skin: "#F7D9BF", hair: "#A8441F", hs: "lwave", shirt: "#3FCBE2", bg: "#F5C451", m: "grin", ear: "stud" },
  { n: "Dark bob", acc: "fem", skin: "#8D5A3B", hair: "#1E1410", hs: "bob", shirt: "#A58CFF", bg: "#A8DB5A", m: "grin", ear: "hoop" },
  { n: "Long and sleek", acc: "fem", skin: "#C98B62", hair: "#15110F", hs: "lstraight", shirt: "#FF8A6B", bg: "#6CC3F0", m: "smile", ear: "stud" },
  { n: "Blonde lob", acc: "fem", skin: "#F1C9A5", hair: "#E2B866", hs: "lob", shirt: "#47CD9B", bg: "#F477B6", m: "grin", band: "#F477B6" },
  { n: "Big curls", acc: "fem", skin: "#6B4430", hair: "#161616", hs: "lcurly", shirt: "#F5C451", bg: "#A58CFF", m: "grin", ear: "hoop" },
  { n: "Copper bob", acc: "fem", skin: "#F7D9BF", hair: "#C9622B", hs: "bob", shirt: "#5B85FF", bg: "#47CD9B", m: "smile", ear: "pearl", freckles: true },
  { n: "Silver and specs", acc: "fem", skin: "#E8B88F", hair: "#C9CFDB", hs: "lstraight", shirt: "#47CD9B", bg: "#FFA05C", m: "smile", glasses: true },
  { n: "Ponytail", acc: "fem", skin: "#A9714B", hair: "#2A1B14", hs: "pony", shirt: "#FF5C5C", bg: "#3FCBE2", m: "grin", band: "#F5C451" },
];

const W = (o: number) => `rgba(255,255,255,${o})`;
const FRINGE = "M27 50 Q24 20 50 19 Q76 21 73 50 Q70 34 56 29 Q40 29 33 40 Q30 44 27 50 Z";
const CURL_BUMPS: number[][] = [[24, 40, 9], [22, 54, 9.5], [23, 68, 9], [27, 80, 8], [76, 40, 9], [78, 54, 9.5], [77, 68, 9], [73, 80, 8], [34, 18, 10], [50, 12, 11], [66, 18, 10]];

export function MoreAvatar({ index, size = 96, round = false }: { index: number; size?: number | string; round?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const Lk = MORE[Math.max(0, Math.min(MORE.length - 1, index - MORE_FIRST))];
  const u = (s: string) => `${s}${uid}`;
  const f = (s: string) => `url(#${u(s)})`;
  const hd = darker(Lk.hair, 0.35), sk = darker(Lk.skin, 0.2), sd = darker(Lk.shirt, 0.25);
  const a = Lk.acc;
  let back = "", pre = "", mid = "", post = "", noM = false;
  const hairBack: Partial<Record<Hair, string>> = {
    long: `<path d="M23 50 Q20 16 50 15 Q80 16 77 50 L78 82 Q70 78 68 62 L32 62 Q30 78 22 82 Z" fill="${f("hair")}"/>`,
    lwave: `<path d="M22 48 Q19 14 50 13 Q81 14 78 48 Q84 62 78 74 Q86 84 80 90 Q70 90 68 70 L32 70 Q30 90 20 90 Q14 84 22 74 Q16 62 22 48Z" fill="${f("hair")}"/>`,
    lstraight: `<path d="M22 48 Q19 14 50 13 Q81 14 78 48 L81 90 Q72 92 68 70 L32 70 Q28 92 19 90 Z" fill="${f("hair")}"/>`,
    bob: `<path d="M23 50 Q20 14 50 13 Q80 14 77 50 L78 68 Q72 74 66 66 L34 66 Q28 74 22 68Z" fill="${f("hair")}"/>`,
    lob: `<path d="M22 50 Q19 14 50 13 Q81 14 78 50 L80 78 Q72 84 66 70 L34 70 Q28 84 20 78Z" fill="${f("hair")}"/>`,
    lcurly: `<g fill="${f("hair")}"><circle cx="50" cy="38" r="27"/>${CURL_BUMPS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`,
    pony: `<path d="M24 48 Q22 16 50 15 Q78 16 76 48 L72 40Z" fill="${f("hair")}"/><path d="M68 26 Q95 30 90 66 Q88 80 78 88 Q82 64 72 42Z" fill="${f("hair")}"/>`,
  };
  const lock = (d: string) => `<path d="${d}" fill="${f("hair")}"/>`;
  const midLocks: Partial<Record<Hair, string>> = {
    lwave: lock("M27 52 Q20 72 25 90 Q34 88 35 66Z") + lock("M73 52 Q80 72 75 90 Q66 88 65 66Z"),
    lstraight: lock("M27 52 Q22 72 24 92 Q34 88 34 66Z") + lock("M73 52 Q78 72 76 92 Q66 88 66 66Z"),
    long: lock("M27 52 Q22 72 25 88 Q34 84 34 64Z") + lock("M73 52 Q78 72 75 88 Q66 84 66 64Z"),
  };
  let hairFront = "";
  if (Lk.hs === "short") hairFront = `<path d="M28 46 Q27 22 50 21 Q73 22 72 46 Q66 32 50 32 Q34 32 28 46Z" fill="${f("hair")}"/><ellipse cx="42" cy="26" rx="9" ry="3" fill="${W(0.22)}" transform="rotate(-12 42 26)"/>`;
  else if (Lk.hs === "long") hairFront = `<path d="M28 46 Q28 22 50 21 Q72 22 72 46 Q60 30 44 34 Q34 38 28 46Z" fill="${f("hair")}"/>`;
  else if (Lk.hs === "slick") hairFront = `<path d="M27 46 Q26 20 52 19 Q74 21 73 44 Q64 30 44 31 Q32 33 27 46Z" fill="${f("hair")}"/><path d="M36 26 Q50 20 64 26" stroke="${W(0.35)}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  else if (Lk.acc === "fem") hairFront = `<path d="${FRINGE}" fill="${f("hair")}"/><path d="M36 30 Q50 22 66 28" stroke="${W(0.3)}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  const hood = (c: string, ears: string) => `<g fill="${darker(c, 0.12)}">${ears}<circle cx="50" cy="48" r="31"/></g>`;
  const rim = (c: string) => `<path d="M26 54 Q23 22 50 21 Q77 22 74 54" stroke="${lighter(c, 0.12)}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  const strings = `<path d="M44 78 L44 90 M56 78 L56 90" stroke="${W(0.8)}" stroke-width="1.6" stroke-linecap="round"/>`;
  const petals = (x: number, y: number) => `<g transform="translate(${x} ${y})"><g fill="#FF8FB0">${[0, 72, 144, 216, 288].map((d) => `<ellipse cx="0" cy="-4" rx="2.8" ry="3.4" transform="rotate(${d})"/>`).join("")}</g><circle r="2.3" fill="#F5C451"/></g>`;
  const beard = (c: string, inner: string) => `<path d="M31 56 Q33 86 50 93 Q67 86 69 56 Q62 62 50 62 Q38 62 31 56Z" fill="${c}" stroke="${inner}" stroke-width=".8"/><path d="M42 61 Q50 59 58 61 Q56 65 50 64 Q44 65 42 61Z" fill="${lighter(c.startsWith("#") ? c : Lk.hair, 0.3)}"/><path d="M45 66 Q50 69 55 66" stroke="#8a5a5a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;

  switch (a) {
    case "wizard":
      post = `<path d="M52 1 Q58 14 67 31 Q50 37 33 31 Q44 16 52 1Z" fill="${f("hat")}"/><ellipse cx="50" cy="31" rx="27" ry="5.5" fill="${f("hat")}"/><path d="M36 28 Q50 33 64 28" stroke="#F5C451" stroke-width="2" fill="none"/><circle cx="50" cy="19" r="2" fill="#F5C451"/><circle cx="58" cy="26" r="1.5" fill="#F5C451"/><circle cx="45" cy="26" r="1.3" fill="#fff"/>${beard("#F2F4F8", "#C9D0DC")}`;
      noM = true; break;
    case "viking":
      post = `<path d="M30 36 Q30 13 50 13 Q70 13 70 36 Z" fill="${f("metal")}"/><rect x="29" y="30" width="42" height="6" rx="3" fill="#8793A6"/><path d="M31 28 Q15 27 14 8 Q23 20 34 21Z" fill="#F6F1E6" stroke="#cfc6b3" stroke-width=".8"/><path d="M69 28 Q85 27 86 8 Q77 20 66 21Z" fill="#F6F1E6" stroke="#cfc6b3" stroke-width=".8"/>${beard(Lk.hair, hd)}<path d="M33 62 L30 80 M67 62 L70 80" stroke="${hd}" stroke-width="2.4" stroke-linecap="round"/>`;
      noM = true; break;
    case "pirate":
      post = `<path d="M27 36 Q50 12 73 36 L73 40 Q50 30 27 40Z" fill="#D64545"/><circle cx="40" cy="22" r="1.4" fill="${W(0.8)}"/><circle cx="55" cy="19" r="1.4" fill="${W(0.8)}"/><circle cx="62" cy="26" r="1.4" fill="${W(0.8)}"/><path d="M73 36 L84 40 L78 46 L74 40Z" fill="#B93030"/><path d="M28 40 L72 54" stroke="#15181f" stroke-width="1.6"/><ellipse cx="41" cy="49" rx="6.4" ry="5.6" fill="#15181f"/><circle cx="70" cy="58" r="2.6" fill="none" stroke="#F5C451" stroke-width="1.6"/>`; break;
    case "punk":
      back = `<path d="M44 28 L43 8 L47 12 L50 2 L53 12 L57 8 L56 28Z" fill="${f("hair")}"/>`;
      post = `<path d="M44 29 L43 8 L47 12 L50 2 L53 12 L57 8 L56 29 Q50 25 44 29Z" fill="${f("hair")}"/><circle cx="72" cy="57" r="2.2" fill="#C5CEDB" stroke="#8793A6" stroke-width=".8"/><circle cx="28" cy="57" r="2.2" fill="#C5CEDB" stroke="#8793A6" stroke-width=".8"/><circle cx="36" cy="78" r="1.8" fill="#C5CEDB"/><circle cx="43" cy="80" r="1.8" fill="#C5CEDB"/><circle cx="57" cy="80" r="1.8" fill="#C5CEDB"/><circle cx="64" cy="78" r="1.8" fill="#C5CEDB"/>`; break;
    case "granny":
      back = `<circle cx="50" cy="12" r="9" fill="${f("hair")}"/>`;
      post = `<g fill="rgba(255,255,255,.2)" stroke="#D4537E" stroke-width="2.2"><path d="M32 46 Q41 42 48 48 Q47 56 40 56 Q33 56 32 46Z"/><path d="M68 46 Q59 42 52 48 Q53 56 60 56 Q67 56 68 46Z"/></g><path d="M48 49 Q50 47 52 49" stroke="#D4537E" stroke-width="2" fill="none"/><path d="M30 46 L27 43 M70 46 L73 43" stroke="#D4537E" stroke-width="2" stroke-linecap="round"/><g fill="#FDF8EE" stroke="#d9cfb8" stroke-width=".5">${[38, 42, 46, 50, 54, 58, 62].map((x, k) => `<circle cx="${x}" cy="${76 + (k === 3 ? 4 : k === 2 || k === 4 ? 3 : k === 1 || k === 5 ? 1.5 : 0)}" r="2"/>`).join("")}</g>`; break;
    case "winter":
      post = `<path d="M27 34 Q27 10 50 10 Q73 10 73 34Z" fill="${f("beanie")}"/><rect x="26" y="28" width="48" height="9" rx="4.5" fill="${lighter("#E04545", 0.1)}"/><g stroke="${W(0.35)}" stroke-width="1.4">${[34, 40, 46, 52, 58, 64].map((x) => `<path d="M${x} 29 L${x} 36"/>`).join("")}</g><circle cx="50" cy="8" r="6" fill="#fff"/><path d="M30 70 Q50 82 70 70 L72 80 Q50 92 28 80Z" fill="#E04545"/><path d="M36 74 L36 86 M44 77 L44 89 M52 78 L52 90 M60 77 L60 89" stroke="${W(0.55)}" stroke-width="2.4"/><circle cx="50" cy="55" r="2.6" fill="#EF7B7B"/>`; break;
    case "hero":
      back = `<path d="M10 100 Q6 68 30 63 L70 63 Q94 68 90 100Z" fill="#D64545"/>`;
      post = `<path d="M29 43 Q50 37 71 43 L71 54 Q62 53 57 51 Q50 47 43 51 Q38 53 29 54Z" fill="#D64545"/><ellipse cx="41" cy="48.6" rx="4.6" ry="4" fill="#fff"/><ellipse cx="59" cy="48.6" rx="4.6" ry="4" fill="#fff"/><circle cx="41.4" cy="48.8" r="2.4" fill="#1d1a1a"/><circle cx="59.4" cy="48.8" r="2.4" fill="#1d1a1a"/><circle cx="42.2" cy="47.8" r=".9" fill="#fff"/><circle cx="60.2" cy="47.8" r=".9" fill="#fff"/><path d="M50 72 L58 80 L50 90 L42 80Z" fill="#F5C451"/><path d="M50 76 L53 80 L50 85 L47 80Z" fill="#D64545"/>`; break;
    case "fox":
      back = hood("#F08A3C", `<path d="M25 40 L22 8 L45 22Z"/><path d="M75 40 L78 8 L55 22Z"/><path d="M27 31 L26 16 L38 23Z" fill="#fff"/><path d="M73 31 L74 16 L62 23Z" fill="#fff"/>`);
      post = `${rim("#F08A3C")}<path d="M28 60 L36 56 L33 66Z M72 60 L64 56 L67 66Z" fill="#fff"/><ellipse cx="50" cy="55.4" rx="3" ry="2.2" fill="#2a1a14"/>${strings}`; break;
    case "panda":
      back = hood("#F4F6FA", `<circle cx="26" cy="24" r="9.5" fill="#23262e"/><circle cx="74" cy="24" r="9.5" fill="#23262e"/>`);
      pre = `<ellipse cx="40.5" cy="49" rx="6.6" ry="7.6" fill="#23262e" transform="rotate(18 40.5 49)"/><ellipse cx="59.5" cy="49" rx="6.6" ry="7.6" fill="#23262e" transform="rotate(-18 59.5 49)"/>`;
      post = `${rim("#F4F6FA")}<ellipse cx="50" cy="55" rx="3" ry="2" fill="#23262e"/>${strings}`; break;
    case "bunny":
      back = hood("#F9B8D2", `<ellipse cx="36" cy="12" rx="8" ry="20" transform="rotate(-8 36 12)"/><ellipse cx="64" cy="12" rx="8" ry="20" transform="rotate(8 64 12)"/><ellipse cx="36" cy="14" rx="4" ry="14" fill="#FFE1EC" transform="rotate(-8 36 14)"/><ellipse cx="64" cy="14" rx="4" ry="14" fill="#FFE1EC" transform="rotate(8 64 14)"/>`);
      post = `${rim("#F9B8D2")}<path d="M47.4 55 L52.6 55 L50 58 Z" fill="#FF8FB0"/><path d="M41 59 Q50 69 59 59 Q50 62 41 59Z" fill="#6b1f2a"/><rect x="46.8" y="59.6" width="3" height="4.4" rx="1" fill="#fff" stroke="#d7dce5" stroke-width=".5"/><rect x="50.2" y="59.6" width="3" height="4.4" rx="1" fill="#fff" stroke="#d7dce5" stroke-width=".5"/>${strings}`;
      noM = true; break;
    case "detective":
      post = `<path d="M28 34 Q28 10 50 10 Q72 10 72 34 Q50 28 28 34Z" fill="${f("plaid")}"/><g stroke="${W(0.3)}" stroke-width="1.2">${[34, 42, 50, 58, 66].map((x) => `<path d="M${x} 12 L${x} 32"/>`).join("")}<path d="M30 20 L70 20 M29 27 L71 27"/></g><path d="M26 34 Q18 40 20 46 Q26 42 30 38Z M74 34 Q82 40 80 46 Q74 42 70 38Z" fill="${darker("#8D6A4F", 0.1)}"/><path d="M33 33 Q50 28 67 33 Q50 37 33 33Z" fill="${darker("#8D6A4F", 0.2)}"/><circle cx="50" cy="9" r="2.4" fill="#6B4430"/><circle cx="74" cy="70" r="9" fill="rgba(200,230,255,.28)" stroke="#8C6239" stroke-width="2.6"/><path d="M68 76 L58 86" stroke="#8C6239" stroke-width="3.4" stroke-linecap="round"/><path d="M70 66 Q73 64 77 66" stroke="${W(0.8)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`; break;
    case "support":
      post = `<path d="M25 50 Q24 20 50 19.5 Q76 20 75 50" stroke="#2b3340" stroke-width="4.5" fill="none" stroke-linecap="round"/><rect x="21" y="44" width="9" height="16" rx="4.5" fill="${f("cup")}"/><rect x="70" y="44" width="9" height="16" rx="4.5" fill="${f("cup")}"/><path d="M75 58 Q80 70 63 67" stroke="#2b3340" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="62" cy="67" r="3.2" fill="#2b3340"/><circle cx="61.2" cy="66.2" r="1" fill="${W(0.6)}"/><path d="M38 72 L42 88 M62 72 L58 88" stroke="#F5C451" stroke-width="1.6"/><rect x="43" y="84" width="14" height="10" rx="2" fill="#fff"/><circle cx="50" cy="88" r="2" fill="#3FCBE2"/>`; break;
    case "boss":
      post = `<path d="M42 70 L50 86 L58 70 L50 74Z" fill="#fff"/><path d="M48 74 L52 74 L53 78 L50 92 L47 78Z" fill="#D64545"/><path d="M30 78 L42 70 L46 100 L28 100Z M70 78 L58 70 L54 100 L72 100Z" fill="${darker(Lk.shirt, 0.2)}"/>`; break;
    case "unicorn":
      post = `<path d="M50 3 L57 27 L43 27Z" fill="${f("horn")}"/><path d="M45 20 L56 16 M46 13 L54 10" stroke="${W(0.6)}" stroke-width="1.6" stroke-linecap="round"/><path d="M30 30 L27 18 L38 24Z M70 30 L73 18 L62 24Z" fill="#FFB7CF"/>${petals(66, 28)}<path d="M23 52 Q18 70 24 82" stroke="#9FE3F2" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/><path d="M27 52 Q23 68 29 80" stroke="#FFB7CF" stroke-width="4" fill="none" stroke-linecap="round" opacity=".9"/>`; break;
    case "duck":
      post = `<ellipse cx="48" cy="19" rx="16" ry="9.5" fill="${f("duck")}"/><circle cx="60" cy="10" r="8" fill="${f("duck")}"/><path d="M66 10 Q74 9 73 13 Q68 14 66 13Z" fill="#FF9A3C"/><circle cx="62" cy="8" r="1.6" fill="#1d1a1a"/><circle cx="62.5" cy="7.5" r=".5" fill="#fff"/><path d="M36 17 Q42 24 52 20" stroke="${darker("#F5C451", 0.2)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`; break;
    case "frog":
      back = hood("#5DB85A", `<circle cx="34" cy="22" r="10.5"/><circle cx="66" cy="22" r="10.5"/><circle cx="34" cy="22" r="7.5" fill="#fff"/><circle cx="66" cy="22" r="7.5" fill="#fff"/><circle cx="35.5" cy="23" r="3.6" fill="#1d1a1a"/><circle cx="64.5" cy="23" r="3.6" fill="#1d1a1a"/><circle cx="36.6" cy="21.6" r="1.2" fill="#fff"/><circle cx="65.6" cy="21.6" r="1.2" fill="#fff"/>`);
      post = `${rim("#5DB85A")}<circle cx="33" cy="58" r="3.2" fill="#FF9FB0" opacity=".7"/><circle cx="67" cy="58" r="3.2" fill="#FF9FB0" opacity=".7"/>${strings}`; break;
    case "fem": {
      back = hairBack[Lk.hs] ?? "";
      mid = midLocks[Lk.hs] ?? "";
      if (Lk.ear === "hoop") post += `<circle cx="28" cy="61" r="3.6" fill="none" stroke="#F5C451" stroke-width="1.6"/><circle cx="72" cy="61" r="3.6" fill="none" stroke="#F5C451" stroke-width="1.6"/>`;
      if (Lk.ear === "stud") post += `<circle cx="28.4" cy="57.5" r="1.8" fill="#F5C451"/><circle cx="71.6" cy="57.5" r="1.8" fill="#F5C451"/>`;
      if (Lk.ear === "pearl") post += `<circle cx="28.4" cy="58" r="2.1" fill="#FDF8EE" stroke="#d9cfb8" stroke-width=".5"/><circle cx="71.6" cy="58" r="2.1" fill="#FDF8EE" stroke="#d9cfb8" stroke-width=".5"/>`;
      if (Lk.band) post += `<path d="M27 40 Q50 22 73 40" stroke="${Lk.band}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
      if (Lk.hs === "pony") post += `<circle cx="71" cy="30" r="4.6" fill="${Lk.band}"/><circle cx="70" cy="29" r="1.4" fill="${W(0.5)}"/>`;
      if (Lk.glasses) post += `<g fill="rgba(200,230,255,.18)" stroke="#8C6239" stroke-width="2"><circle cx="40" cy="49" r="8"/><circle cx="60" cy="49" r="8"/></g><path d="M48 48.4 Q50 46.8 52 48.4" stroke="#8C6239" stroke-width="2" fill="none"/>`;
      break;
    }
  }

  const mouth = () => {
    if (noM) return "";
    if (Lk.m === "grin") return `<path d="M40.5 59 Q50 71 59.5 59 Q50 62 40.5 59Z" fill="#6b1f2a" stroke="#6b1f2a" stroke-width="1" stroke-linejoin="round"/><path d="M42 59.6 Q50 62.6 58 59.6 L57.2 62 Q50 64.6 42.8 62Z" fill="#fff"/>`;
    return `<path d="M41 59.4 Q50 66.4 59 58.6" stroke="#6b1f2a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M59 58.6 L60.6 57" stroke="#6b1f2a" stroke-width="1.6" stroke-linecap="round"/>`;
  };
  const brows = `<path d="M35.5 42 Q41 39.6 46.5 42" stroke="${hd}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M53.5 41 Q59 37.6 64.5 41" stroke="${hd}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  const freckles = Lk.freckles ? `<g fill="#B5764A" opacity=".55">${[[36, 54], [39, 56], [34, 57], [64, 54], [61, 56], [66, 57]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9"/>`).join("")}</g>` : "";
  const stop = (o: string, c: string) => `<stop offset="${o}" stop-color="${c}"/>`;
  const lin = (id: string, x2: string, y2: string, c0: string, c1: string, mid1?: string) => `<linearGradient id="${u(id)}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stop("0", c0)}${mid1 ? stop(".5", mid1) : ""}${stop("1", c1)}</linearGradient>`;
  const defs = `<defs><clipPath id="${u("c")}">${round ? '<circle cx="50" cy="50" r="50"/>' : '<rect width="100" height="100"/>'}</clipPath>` +
    `<radialGradient id="${u("bg")}" cx=".3" cy=".25" r=".95">${stop("0", lighter(Lk.bg, 0.5))}${stop(".6", Lk.bg)}${stop("1", darker(Lk.bg, 0.22))}</radialGradient>` +
    `<radialGradient id="${u("skin")}" cx=".36" cy=".3" r=".85">${stop("0", lighter(Lk.skin, 0.32))}${stop(".55", Lk.skin)}${stop("1", darker(Lk.skin, 0.28))}</radialGradient>` +
    lin("hair", "1", "1", lighter(Lk.hair, 0.3), hd, Lk.hair) + lin("shirt", "1", "1", lighter(Lk.shirt, 0.3), sd, Lk.shirt) +
    lin("hat", "1", "1", "#8C7BFF", "#4B3DB0") + lin("metal", "1", "1", "#D5DCE8", "#7C8798") + lin("beanie", "1", "1", "#FF8A8A", "#C73B3B") +
    lin("plaid", "1", "1", "#B58B63", "#7A5A3C") + lin("cup", "1", "1", "#7FD3F5", "#2B7BA8") + lin("horn", "1", "1", "#FFE59A", "#D9A82A") +
    `<radialGradient id="${u("duck")}" cx=".35" cy=".3" r=".9">${stop("0", "#FFE98A")}${stop("1", "#F0B429")}</radialGradient>` +
    `<filter id="${u("bl")}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>`;
  const svg = `<svg viewBox="0 0 100 100" width="${size}" ${typeof size === "number" ? `height="${size}"` : ""} role="img" aria-label="${Lk.n}" style="display:block">${defs}<g clip-path="${f("c")}">` +
    `<rect width="100" height="100" fill="${f("bg")}"/><ellipse cx="50" cy="96" rx="36" ry="6" fill="rgba(0,0,0,.2)" filter="${f("bl")}"/>${back}` +
    `<path d="M8 100 Q10 74 36 70 L64 70 Q90 74 92 100Z" fill="${f("shirt")}"/><path d="M17 100 Q19 82 34 75" stroke="${W(0.28)}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M42 70 L50 80 L58 70Z" fill="${sd}" opacity=".55"/>` +
    `<rect x="43" y="60" width="14" height="15" rx="6" fill="${sk}"/><ellipse cx="50" cy="69" rx="13" ry="4.5" fill="rgba(0,0,0,.22)" filter="${f("bl")}"/>${mid}` +
    `<ellipse cx="28.5" cy="52" rx="4.2" ry="5.2" fill="${f("skin")}"/><ellipse cx="71.5" cy="52" rx="4.2" ry="5.2" fill="${f("skin")}"/><ellipse cx="50" cy="48" rx="22" ry="23.5" fill="${f("skin")}"/><ellipse cx="41" cy="31" rx="9" ry="4.6" fill="${W(0.2)}" transform="rotate(-24 41 31)"/>` +
    `<circle cx="35" cy="57" r="4.6" fill="rgba(255,110,120,.34)" filter="${f("bl")}"/><circle cx="65" cy="57" r="4.6" fill="rgba(255,110,120,.34)" filter="${f("bl")}"/>${freckles}${pre}` +
    `<ellipse cx="41" cy="49" rx="3.4" ry="4" fill="#1d1a1a"/><ellipse cx="59" cy="49" rx="3.4" ry="4" fill="#1d1a1a"/><circle cx="42.3" cy="47.4" r="1.3" fill="#fff"/><circle cx="60.3" cy="47.4" r="1.3" fill="#fff"/><circle cx="40" cy="51" r=".7" fill="${W(0.7)}"/><circle cx="58" cy="51" r=".7" fill="${W(0.7)}"/>${brows}` +
    `<ellipse cx="50" cy="55" rx="2.3" ry="1.7" fill="${sk}" opacity=".55"/><ellipse cx="49.4" cy="54.4" rx=".9" ry=".6" fill="${W(0.6)}"/>${mouth()}${hairFront}${post}</g></svg>`;
  return <span style={{ display: "block", width: size, lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
