import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/hooks/use-vetting";
import { useMyAvatar, useSaveMyAvatar } from "@/hooks/use-performance";
import { useUpdateUserProfile } from "@/hooks/use-user";
import { resizeImage } from "@/lib/resize-image";
import { useAuth } from "@/provider/auth-context";
import type { User } from "@/types";
import { AVATAR_IDS, CartoonAvatar, PEOPLE_IDS, RepPicture } from "./avatars";
import { MODERN, MODERN_IDS, isModernId, modernName } from "./avatars-modern";

// "My picture", on the Profile page: upload or remove a real photo (the account's profile picture, shown across SLiM),
// and choose an avatar (robot, bug, creature or person). The photo wins when there is one, then the avatar, then the initial.
export function PictureSettings({ user }: { user: User }) {
  const { updateUser } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const { data: mine } = useMyAvatar();
  const saveAvatar = useSaveMyAvatar();
  const saveProfile = useUpdateUserProfile();
  const photo = user.profilePicture || "";
  const hasPhoto = !!photo;

  const savePhoto = (profilePicture: string, done: string) =>
    saveProfile.mutate({ name: user.name, profilePicture }, {
      onSuccess: () => {
        updateUser({ profilePicture });
        qc.invalidateQueries({ queryKey: ["user"] });
        qc.invalidateQueries({ queryKey: ["users"] });
        qc.invalidateQueries({ queryKey: ["performance"] });
        toast.success(done);
      },
      onError: (e) => toast.error(errorMessage(e)),
    });

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please choose a picture file (JPG, PNG or WebP)"); return; }
    let dataUrl: string;
    try { dataUrl = await resizeImage(file, 256, true); } catch { toast.error("Could not read that picture"); return; }
    savePhoto(dataUrl, "Photo saved");
  };

  const choose = (id: string, done: string) => saveAvatar.mutate(id, { onSuccess: () => toast.success(done), onError: (e) => toast.error(errorMessage(e)) });
  const chosen = mine?.avatar && AVATAR_IDS.includes(mine.avatar) ? mine.avatar : "";
  const initial = (user.name || "?").trim().charAt(0).toUpperCase();
  const groups: { title: string; ids: string[] }[] = [
    ...(["Robots", "Bugs", "Creatures and shapes"] as const).map((g) => ({ title: g, ids: MODERN_IDS.filter((_, i) => MODERN[i].group === g) })),
    { title: "People", ids: PEOPLE_IDS },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-lg border bg-muted/30 p-3">
        <div className="size-24 shrink-0 overflow-hidden rounded-full border bg-background">
          {hasPhoto ? <RepPicture name={user.name} photo={photo} round />
            : chosen ? <CartoonAvatar id={chosen} size="100%" round />
            : <div className="flex size-full items-center justify-center bg-primary text-3xl font-semibold text-primary-foreground" aria-label="Your initial">{initial}</div>}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-medium">{hasPhoto ? "Showing your photo" : chosen ? "Showing your avatar" : "Showing your initial"}</p>
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a photo" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
            <Button type="button" size="sm" className="gap-1.5" disabled={saveProfile.isPending} onClick={() => fileRef.current?.click()}><Upload className="size-4" aria-hidden="true" />{hasPhoto ? "Replace photo" : "Upload photo"}</Button>
            {hasPhoto && <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={saveProfile.isPending} onClick={() => savePhoto("", "Photo removed")}><Trash2 className="size-4" aria-hidden="true" />Remove photo</Button>}
            {!hasPhoto && chosen && <Button type="button" size="sm" variant="outline" disabled={saveAvatar.isPending} onClick={() => choose("", "Avatar removed")}>Use my initial instead</Button>}
          </div>
          <p className="text-xs text-muted-foreground">Your picture shows next to your name across SLiM: the top bar, comments and the Performance pages. Leave it empty to show your initial. Performance pages use an automatic character until you choose one.</p>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium">Or choose an avatar</p>
        <p className="mb-2 text-sm text-muted-foreground">{hasPhoto ? "A photo is showing. Remove your photo to pick an avatar." : "Pick a robot, a bug, a creature or a person."}</p>
        <div className={`max-h-[52vh] space-y-3 overflow-y-auto p-1 ${hasPhoto ? "pointer-events-none opacity-40" : ""}`} aria-disabled={hasPhoto}>
          {groups.map((grp) => (
            <div key={grp.title}>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">{grp.title}</p>
              <div className="grid grid-cols-6 gap-3 sm:grid-cols-8 lg:grid-cols-12" role="radiogroup" aria-label={grp.title}>
                {grp.ids.map((id) => (
                  <button
                    key={id} type="button" role="radio" aria-checked={id === chosen} aria-label={isModernId(id) ? modernName(id) : `Character ${id.slice(1)}`} tabIndex={hasPhoto ? -1 : 0}
                    className={`overflow-hidden rounded-xl border-2 transition-transform hover:scale-105 ${id === chosen ? "border-primary ring-2 ring-primary/40" : "border-transparent"}`}
                    disabled={saveAvatar.isPending || hasPhoto}
                    onClick={() => choose(id, "Avatar saved")}
                  >
                    <CartoonAvatar id={id} size="100%" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
