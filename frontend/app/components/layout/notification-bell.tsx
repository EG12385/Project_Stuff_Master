import { Bell, CheckCheck, ClipboardCheck, KeyRound, ListTodo, StickyNote, BellRing, Info } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, type AppNotification } from "@/hooks/use-notifications";

const ICONS: Record<AppNotification["kind"], typeof Bell> = { vetting: ClipboardCheck, access: KeyRound, task: ListTodo, reminder: BellRing, note: StickyNote, update: Info };

const ago = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
};

/* The bell in the top menu: personal updates, tasks, reminders and notes addressed to the signed-in person.
   Anything can be sent here with notify() on the server (backend/libs/notify.js). It refreshes every minute. */
export function NotificationBell() {
  const { data } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const unread = data?.unread ?? 0;

  const open = (n: AppNotification) => {
    setMenuOpen(false); // the list is plain buttons, so close it ourselves
    if (!n.read) markRead.mutate(n.id);
    if (n.link) navigate(n.link);
  };

  return (
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" title="Notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative">
          <Bell />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold leading-none text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(24rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" disabled={unread === 0} onClick={() => markAll.mutate()}>
            <CheckCheck className="size-3.5" />Mark all read
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {(data?.items ?? []).length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing yet. Updates, tasks, reminders and notes for you will show here.</p>
          ) : (
            data!.items.map((n) => {
              const Icon = ICONS[n.kind] ?? Info;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => open(n)}
                  className={cn("flex w-full gap-3 border-b px-4 py-3 text-left last:border-b-0 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none", !n.read && "bg-blue-50/70 dark:bg-blue-950/20")}
                >
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm", !n.read && "font-semibold")}>{n.title}</span>
                    {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>}
                    <span className="mt-1 block text-[11px] text-muted-foreground">{n.fromName ? `${n.fromName} · ` : ""}{ago(n.createdAt)}</span>
                  </span>
                  {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />}
                </button>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
