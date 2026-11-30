import { useMemo, useState } from "react";
import { useParams } from "react-router";
import { MessageSquare, Send, ShieldAlert, ListChecks, MessageCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useMessagesQuery,
  useSendMessage,
  useDeleteMessage,
  type ChatCategory,
  type ChatMessage,
} from "@/hooks/use-chat";
import { useAuth } from "@/provider/auth-context";

const CATEGORIES: { key: ChatCategory; Icon: typeof MessageCircle; badge: string }[] = [
  {
    key: "General",
    Icon: MessageCircle,
    badge: "bg-violet-100 text-violet-800 dark:bg-violet-950/40 dark:text-violet-300",
  },
  {
    key: "Task Suggestion",
    Icon: ListChecks,
    badge:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  {
    key: "Risk Awareness",
    Icon: ShieldAlert,
    badge: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  },
];
const CAT_META = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

const initials = (name?: string) =>
  (name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const fmt = (iso: string) => {
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

const TeamsChat = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const { data, isLoading, isError } = useMessagesQuery(projectId!);
  const send = useSendMessage(projectId!);
  const del = useDeleteMessage(projectId!);

  const [filter, setFilter] = useState<ChatCategory | "All">("All");
  const [text, setText] = useState("");
  const [category, setCategory] = useState<ChatCategory>("General");

  const messages = data?.messages ?? [];
  const canManage = data?.permissions?.canManage ?? false;

  const counts = useMemo(() => {
    const c: Record<string, number> = {
      All: messages.length,
      General: 0,
      "Task Suggestion": 0,
      "Risk Awareness": 0,
    };
    messages.forEach((m) => c[m.category]++);
    return c;
  }, [messages]);

  if (isLoading) return <Loader />;
  if (isError) return <div className="text-muted-foreground">Unable to load chat</div>;

  const shown =
    filter === "All" ? messages : messages.filter((m) => m.category === filter);

  const post = () => {
    if (!text.trim()) return;
    send.mutate(
      { text: text.trim(), category },
      {
        onSuccess: () => setText(""),
        onError: () => toast.error("Failed to post message"),
      }
    );
  };

  const canDelete = (m: ChatMessage) =>
    canManage || (!!m.sender && m.sender._id === user?._id);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 flex-wrap">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <MessageSquare className="size-6 text-violet-600 dark:text-violet-400" />
          Teams Chat
        </h1>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 dark:bg-violet-950/40 dark:text-violet-300">
          {messages.length} message{messages.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* Category filter tabs */}
      <div className="flex flex-wrap gap-2">
        {(["All", "Task Suggestion", "Risk Awareness", "General"] as const).map(
          (t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`text-sm font-medium rounded-full border px-3 py-1 transition-colors ${
                filter === t
                  ? "bg-violet-600 text-white border-violet-600"
                  : "bg-card text-foreground/80 border-border hover:bg-muted"
              }`}
            >
              {t === "All" ? "All" : t} ({counts[t]})
            </button>
          )
        )}
      </div>

      {/* Thread */}
      <Card className="shadow-md">
        <CardContent className="pt-6">
          {shown.length === 0 ? (
            <p className="text-base text-muted-foreground italic py-6 text-center">
              {messages.length === 0
                ? "No messages yet — start the conversation."
                : `No ${filter} messages.`}
            </p>
          ) : (
            <ul className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
              {shown.map((m) => {
                const meta = CAT_META[m.category];
                const Icon = meta.Icon;
                return (
                  <li key={m._id} className="flex gap-3">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300 text-xs font-bold">
                      {initials(m.sender?.name)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">
                          {m.sender?.name || "Unknown"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded ${meta.badge}`}
                        >
                          <Icon className="size-3" /> {m.category}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {fmt(m.createdAt)}
                        </span>
                        {canDelete(m) && (
                          <button
                            onClick={() =>
                              del.mutate(m._id, {
                                onError: () =>
                                  toast.error("Failed to delete message"),
                              })
                            }
                            title="Delete message"
                            className="ml-auto text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-[15px] text-foreground/90 whitespace-pre-wrap mt-0.5">
                        {m.text}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Post form */}
      <Card className="shadow-md">
        <CardContent className="pt-6 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Category:
            </span>
            <Select value={category} onValueChange={(v) => setCategory(v as ChatCategory)}>
              <SelectTrigger className="w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.key} value={c.key}>
                    {c.key}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2 items-end">
            <Textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  post();
                }
              }}
              placeholder="Share a message, suggest a task, or flag a risk concern…"
              className="resize-none"
            />
            <Button onClick={post} disabled={send.isPending || !text.trim()}>
              <Send className="size-4 mr-2" /> Post
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Ctrl + Enter to post</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default TeamsChat;
