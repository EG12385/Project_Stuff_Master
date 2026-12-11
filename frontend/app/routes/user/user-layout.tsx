import { Outlet } from "react-router";
import { PAGE_LOOK, usePageLook } from "@/lib/page-look";
import { usePkTheme } from "@/components/performance/theme";
import { cn } from "@/lib/utils";

// The profile page follows the light / dark choice the person made in the app.
const UserLayout = () => {
  const { theme } = usePkTheme();
  usePageLook(true, theme);
  const look = PAGE_LOOK[theme === "dark" ? "dark" : "light"];
  return (
    <div className={cn("slim-look min-h-screen bg-background text-foreground", theme === "dark" && "dark")} style={look as React.CSSProperties}>
      <div className="container max-w-3xl mx-auto py-8 md:py-16">
        <Outlet />
      </div>
    </div>
  );
};

export default UserLayout;
