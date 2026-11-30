import { Header } from "@/components/layout/header";
import { SidebarComponent } from "@/components/layout/sidebar-component";
import { ProjectChatFab } from "@/components/project/chat-fab";
import { Loader } from "@/components/loader";
import { useWorkspaceContext } from "@/context/WorkspaceContext";
import { useAuth } from "@/provider/auth-context";
import type { Workspace } from "@/types";
import { Navigate, Outlet } from "react-router";

const DashboardLayout = () => {
  const { isAuthenticated, isLoading } = useAuth();

  const { selectedWorkspace: selectedWorkspaceFromContext } = useWorkspaceContext();

  // Normalize undefined to null for TypeScript
  const selectedWorkspace: Workspace | null = selectedWorkspaceFromContext ?? null;

  if (isLoading) {
    return <Loader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/sign-in" />;
  }

  return (
    // overflow-hidden here guarantees the window itself never scrolls on
    // dashboard pages — `main` is the sole scroll container. This keeps a
    // single scrollbar (per section) and lets the header reach the true
    // right edge of the screen.
    <div className="flex h-screen w-full overflow-hidden">
      <SidebarComponent currentWorkspace={selectedWorkspace} />

      <div className="flex flex-1 flex-col h-full min-w-0">
        <Header />

        <main className="flex-1 overflow-y-auto h-full w-full">
          <div className="mx-auto container px-2 sm:px-6 lg:px-8 py-4 md:py-8 w-full">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Floating Teams Chat access — only inside a project */}
      <ProjectChatFab />
    </div>
  );
};

export default DashboardLayout;
