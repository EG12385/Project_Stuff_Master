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
import { AVATAR_IDS, CartoonAvatar, RepPicture, avatarFor } from "./avatars";

// "My picture", on the Profile page: upload or remove a real photo (the account's profile picture, shown across SLiM),
// and choose a character, which is shown on the Performance pages whenever there is no photo.
export function PictureSettings({ user }: { user: User }) {
  const { updateUser } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const { data: mine } = useMyAvatar();
  const saveAvatar = useSaveMyAvatar();
  const saveProfile = useUpdateUserProfile();
  const photo = user.profilePicture || "";
  const hasPhoto = !!photo;
  const current = avatarFor(user.name, mine?.avatar);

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
    try { dataUrl = await resizeImage(file); } catch { toast.error("Could not read that picture"); return; }
    savePhoto(dataUrl, "Photo saved");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-lg border bg-muted/30 p-3">
        <div className="size-24 shrink-0 overflow-hidden rounded-full border bg-background"><RepPicture name={user.name} photo={photo} chosen={mine?.avatar} round /></div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-medium">{hasPhoto ? "Showing your photo" : "Showing your character"}</p>
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a photo" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
            <Button type="button" size="sm" className="gap-1.5" disabled={saveProfile.isPending} onClick={() => fileRef.current?.click()}><Upload className="size-4" aria-hidden="true" />{hasPhoto ? "Replace photo" : "Upload photo"}</Button>
            {hasPhoto && <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={saveProfile.isPending} onClick={() => savePhoto("", "Photo removed")}><Trash2 className="size-4" aria-hidden="true" />Remove photo</Button>}
          </div>
          <p className="text-xs text-muted-foreground">Your photo shows next to your name across SLiM, including on the Performance pages.</p>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium">Or choose a character</p>
        <p className="mb-2 text-sm text-muted-foreground">{hasPhoto ? "Characters are used when there is no photo. Remove your photo to pick one." : "Shown on the Performance pages (division podium, your sales rep page) instead of a photo."}</p>
        <div className={`grid max-h-[46vh] grid-cols-6 gap-3 overflow-y-auto p-1 sm:grid-cols-8 lg:grid-cols-12 ${hasPhoto ? "pointer-events-none opacity-40" : ""}`} role="radiogroup" aria-label="Characters" aria-disabled={hasPhoto}>
          {AVATAR_IDS.map((id) => (
            <button
              key={id} type="button" role="radio" aria-checked={id === current} aria-label={`Character ${id.slice(1)}`} tabIndex={hasPhoto ? -1 : 0}
              className={`overflow-hidden rounded-xl border-2 transition-transform hover:scale-105 ${id === current ? "border-primary ring-2 ring-primary/40" : "border-transparent"}`}
              disabled={saveAvatar.isPending || hasPhoto}
              onClick={() => saveAvatar.mutate(id, { onSuccess: () => toast.success("Character saved"), onError: (e) => toast.error(errorMessage(e)) })}
            >
              <CartoonAvatar id={id} size="100%" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
