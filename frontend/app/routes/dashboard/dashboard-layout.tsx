import { Header } from "@/components/layout/header";
import { SidebarComponent } from "@/components/layout/sidebar-component";
import { ProjectChatFab } from "@/components/project/chat-fab";
import { Loader } from "@/components/loader";
import { useWorkspaceContext } from "@/context/WorkspaceContext";
import { useAuth } from "@/provider/auth-context";
import type { Workspace } from "@/types";
import { NoAccess } from "@/components/no-access";
import { blockedSection, isClientUser } from "@/lib/access";
import { PAGE_LOOK, usePageLook } from "@/lib/page-look";
import { Navigate, Outlet, useLocation } from "react-router";
import { usePkTheme } from "@/components/performance/theme";
import { cn } from "@/lib/utils";

// The Performance pages have a light and a dark look. The page behind the cards is an off-white in light mode and a very dark grey in dark mode;
// in dark mode the shadcn variables flip too (class "dark") so the landing cards and text follow. Other sections keep the app background for now.
const PERFORMANCE = ["/performance", "/divisions"]; // sections that use the page look below (the Dashboard too, see isLook)

const DashboardLayout = () => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { pathname } = useLocation();
  const { theme } = usePkTheme();
  const performance = PERFORMANCE.some((p) => pathname.startsWith(p)) || pathname === "/dashboard" || pathname === "/dashboard/" || pathname.startsWith("/onboarding") || pathname.startsWith("/vetting") || pathname.startsWith("/tools") || pathname.startsWith("/members") || pathname.startsWith("/exco") || pathname.startsWith("/global") || pathname.startsWith("/workspaces");
  const look = PAGE_LOOK[theme === "dark" ? "dark" : "light"];

  // Pop-ups (dialogs, drop-down lists, toasts) are drawn outside <main>, so the dark class and the colours are also put on the page root.
  usePageLook(performance, theme);

  const { selectedWorkspace: selectedWorkspaceFromContext } = useWorkspaceContext();

  // Normalize undefined to null for TypeScript
  const selectedWorkspace: Workspace | null = selectedWorkspaceFromContext ?? null;

  if (isLoading) {
    return <Loader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/sign-in" />;
  }

  // A client only ever sees the project registry (their own projects): not the home page, not any other section. Their own profile is open so they can set up two-factor authentication.
  if (isClientUser(user as any) && !pathname.startsWith("/workspaces") && !pathname.startsWith("/user/profile")) return <Navigate to="/workspaces" replace />;
  const blocked = blockedSection(user as any, pathname);

  return (
    // overflow-hidden here guarantees the window itself never scrolls on
    // dashboard pages — `main` is the sole scroll container. This keeps a
    // single scrollbar (per section) and lets the header reach the true
    // right edge of the screen.
    <div className="flex h-screen w-full overflow-hidden">
      <SidebarComponent currentWorkspace={selectedWorkspace} />

      <div className="flex flex-1 flex-col h-full min-w-0">
        <Header />

        <main className={cn("flex-1 overflow-y-auto h-full w-full", performance && "slim-look bg-background text-foreground", performance && theme === "dark" && "dark")} style={performance ? (look as React.CSSProperties) : undefined}>
          <div className="mx-auto container px-2 sm:px-6 lg:px-8 py-4 md:py-8 w-full">
            {blocked ? <NoAccess what={blocked} /> : <Outlet />}
          </div>
        </main>
      </div>

      {/* Floating Teams Chat access — only inside a project */}
      <ProjectChatFab />
    </div>
  );
};

export default DashboardLayout;
