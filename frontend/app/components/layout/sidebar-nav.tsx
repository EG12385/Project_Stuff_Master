import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";
import type { LucideIcon } from "lucide-react";
import { Button } from "../ui/button";
import { useLocation, useNavigate } from "react-router";

interface SidebarNavProps extends React.HtmlHTMLAttributes<HTMLElement> {
  items: {
    title: string;
    href: string;
    icon: LucideIcon;
    /** a small count shown on the right (e.g. new vetting requests) */
    badge?: number;
    /** also highlight on sub-pages, e.g. /vetting/<id> */
    prefix?: boolean;
  }[];
  isCollapsed: boolean;
  currentWorkspace: Workspace | null;
  className?: string;
  // Project sub-menu hrefs already fully encode workspaceId/projectId in the
  // path, so they should navigate as-is rather than getting `?workspaceId=`
  // appended (which is only meaningful for the top-tier module links).
  appendWorkspaceParam?: boolean;
}
export const SidebarNav = ({
  items,
  isCollapsed,
  className,
  currentWorkspace,
  appendWorkspaceParam = true,
  ...props
}: SidebarNavProps) => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav className={cn("flex flex-col gap-y-1.5 p-1", className)} {...props}>
      {items.map((el) => {
        const Icon = el.icon;
        // Hash-aware: section links encode the target card as #anchor, so match
        // pathname+hash. Non-hash links stay active only when there's no hash.
        const current = `${location.pathname}${location.hash}`;
        const isActive = el.href.includes("#")
          ? current === el.href
          : (location.pathname === el.href || (el.prefix && location.pathname.startsWith(`${el.href}/`))) && !location.hash;

        const handleClick = () => {
          if (!appendWorkspaceParam || el.href === "/workspaces") {
            navigate(el.href);
          } else if (currentWorkspace && currentWorkspace._id) {
            navigate(`${el.href}?workspaceId=${currentWorkspace._id}`);
          } else {
            navigate(el.href);
          }
        };

        return (
          <Button
            key={el.title}
            variant={isActive ? "outline" : "ghost"}
            className={cn(
              "h-8 justify-start",
              isActive && "bg-blue-800/20 text-blue-600 font-medium dark:bg-blue-400/20 dark:text-blue-300"
            )}
            onClick={handleClick}
          >
            <Icon className="mr-2 size-4" />
            {isCollapsed ? (
              <span className="sr-only">{el.title}</span>
            ) : (
              el.title
            )}
            {!!el.badge && el.badge > 0 && (
              <span className="ml-auto rounded-full bg-rose-600 px-1.5 text-[11px] font-semibold leading-5 text-white" aria-label={`${el.badge} new`}>{el.badge}</span>
            )}
          </Button>
        );
      })}
    </nav>
  );
};