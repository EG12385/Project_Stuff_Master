import { useNavigate } from "react-router";
import { MessageSquare } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMessagesQuery } from "@/hooks/use-chat";

// High-level Teams Chat snapshot for the Overview page — message count + the
// latest message preview, with a "View Chat" link into the full thread.
export const ChatSummaryCard = ({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) => {
  const navigate = useNavigate();
  const { data, isLoading } = useMessagesQuery(projectId);

  const messages = data?.messages ?? [];
  const latest = messages[messages.length - 1];

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <MessageSquare className="size-5 text-violet-600 dark:text-violet-400" />
          Teams Chat
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/workspaces/${workspaceId}/projects/${projectId}/chat`)
          }
        >
          View Chat
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading chat…</p>
        ) : messages.length === 0 ? (
          <p className="text-base text-muted-foreground italic">
            No messages yet.
          </p>
        ) : (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <p className="text-base font-semibold text-foreground truncate max-w-full">
              <span className="text-violet-700 dark:text-violet-300">
                {latest?.sender?.name || "Unknown"}:
              </span>{" "}
              {latest?.text}
            </p>
            <span className="ml-auto text-base font-semibold text-foreground shrink-0">
              {messages.length} message{messages.length === 1 ? "" : "s"}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
