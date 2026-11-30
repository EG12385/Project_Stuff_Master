import { fetchData } from "@/lib/fetch-util";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Loader } from "../loader";
import { getActivityIcon } from "./task-icon";

interface ActivityEntry {
  _id: string;
  action: string;
  createdAt: string;
  user: { name: string };
  details?: { description?: string };
}

export const TaskActivity = ({ resourceId }: { resourceId: string }) => {
  const { data, isPending } = useQuery({
    queryKey: ["task-activity", resourceId],
    queryFn: () => fetchData(`/tasks/${resourceId}/activity`),
  }) as { data: ActivityEntry[]; isPending: boolean };

  if (isPending) return <Loader />;

  return (
    <div className="bg-card rounded-lg p-6 shadow-sm">
      <h3 className="text-lg font-semibold text-foreground mb-4">Activity Log</h3>

      {(!data || data.length === 0) && (
        <p className="text-sm text-foreground/60 italic">No activity yet.</p>
      )}

      <div className="space-y-4">
        {data?.map((activity) => (
          <div key={activity._id} className="flex gap-3">
            <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
              {getActivityIcon(activity.action)}
            </div>
            <div>
              <p className="text-sm text-foreground">
                <span className="font-semibold">{activity.user?.name}</span>{" "}
                {activity.details?.description}
              </p>
              {activity.createdAt && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {format(new Date(activity.createdAt), "MMM d, yyyy · HH:mm")}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
