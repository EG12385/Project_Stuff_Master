import { MODERN_IDS, ModernAvatar } from "./avatars-modern";

// The avatars are the twelve robots, bugs and creatures in avatars-modern.tsx, drawn in code so there is nothing to
// license. A rep with no chosen avatar gets one automatically (from their name) on the Performance pages.
export const AVATAR_IDS = MODERN_IDS;

export const avatarFor = (name: string, chosen?: string | null) => {
  if (chosen && AVATAR_IDS.includes(chosen)) return chosen;
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_IDS[h % AVATAR_IDS.length];
};

// A rep's picture: their real profile picture if they have one, otherwise the avatar (chosen or automatic).
export function RepPicture({ name, photo, chosen, round = false }: { name: string; photo?: string | null; chosen?: string | null; round?: boolean }) {
  if (photo) return <img src={photo} alt={`${name}`} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", borderRadius: round ? "50%" : undefined }} />;
  return <CartoonAvatar id={avatarFor(name, chosen)} size="100%" round={round} />;
}

export function CartoonAvatar({ id, size = 96, round = false }: { id: string; size?: number | string; round?: boolean }) {
  return <ModernAvatar id={id} size={size} round={round} />;
}
