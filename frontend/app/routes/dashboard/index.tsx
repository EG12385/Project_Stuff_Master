import { useAuth } from "@/provider/auth-context";

// Required to avoid Router GET error
export const loader = async () => {
  return null;
};

// Deliberately not workspace/project-specific — the real homepage (KPIs,
// activity feed, module shortcuts) is designed after Projects is sorted.
export default function DashboardRoute() {
  const { user } = useAuth();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-2">
      <h1 className="text-2xl font-bold">Welcome{user?.name ? `, ${user.name}` : ""}</h1>
      <p className="text-muted-foreground max-w-md">
        The SLiM homepage is being redesigned once Projects is in place. Use
        the sidebar to jump into a section.
      </p>
    </div>
  );
}
