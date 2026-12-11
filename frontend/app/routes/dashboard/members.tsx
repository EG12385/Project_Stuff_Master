import { useRef, useState } from "react";
import { Camera, Copy, Mail, Pencil, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  useGetUsersQuery, useAdminUpdateUser, useUpdateUserProfile,
  useInviteUser, useResendInvite, type MemberSettings,
} from "@/hooks/use-user";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/provider/auth-context";
import type { User } from "@/types";
import { SPECIAL_PERMISSION_GROUPS } from "@/lib/special-permissions";
import { SECTIONS, TITLES } from "@/lib/access";
import { useTwoFactorReset } from "@/hooks/use-two-factor";
import { AccessRequestsPanel } from "@/components/access/access-requests-panel";

/* ---- Taxonomy (kept here for now; will move to a shared constant later) ---- */
const ROLES = [
  { v: "superadmin", l: "Super Admin" },
  { v: "admin", l: "Admin" },
  { v: "user", l: "Staff" },
  { v: "client", l: "Client" },
];
const REGIONS = ["North", "South"];
const DEPARTMENTS = ["Finance", "Operations", "Commercial", "Enterprise", "Support", "Service Edge", "Projects"];
// What a department is called on screen. The stored value stays the same (it is how a member is matched to a division).
const DEPT_LABEL: Record<string, string> = { Support: "Channel Support", "Service Edge": "Direct Support" };
const deptLabel = (d: string) => DEPT_LABEL[d] ?? d;

const ROLE_BADGE: Record<string, string> = {
  superadmin: "bg-violet-100 text-violet-800 dark:bg-violet-950/40 dark:text-violet-300",
  admin: "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
  user: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  client: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
};
const ROLE_LABEL: Record<string, string> = Object.fromEntries(ROLES.map((r) => [r.v, r.l]));

// What to tell the person when a save fails: the server's message, or a plain reason if it never answered / rejected the form.
const errText = (e: any, fallback: string) => {
  if (!e?.response) return `${fallback}: the server did not answer (it may be restarting). Please try again in a few seconds.`;
  const d = e.response.data;
  if (typeof d?.message === "string") return d.message;
  const first = Array.isArray(d?.errors) ? d.errors[0] : Array.isArray(d) ? d[0] : null;
  const msg = first?.message ?? first?.errors?.issues?.[0]?.message;
  return msg ? `${fallback}: ${msg}` : fallback;
};

