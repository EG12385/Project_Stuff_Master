import { useNavigate, useParams } from "react-router";
import { MessagesSquare } from "lucide-react";

// Floating quick-access to Teams Chat, shown on any page inside a project
// (mirrors v1's chat FAB). Hidden everywhere else.
export const ProjectChatFab = () => {
  const { workspaceId, projectId } = useParams<{
    workspaceId: string;
    projectId: string;
  }>();
  const navigate = useNavigate();

  if (!workspaceId || !projectId) return null;

  return (
    <button
      onClick={() =>
        navigate(`/workspaces/${workspaceId}/projects/${projectId}/chat`)
      }
      title="Teams Chat"
      aria-label="Open Teams Chat"
      className="fixed bottom-6 right-6 z-50 flex size-14 items-center justify-center rounded-full bg-violet-600 text-white shadow-lg hover:bg-violet-700 active:scale-95 transition"
    >
      <MessagesSquare className="size-6" />
    </button>
  );
};
