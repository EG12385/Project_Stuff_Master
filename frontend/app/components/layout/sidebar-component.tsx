import { cn } from "@/lib/utils";
import { isClientUser, isDivisionManager, isVettingDirector, isVettingOfficer } from "@/lib/access";
import { useAuth } from "@/provider/auth-context";
import { UseProjectQuery } from "@/hooks/use-project";
import type { Workspace } from "@/types";
import {
  ArrowLeft,
  TrendingUp,
  ChevronsLeft,
  ChevronsRight,
  Compass,
  FolderKanban,
  GanttChartSquare,
  Globe,
  Grid2x2,
  Handshake,
  History,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  Library,
  ListCheck,
  LogOut,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Target,
  UserPlus,
  Users,
  UsersRound,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll-area";
import { SidebarNav } from "./sidebar-nav";
import { usePkTheme } from "../performance/theme";

// Top-tier modules — confirmed order, 13 Jul 2026. Sections with no build
// yet still get a real route; they render an "Under Construction" page.
// `module` items require an explicit access grant (or admin tier); `adminOnly`
// items are admin-tier only. Everything else is visible to any signed-in staff.
const topNavItems = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Onboarding", href: "/onboarding", icon: UserPlus },
  { title: "Projects", href: "/workspaces", icon: FolderKanban },
  { title: "Strategy", href: "/strategy", icon: Compass },
  { title: "Vetting", href: "/vetting", icon: ShieldCheck },
  { title: "EXCO", href: "/exco", icon: Landmark, module: "exco" },
  { title: "Global", href: "/global", icon: Globe, anyModule: ["reporting", "global"] },
  { title: "Performance", href: "/performance", icon: TrendingUp },
  { title: "Resources", href: "/resources", icon: Library },
  { title: "Services", href: "/services", icon: Handshake },
  { title: "Tools", href: "/tools", icon: Wrench, staffOnly: true },
  { title: "Members", href: "/members", icon: Users, adminOnly: true },
] as { title: string; href: string; icon: any; module?: string; anyModule?: string[]; adminOnly?: boolean; staffOnly?: boolean }[];

