import { useState } from "react";
import {
  Banknote, Briefcase, Building2, Cog, FolderKanban, LifeBuoy, MessageSquare,
  Send, ShoppingCart, Trash2, Wifi,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  useExcoMessagesQuery, useSendExcoMessage, useDeleteExcoMessage,
  type ExcoMessage,
} from "@/hooks/use-exco";
import { useAuth } from "@/provider/auth-context";

// Message tags — v1 iconography, kept compact. Separate from the division set.
const TAGS = [
  { key: "General", icon: MessageSquare, badge: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200" },
  { key: "Support", icon: LifeBuoy, badge: "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300" },
  { key: "Finance", icon: Banknote, badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" },
  { key: "Operations", icon: Cog, badge: "bg-violet-100 text-violet-800 dark:bg-violet-950/40 dark:text-violet-300" },
  { key: "Commercial", icon: Briefcase, badge: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300" },
  { key: "Enterprise", icon: Building2, badge: "bg-cyan-100 text-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-300" },
  { key: "Procurement", icon: ShoppingCart, badge: "bg-pink-100 text-pink-800 dark:bg-pink-950/40 dark:text-pink-300" },
  { key: "Connectivity", icon: Wifi, badge: "bg-teal-100 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300" },
  { key: "Projects", icon: FolderKanban, badge: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300" },
];
const TAG_MAP = Object.fromEntries(TAGS.map((t) => [t.key, t]));

const initials = (name?: string) =>
  (name || "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

const fmt = (iso: string) => {
  try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
  catch { return ""; }
};

const TagChip = ({ tag, className = "" }: { tag: string; className?: string }) => {
  const t = TAG_MAP[tag] ?? TAG_MAP.General;
  const Icon = t.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${t.badge} ${className}`}>
      <Icon className="size-3" /> {t.key}
    </span>
  );
};

export const ExcoTeamChat = () => {
  const { user } = useAuth();
  const { data, isLoading } = useExcoMessagesQuery();
  const send = useSendExcoMessage();
  const del = useDeleteExcoMessage();
  const [text, setText] = useState("");
  const [tag, setTag] = useState("General");
  const [filter, setFilter] = useState<string | null>(null);

  const messages = data?.messages ?? [];
  const canManage = data?.permissions?.canManage ?? false;
  const canDelete = (m: ExcoMessage) => canManage || (!!m.sender && m.sender._id === user?._id);

  const countFor = (key: string) => messages.filter((m) => (m.tag ?? "General") === key).length;
  const shown = filter ? messages.filter((m) => (m.tag ?? "General") === filter) : messages;

  const post = () => {
    if (!text.trim()) return;
    send.mutate({ text: text.trim(), tag }, {
      onSuccess: () => setText(""),
      onError: () => toast.error("Failed to post message"),
    });
  };

  return (
    <Card id="exco-chat" className="shadow-md scroll-mt-20">
      <CardContent className="pt-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <MessageSquare className="size-5 text-violet-600 dark:text-violet-400" /> EXCO Message Board
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 dark:bg-violet-950/40 dark:text-violet-300">
            {messages.length} message{messages.length === 1 ? "" : "s"}
          </span>
        </h2>

        {/* Tag filter row with per-tag counts */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilter(null)}
            className={`text-[13px] font-semibold px-3.5 py-1.5 rounded-full border transition-colors ${
              filter === null ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground/70 hover:bg-muted"
            }`}
          >
            All ({messages.length})
          </button>
          {TAGS.map((t) => {
            const Icon = t.icon;
            const active = filter === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setFilter(active ? null : t.key)}
                className={`inline-flex items-center gap-1.5 text-[13px] font-semibold px-3.5 py-1.5 rounded-full border transition-colors ${
                  active ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground/70 hover:bg-muted"
                }`}
              >
                <Icon className="size-4" /> {t.key} ({countFor(t.key)})
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading messages…</p>
        ) : shown.length === 0 ? (
          <p className="text-base text-foreground/60 italic py-4 text-center">
            {messages.length === 0 ? "No messages yet — start the conversation." : "No messages with this tag."}
          </p>
        ) : (
          <ul className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
            {shown.map((m) => (
              <li key={m._id} className="flex gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300 text-xs font-bold">
                  {initials(m.sender?.name)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-foreground">{m.sender?.name || "Unknown"}</span>
                    <TagChip tag={m.tag ?? "General"} />
                    <span className="text-xs text-foreground/60">{fmt(m.createdAt)}</span>
                    {canDelete(m) && (
                      <button
                        onClick={() => del.mutate(m._id, { onError: () => toast.error("Failed to delete") })}
                        title="Delete message"
                        className="ml-auto text-foreground/50 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[15px] text-foreground whitespace-pre-wrap mt-0.5">{m.text}</p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Composer with tag dropdown */}
        <div className="border-t pt-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground/70">Tag:</span>
            <Select value={tag} onValueChange={setTag}>
              <SelectTrigger className="w-[190px] h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TAGS.map((t) => {
                  const Icon = t.icon;
                  return (
                    <SelectItem key={t.key} value={t.key}>
                      <span className="flex items-center gap-2"><Icon className="size-3.5" /> {t.key}</span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2 items-end">
            <Textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); post(); }
              }}
              placeholder={`Message the EXCO team… (tag: ${tag})`}
              className="resize-none"
            />
            <Button variant="outline" onClick={post} disabled={send.isPending || !text.trim()}>
              <Send className="size-4 mr-2" /> Post
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Ctrl + Enter to post · defaults to General if no tag picked</p>
        </div>
      </CardContent>
    </Card>
  );
};
