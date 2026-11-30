import { useEffect } from "react";
import { useWorkspaceContext } from "@/context/WorkspaceContext";
import { Loader } from "@/components/loader";
import { useNavigate } from "react-router";

// "Projects" always resolves straight to the primary workspace — there is
// no user-facing workspace picker/switcher anymore (see 14 Jul decision).
const WorkspacesPage = () => {
  const { workspaces, isLoadingWorkspaces } = useWorkspaceContext();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoadingWorkspaces && workspaces.length > 0) {
      navigate(`/workspaces/${workspaces[0]._id}`, { replace: true });
    }
  }, [isLoadingWorkspaces, workspaces, navigate]);

  if (isLoadingWorkspaces) {
    return <Loader />;
  }

  if (!workspaces.length) {
    return (
      <div className="text-center py-24">
        <h3 className="text-lg font-semibold">No workspace available</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Contact an admin to get one created.
        </p>
      </div>
    );
  }

  return <Loader />;
};

export default WorkspacesPage;