export const SidebarComponent = ({
  currentWorkspace,
}: {
  currentWorkspace: Workspace | null;
}) => {
  const { logout, user, isAdmin } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { theme } = usePkTheme();

  // A section is visible when it's ungated, the user is admin-tier, or the user
  // holds its explicit module grant.
  const mods = (user as any)?.modules ?? {};
  // New vetting requests reach the vetting officer through the bell, not as a number on the menu.
  const isClient = isClientUser(user as any);
  const visibleTopNav = topNavItems.filter((it) => {
    if (isClient) return it.href === "/workspaces"; // a client sees the project registry and nothing else
    if (it.href === "/onboarding") return isAdmin || isDivisionManager(user as any) || isVettingOfficer(user as any) || isVettingDirector(user as any) || !!mods.onboarding; // division managers and the vetting officer
    if (it.adminOnly) return isAdmin;
    if (it.staffOnly) return (user as any)?.role !== "client";
    if (it.module) return isAdmin || !!mods[it.module];
    if (it.anyModule) return isAdmin || it.anyModule.some((m) => !!mods[m]);
    return true;
  });
  const { workspaceId, projectId } = useParams<{
    workspaceId: string;
    projectId: string;
  }>();

  // While a project is open, the top-tier module list is replaced by its
  // section menu — matches v1: "Current Workspace" second tier + Back link.
  const insideProject = Boolean(projectId);

  // Project name for the sidebar label (shares the page's cached query).
  const { data: projectData } = UseProjectQuery(projectId ?? "");
  const projectTitle = projectData?.project?.title;

  // Every project section link points at the Overview page, anchored to that
  // section's high-level card (#hash). Users drill into the full section via
  // the card's "View" button — the sidebar itself never jumps straight to a
  // detail page.
  const overview = `/workspaces/${workspaceId}/projects/${projectId}`;
  const projectNavItems = insideProject
    ? [
        { title: "Overview", href: overview, icon: LayoutGrid },
        { title: "Phase Progress", href: `${overview}#phase`, icon: GanttChartSquare },
        { title: "Tasks", href: `${overview}#phase`, icon: ListCheck },
        { title: "Risk Register", href: `${overview}#risk`, icon: ShieldAlert },
        { title: "Stakeholders", href: `${overview}#stakeholders`, icon: UsersRound },
        { title: "Resources", href: `${overview}#resources`, icon: Library },
        { title: "Gantt", href: `${overview}#gantt`, icon: GanttChartSquare },
        { title: "Milestones", href: `${overview}#milestones`, icon: Target },
        { title: "SWOT", href: `${overview}#swot`, icon: Grid2x2 },
        { title: "Teams Chat", href: `${overview}#chat`, icon: MessageSquare },
        { title: "Team", href: `${overview}#team`, icon: Users },
        { title: "Activity Log", href: `${overview}#activity`, icon: History },
      ]
    : [];

  return (
    // The "dark" class is only on the menu itself, so the menu follows the light/dark switch on every page
    // while a page's own content keeps its look until that page has a dark version.
    <div
      className={cn(
        "flex flex-col border-r bg-sidebar text-sidebar-foreground transition-all duration-300",
        theme === "dark" && "dark",
        isCollapsed ? "w-16 md:w[80px]" : "w-16 md:w-60"
      )}
    >
      <div className={cn("flex h-14 items-center border-b mb-4", isCollapsed ? "px-2" : "px-4")}>
        {/* The ICTGlobe logo: opens the dashboard (clients: their projects). Collapsed, only the "ict" part shows.
            Two versions of the logo, one for light and one for dark, ready for when dark mode reaches the menu. */}
        <Link to={isClient ? "/workspaces" : "/dashboard"} className="flex items-center" aria-label="ICTGlobe, go to the dashboard" title="Go to the dashboard">
          <span className={cn("block overflow-hidden", isCollapsed && "w-[26px]")}>
            <img src="/product-wheel/logo-light.png" alt="ICTGlobe" className={cn("max-w-none dark:hidden", isCollapsed ? "h-[22px]" : "h-7")} />
            <img src="/ictglobe-white.png" alt="" aria-hidden="true" className={cn("hidden max-w-none dark:block", isCollapsed ? "h-[22px]" : "h-7")} />
          </span>
        </Link>

        <Button
          variant={"ghost"}
          size="icon"
          className="ml-auto hidden md:block"
          onClick={() => setIsCollapsed(!isCollapsed)}
        >
          {isCollapsed ? (
            <ChevronsRight className="size-5" />
          ) : (
            <ChevronsLeft className="size-5" />
          )}
        </Button>
      </div>

      <ScrollArea className="flex-1 px-3 py-2">
        {insideProject ? (
          <div className="flex flex-col gap-2">
            <Link
              to={`/workspaces/${workspaceId}`}
              className={cn(
                "flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground rounded-md px-2 py-1.5 mb-1",
                isCollapsed && "justify-center px-0"
              )}
            >
              <ArrowLeft className="size-4 shrink-0" />
              {!isCollapsed && "Back to Projects"}
            </Link>

            {!isCollapsed && (
              <p className="px-2 text-sm font-bold text-foreground truncate">
                {projectTitle ?? "Current Project"}
              </p>
            )}

            <SidebarNav
              items={projectNavItems}
              isCollapsed={isCollapsed}
              className={cn(isCollapsed && "items-center space-y-2")}
              currentWorkspace={currentWorkspace}
              appendWorkspaceParam={false}
            />
          </div>
        ) : (
          <SidebarNav
            items={visibleTopNav}
            isCollapsed={isCollapsed}
            className={cn(isCollapsed && "items-center space-y-2")}
            currentWorkspace={currentWorkspace}
          />
        )}
      </ScrollArea>

      <div>
        <Button
          variant={"ghost"}
          size={isCollapsed ? "icon" : "default"}
          onClick={logout}
        >
          <LogOut className={cn("size-4", isCollapsed && "mr-2")} />
          <span className="hidden md:block">Logout</span>
        </Button>
      </div>
    </div>
  );
};