const initials = (name?: string) =>
  (name || "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

const resizeImage = (file: File, max = 256): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

/* ---- Small toggle-chip multi-select ---- */
const ChipToggle = ({
  options, selected, onToggle,
}: {
  options: { v: string; l: string }[]; selected: string[]; onToggle: (v: string) => void;
}) => (
  <div className="flex flex-wrap gap-1.5">
    {options.map((o) => {
      const active = selected.includes(o.v);
      return (
        <button
          key={o.v}
          type="button"
          onClick={() => onToggle(o.v)}
          className={`t-small font-semibold px-2.5 py-1 rounded-full border transition-colors ${
            active ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground/90 hover:bg-muted"
          }`}
        >
          {o.l}
        </button>
      );
    })}
  </div>
);

type Form = {
  name: string; email: string; role: string;
  regions: string[]; departments: string[]; title: string;
  modules: Record<string, boolean>;
  specialPermissions: Record<string, boolean>;
  reportsTo: string;
};
const emptyForm = (): Form => ({
  name: "", email: "", role: "user",
  regions: [], departments: [], title: "", modules: {}, specialPermissions: {}, reportsTo: "",
});

/* ---- Shared attribute fields (invite + edit) ---- */
const AttributeFields = ({ form, set, people, selfId }: { form: Form; set: (f: Partial<Form>) => void; people?: User[]; selfId?: string }) => {
  const toggle = (key: "regions" | "departments") => (v: string) =>
    set({ [key]: form[key].includes(v) ? form[key].filter((x) => x !== v) : [...form[key], v] } as Partial<Form>);
  const toggleModule = (k: string) =>
    set({ modules: { ...form.modules, [k]: !form.modules[k] } });
  const toggleSpecial = (k: string) => {
    const next = { ...form.specialPermissions };
    if (next[k]) delete next[k]; else next[k] = true;
    set({ specialPermissions: next });
  };

  return (
    <div className="space-y-4 [&>*]:border-t [&>*]:pt-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="t-h3 text-foreground">Role / Tier</label>
          <Select value={form.role} onValueChange={(v) => set({ role: v })}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{ROLES.map((r) => <SelectItem key={r.v} value={r.v}>{r.l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <label className="t-h3 text-foreground">Title</label>
          <Select value={form.title || "none"} onValueChange={(v) => set({ title: v === "none" ? "" : v })}>
            <SelectTrigger className="w-full"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">—</SelectItem>
              {TITLES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      {people && (
        <div className="space-y-1">
          <label className="t-h3 text-foreground">Reports to</label>
          <Select value={form.reportsTo || "none"} onValueChange={(v) => set({ reportsTo: v === "none" ? "" : v })}>
            <SelectTrigger className="w-full"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">—</SelectItem>
              {people.filter((u) => u._id !== selfId && u.status !== "disabled" && (u.title === "Manager" || u._id === form.reportsTo)).map((u) => <SelectItem key={u._id} value={u._id}>{u.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="t-small text-muted-foreground">Their manager (people with the title Manager). A CRM's or CEL's page in Performance is open to them, this person and admins.</p>
        </div>
      )}
      <div className="space-y-1">
        <label className="t-h3 text-foreground">Regions</label>
        <ChipToggle options={REGIONS.map((r) => ({ v: r, l: r }))} selected={form.regions} onToggle={toggle("regions")} />
      </div>
      <div className="space-y-1">
        <label className="t-h3 text-foreground">Departments</label>
        <ChipToggle options={DEPARTMENTS.map((d) => ({ v: d, l: deptLabel(d) }))} selected={form.departments} onToggle={toggle("departments")} />
      </div>
      <div className="space-y-1">
        <label className="t-h3 text-foreground">Section access</label>
        <p className="t-small text-muted-foreground">Only the sections ticked show in this person's menu. Dashboard and Performance always show (in Performance, the divisions follow their department and region). Admins see every section. Members is for admins only.</p>
        <ChipToggle
          options={SECTIONS.map((m) => ({ v: m.k, l: m.l }))}
          selected={SECTIONS.filter((m) => form.modules[m.k]).map((m) => m.k)}
          onToggle={toggleModule}
        />
      </div>
      {form.role !== "client" && (
        <>
        <div className="space-y-2">
          <div>
            <label className="t-h3 text-foreground">Tools Permissions</label>
            <p className="t-small text-muted-foreground">Edit rights for the tools. This is separate from which sections a member can view.</p>
          </div>
          {SPECIAL_PERMISSION_GROUPS.filter((g) => g.area === "tools").map((g) => (
            <div key={g.id} className="space-y-1.5 rounded-lg border p-3">
              <p className="t-body font-semibold text-foreground">{g.title}</p>
              <p className="t-small text-muted-foreground">{g.hint}</p>
              <ChipToggle
                options={g.options.map((o) => ({ v: o.key, l: o.label }))}
                selected={g.options.filter((o) => form.specialPermissions[o.key]).map((o) => o.key)}
                onToggle={toggleSpecial}
              />
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <div>
            <label className="t-h3 text-foreground">Vetting permissions</label>
            <p className="t-small text-muted-foreground">For the vetting officers and directors.</p>
          </div>
          {SPECIAL_PERMISSION_GROUPS.filter((g) => g.area === "vetting").map((g) => (
            <div key={g.id} className="space-y-1.5 rounded-lg border p-3">
              <p className="t-body font-semibold text-foreground">{g.title}</p>
              <p className="t-small text-muted-foreground">{g.hint}</p>
              <ChipToggle
                options={g.options.map((o) => ({ v: o.key, l: o.label }))}
                selected={g.options.filter((o) => form.specialPermissions[o.key]).map((o) => o.key)}
                onToggle={toggleSpecial}
              />
            </div>
          ))}
        </div>
        </>
      )}
    </div>
  );
};

const InviteDialog = ({ onClose }: { onClose: () => void }) => {
  const [form, setForm] = useState<Form>(emptyForm());
  const set = (f: Partial<Form>) => setForm((prev) => ({ ...prev, ...f }));
  const invite = useInviteUser();
  const { data: people } = useGetUsersQuery();
  const [link, setLink] = useState<string | null>(null);

  const submit = () => {
    if (!form.name.trim() || !form.email.trim()) { toast.error("Name and email are required"); return; }
    const { reportsTo, ...rest } = form;
    invite.mutate(
      { ...(rest as MemberSettings), ...(reportsTo ? { reportsTo } : {}), email: form.email.trim(), name: form.name.trim() },
      {
        onSuccess: (res) => { setLink(res.inviteLink); toast.success("Invite created"); },
        onError: (e: any) => toast.error(errText(e, "Failed to invite")),
      }
    );
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px] max-h-[88vh] overflow-y-auto bg-card">
        <DialogHeader><DialogTitle className="t-h2">Invite Member</DialogTitle></DialogHeader>
        {link ? (
          <div className="space-y-3">
            <p className="t-small text-foreground/90">Invite created. Send this set-password link to the member (it was also emailed if email is configured):</p>
            <div className="flex gap-2">
              <Input readOnly value={link} className="t-small" />
              <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(link); toast.success("Link copied"); }}>
                <Copy className="size-4" />
              </Button>
            </div>
            <DialogFooter><Button onClick={onClose}>Done</Button></DialogFooter>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="t-h3 text-foreground">Full name *</label>
                <Input value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Jane Doe" />
              </div>
              <div className="space-y-1">
                <label className="t-h3 text-foreground">Email *</label>
                <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="name@ictglobe.com" />
              </div>
            </div>
            <AttributeFields form={form} set={set} people={people} />
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={submit} disabled={invite.isPending}>
                {invite.isPending ? "Inviting…" : "Send Invite"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

const EditDialog = ({ user, onClose }: { user: User; onClose: () => void }) => {
  const { user: me, isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const reset2fa = useTwoFactorReset();
  const [form, setForm] = useState<Form>({
    name: user.name, email: user.email, role: user.role,
    regions: user.regions ?? [], departments: user.departments ?? [],
    title: user.title ?? "", modules: user.modules ?? {},
    specialPermissions: user.specialPermissions ?? {}, reportsTo: (user.reportsTo as string) ?? "",
  });
  const set = (f: Partial<Form>) => setForm((prev) => ({ ...prev, ...f }));
  const update = useAdminUpdateUser();
  const { data: people } = useGetUsersQuery();
  const isSelf = user._id === me?._id;
  const isBlocked = user.status === "disabled";

  const save = () => {
    const { email: _e, reportsTo, ...rest } = form;
    update.mutate(
      { id: user._id, data: { ...rest, reportsTo: reportsTo || null } as MemberSettings },
      {
        onSuccess: () => { toast.success("Member updated"); onClose(); },
        onError: (e: any) => toast.error(errText(e, "Failed to update")),
      }
    );
  };

  // For someone who lost their phone and their recovery codes: they set it up again at next sign-in.
  const resetTwoFactor = () => {
    if (!window.confirm(`Switch off two-factor authentication for ${user.name}? They will need to set it up again.`)) return;
    reset2fa.mutate(user._id, {
      onSuccess: () => { toast.success("Two-factor authentication reset"); qc.invalidateQueries({ queryKey: ["users"] }); onClose(); },
      onError: (e: any) => toast.error(errText(e, "Failed to reset")),
    });
  };

  const toggleBlock = () => {
    update.mutate(
      { id: user._id, data: { status: isBlocked ? "active" : "disabled" } },
      {
        onSuccess: () => { toast.success(isBlocked ? "Member unblocked" : "Member blocked"); onClose(); },
        onError: (e: any) => toast.error(errText(e, "Failed to update")),
      }
    );
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px] max-h-[88vh] overflow-y-auto bg-card">
        <DialogHeader><DialogTitle className="t-h2">Edit — {user.name}</DialogTitle></DialogHeader>
        <p className="t-small text-foreground/90">
          {user.email}{isBlocked && <span className="ml-2 text-red-600 font-semibold">· Blocked</span>}
        </p>
        <AttributeFields form={form} set={set} people={people} selfId={user._id} />
        {isSuperAdmin && !isSelf && user.is2FAEnabled && (
          <div className="flex items-center justify-between gap-3 rounded-md border p-3 t-small">
            <span>Two-factor authentication is on for this member.</span>
            <Button variant="outline" size="sm" onClick={resetTwoFactor} disabled={reset2fa.isPending}>Reset 2FA</Button>
          </div>
        )}
        <DialogFooter className="sm:justify-between gap-2">
          {isSelf ? <span className="t-small text-muted-foreground self-center">You can't block your own account.</span> : (
            <Button variant={isBlocked ? "outline" : "destructive"} onClick={toggleBlock} disabled={update.isPending}>
              {isBlocked ? "Unblock member" : "Block member"}
            </Button>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={save} disabled={update.isPending}>{update.isPending ? "Saving…" : "Save Changes"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const EditableAvatar = ({
  user, size, canEdit, onPick, busy,
}: {
  user: User; size: number; canEdit: boolean; onPick: (f: File) => void; busy: boolean;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <Avatar className="bg-slate-500" style={{ width: size, height: size }}>
        <AvatarImage src={user.profilePicture} alt={user.name} />
        <AvatarFallback className="uppercase">{initials(user.name)}</AvatarFallback>
      </Avatar>
      {canEdit && (
        <>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            title="Change profile picture"
            className={`absolute -bottom-1 -right-1 grid place-items-center rounded-full bg-primary text-primary-foreground shadow ring-2 ring-background hover:bg-blue-700 disabled:opacity-60 ${size < 60 ? "size-5" : "size-7"}`}
          >
            <Camera className={size < 60 ? "size-3" : "size-3.5"} />
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }}
          />
        </>
      )}
    </div>
  );
};

const Members = () => {
  const { user: me, isSuperAdmin } = useAuth();
  const { data: users, isLoading } = useGetUsersQuery();
  const updateUser = useAdminUpdateUser();
  const updateOwnProfile = useUpdateUserProfile();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [filter, setFilter] = useState("all");
  const [sentLink, setSentLink] = useState<{ name: string; link: string; emailed: boolean } | null>(null);
  const resend = useResendInvite();

  if (isLoading) return <Loader />;

  const all = users ?? [];
  const q = search.trim().toLowerCase();
  const matchesSearch = (u: User) =>
    !q ||
    [u.name, u.email, ROLE_LABEL[u.role ?? "user"], u.title, ...(u.regions ?? []), ...(u.departments ?? []).flatMap((d) => [d, deptLabel(d)])]
      .some((t) => t?.toLowerCase().includes(q));
  const FILTERS: { key: string; label: string; test: (u: User) => boolean }[] = [
    { key: "all", label: "All", test: () => true },
    ...ROLES.map((r) => ({ key: r.v, label: r.l, test: (u: User) => (u.role ?? "user") === r.v })),
    { key: "invited", label: "Invited", test: (u) => u.status === "invited" },
    { key: "blocked", label: "Blocked", test: (u) => u.status === "disabled" },
  ];
  const activeFilter = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const filtered = all.filter((u) => matchesSearch(u) && activeFilter.test(u));

  const sendAgain = (u: User) =>
    resend.mutate(u._id, {
      onSuccess: (res) => setSentLink({ name: u.name, link: res.inviteLink, emailed: res.emailed }),
      onError: (e: any) => toast.error(errText(e, "Failed to resend the invite")),
    });

  const canEditPicture = (u: User) => isSuperAdmin || u._id === me?._id;

  const handlePick = async (u: User, file: File) => {
    setUploadingId(u._id);
    let dataUrl: string;
    try { dataUrl = await resizeImage(file); }
    catch { toast.error("Couldn't read that image"); setUploadingId(null); return; }
    const onDone = {
      onSuccess: () => { toast.success("Profile picture updated"); qc.invalidateQueries({ queryKey: ["users"] }); },
      onError: (e: any) => toast.error(errText(e, "Failed to update picture")),
      onSettled: () => setUploadingId(null),
    };
    if (u._id === me?._id) {
      updateOwnProfile.mutate({ name: u.name, profilePicture: dataUrl } as any, onDone);
    } else {
      updateUser.mutate({ id: u._id, data: { profilePicture: dataUrl } }, onDone);
    }
  };

  const RoleBadge = ({ role }: { role?: string }) => (
    <span className={`t-small font-semibold px-2 py-0.5 rounded-full ${ROLE_BADGE[role ?? "user"] ?? ROLE_BADGE.user}`}>
      {ROLE_LABEL[role ?? "user"] ?? role}
    </span>
  );

  // Region / department / title chips + an "invited" flag.
  const Attributes = ({ u }: { u: User }) => {
    const bits = [...(u.regions ?? []), ...(u.departments ?? []).map(deptLabel)];
    if (!bits.length && !u.title && u.status !== "invited" && u.status !== "disabled" && !u.is2FAEnabled) return null;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {u.status === "invited" && (
          <span className="t-small font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300">Invited</span>
        )}
        {u.status === "disabled" && (
          <span className="t-small font-semibold px-1.5 py-0.5 rounded bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300">Blocked</span>
        )}
        {u.is2FAEnabled && (
          <span className="t-small font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">2FA on</span>
        )}
        {u.title && <span className="t-small px-1.5 py-0.5 rounded bg-muted text-foreground/90">{u.title}</span>}
        {bits.map((b) => (
          <span key={b} className="t-small px-1.5 py-0.5 rounded bg-muted text-foreground/90">{b}</span>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start md:items-center justify-between gap-3">
        <div>
          <h1 className="t-h1">Members</h1>
          <p className="t-small text-muted-foreground">
            {isSuperAdmin ? "All users on the system — invite and manage settings." : "All users on the system and how they're assigned."}
          </p>
        </div>
        {isSuperAdmin && (
          <Button onClick={() => setInviting(true)}>
            <UserPlus className="size-4 mr-2" /> Invite Member
          </Button>
        )}
      </div>

      {isSuperAdmin && <AccessRequestsPanel />}

      <Input
        placeholder="Search by name, email, role, department or region…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-md"
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter members">
        {FILTERS.filter((f) => f.key === "all" || all.some(f.test)).map((f) => {
          const on = f.key === filter;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`t-small font-semibold px-3 py-1 rounded-full border transition-colors ${on ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground hover:bg-muted"}`}
            >
              {f.label} <span className="tabular-nums opacity-80">{all.filter(f.test).length}</span>
            </button>
          );
        })}
      </div>

      <Tabs defaultValue="list">
        <TabsList>
          <TabsTrigger value="list">List View</TabsTrigger>
          <TabsTrigger value="board">Board View</TabsTrigger>
        </TabsList>

        {/* LIST VIEW */}
        <TabsContent value="list">
          <Card>
            <CardHeader>
              <CardTitle>Members</CardTitle>
              <CardDescription>{filtered.length} of {all.length} users</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y">
                {filtered.map((u) => (
                  <div key={u._id} className="flex flex-col md:flex-row md:items-center justify-between p-4 gap-3">
                    <div className="flex items-center gap-4 min-w-0">
                      <EditableAvatar user={u} size={44} canEdit={canEditPicture(u)} busy={uploadingId === u._id} onPick={(f) => handlePick(u, f)} />
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">{u.name}</p>
                        <p className="t-small text-muted-foreground truncate">{u.email}</p>
                        <div className="mt-1"><Attributes u={u} /></div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <RoleBadge role={u.role} />
                      {isSuperAdmin && u.status === "invited" && (
                        <Button variant="outline" size="sm" onClick={() => sendAgain(u)} disabled={resend.isPending}>
                          <Mail className="size-3.5 mr-1" /> {resend.isPending && resend.variables === u._id ? "Sending…" : "Resend invite"}
                        </Button>
                      )}
                      {isSuperAdmin && (
                        <Button variant="outline" size="sm" onClick={() => setEditing(u)}>
                          <Pencil className="size-3.5 mr-1" /> Edit
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                {filtered.length === 0 && (
                  <p className="py-8 text-center text-muted-foreground">No users match your search.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* BOARD VIEW */}
        <TabsContent value="board">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((u) => (
              <Card key={u._id}>
                <CardContent className="p-6 flex flex-col items-center text-center gap-3">
                  <EditableAvatar user={u} size={80} canEdit={canEditPicture(u)} busy={uploadingId === u._id} onPick={(f) => handlePick(u, f)} />
                  <div>
                    <h3 className="t-h4 text-foreground">{u.name}</h3>
                    <p className="t-small text-muted-foreground break-words">{u.email}</p>
                  </div>
                  <RoleBadge role={u.role} />
                  <Attributes u={u} />
                  {isSuperAdmin && u.status === "invited" && (
                    <Button variant="outline" size="sm" onClick={() => sendAgain(u)} disabled={resend.isPending}>
                      <Mail className="size-3.5 mr-1" /> {resend.isPending && resend.variables === u._id ? "Sending…" : "Resend invite"}
                    </Button>
                  )}
                  {isSuperAdmin && (
                    <Button variant="outline" size="sm" onClick={() => setEditing(u)}>
                      <Pencil className="size-3.5 mr-1" /> Edit
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
            {filtered.length === 0 && (
              <p className="col-span-full py-8 text-center text-muted-foreground">No users match your search.</p>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {inviting && <InviteDialog onClose={() => setInviting(false)} />}
      {editing && <EditDialog user={editing} onClose={() => setEditing(null)} />}
      {sentLink && (
        <Dialog open onOpenChange={(o) => !o && setSentLink(null)}>
          <DialogContent className="sm:max-w-[560px] bg-card">
            <DialogHeader><DialogTitle className="t-h2">Invite sent to {sentLink.name}</DialogTitle></DialogHeader>
            <p className="t-body">
              {sentLink.emailed ? "A new set-password link was emailed. It works for 7 days. You can also send it yourself:" : "The email could not be sent, so please send this set-password link yourself. It works for 7 days:"}
            </p>
            <div className="flex gap-2">
              <Input readOnly value={sentLink.link} className="t-small" />
              <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(sentLink.link); toast.success("Link copied"); }}>
                <Copy className="size-4" />
              </Button>
            </div>
            <DialogFooter><Button onClick={() => setSentLink(null)}>Done</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default Members;
