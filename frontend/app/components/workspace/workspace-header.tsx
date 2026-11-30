import { Button } from "../ui/button";
import { Plus } from "lucide-react";
import { useAuth } from "@/provider/auth-context";

interface WorkspaceHeaderProps {
  onCreateProject: () => void;
}

// Page-level actions row. Invite/member management now lives in the (future)
// workspace management section, not the dashboard. "Create Project" is
// visible to super admins only.
export const WorkspaceHeader = ({ onCreateProject }: WorkspaceHeaderProps) => {
  const { isSuperAdmin } = useAuth();

  if (!isSuperAdmin) return null;

  return (
    <div className="flex items-center justify-end">
      <Button onClick={onCreateProject}>
        <Plus className="size-4 mr-2" />
        Create Project
      </Button>
    </div>
  );
};
