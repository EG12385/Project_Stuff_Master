import { BackButton } from "@/components/back-button";
import { Loader } from "@/components/loader";
import { CommentSection } from "@/components/task/comment-section";
import { SubTasksDetails } from "@/components/task/sub-task";
import { TaskActivity } from "@/components/task/task-activity";
import { TaskAssigneesSelector } from "@/components/task/task-assignees-selector";
import { TaskDescription } from "@/components/task/task-description";
import { TaskPrioritySelector } from "@/components/task/task-priority-selector";
import { TaskStatusSelector } from "@/components/task/task-status-selector";
import { TaskTitle } from "@/components/task/task-title";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  useAchievedTaskMutation,
  useDeleteTaskMutation,
  useTaskByIdQuery,
  useUpdateTaskDatesMutation,
} from "@/hooks/use-task";
import { getTaskStatusStyle } from "@/lib";
import { useAuth } from "@/provider/auth-context";
import type { Project, Task } from "@/types";
import { format, formatDistanceToNow } from "date-fns";
import { CalendarIcon, Check } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";

const fmt = (d?: string) => (d ? format(new Date(d), "MMM d, yyyy") : "—");

// A date value that, for editors, opens a calendar popover to change it.
const DateField = ({
  label,
  value,
  editable,
  onChange,
}: {
  label: string;
  value?: string;
  editable: boolean;
  onChange: (iso: string | undefined) => void;
}) => (
  <div>
    <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">
      {label}
    </p>
    {editable ? (
      <Popover modal={true}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="mt-1 font-normal">
            <CalendarIcon className="size-4 mr-2" />
            {fmt(value)}
          </Button>
        </PopoverTrigger>
        <PopoverContent>
          <Calendar
            mode="single"
            selected={value ? new Date(value) : undefined}
            onSelect={(d) => onChange(d?.toISOString() || undefined)}
          />
        </PopoverContent>
      </Popover>
    ) : (
      <p className="font-medium text-foreground">{fmt(value)}</p>
    )}
  </div>
);

const TaskDetails = () => {
  const { user, isAdmin } = useAuth();
  const { taskId } = useParams<{
    taskId: string;
    projectId: string;
    workspaceId: string;
  }>();
  const navigate = useNavigate();

  const { data, isLoading } = useTaskByIdQuery(taskId!) as {
    data: { task: Task; project: Project };
    isLoading: boolean;
  };
  const { mutate: achievedTask, isPending: isAchieving } =
    useAchievedTaskMutation();
  const { mutate: deleteTask, isPending: isDeleting } = useDeleteTaskMutation();
  const { mutate: updateDates } = useUpdateTaskDatesMutation();

  if (isLoading) return <Loader />;
  if (!data) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-2xl font-bold">Task not found</div>
      </div>
    );
  }

  const { task, project } = data;

  // Editing is limited to the assignees of this task, plus project managers /
  // admins. Everyone who can see the project can view it read-only.
  const myRole = (project.members as any[])?.find(
    (m) => (m.user?._id ?? m.user)?.toString() === user?._id?.toString()
  )?.role;
  const isManager = isAdmin || myRole === "manager";
  const isAssignee = (task.assignees ?? []).some(
    (a: any) => (a?._id ?? a)?.toString() === user?._id?.toString()
  );
  const canEdit = isManager || isAssignee;
  const statusStyle = getTaskStatusStyle(task.status);

  const handleAchieved = () =>
    achievedTask(
      { taskId: task._id },
      {
        onSuccess: () => toast.success(task.isArchived ? "Task unarchived" : "Task archived"),
        onError: (e: any) =>
          toast.error(e?.response?.data?.message || "Failed to archive task"),
      }
    );

  const handleDelete = () => {
    if (!window.confirm("Delete this task? This cannot be undone.")) return;
    deleteTask(
      { taskId: task._id },
      {
        onSuccess: () => {
          toast.success("Task deleted");
          navigate(-1);
        },
        onError: (e: any) =>
          toast.error(e?.response?.data?.message || "Failed to delete task"),
      }
    );
  };

  return (
    <div className="container mx-auto p-0 py-4 md:px-4 space-y-6">
      <BackButton />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-foreground">{task.title}</h1>
          <Badge className={statusStyle.badge}>{task.status}</Badge>
          {task.isArchived && <Badge variant="outline">Archived</Badge>}
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                toast.success("Task updated");
                navigate(-1);
              }}
            >
              <Check className="size-4 mr-1.5" /> Update
            </Button>
            <Button variant="outline" size="sm" onClick={handleAchieved} disabled={isAchieving}>
              {task.isArchived ? "Unarchive" : "Archive"}
            </Button>
            {isManager && (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                Delete Task
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left: task detail */}
        <div className="lg:flex-1 space-y-6">
          <div className="bg-card rounded-lg p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <Badge
                  variant={
                    task.priority === "High"
                      ? "destructive"
                      : task.priority === "Medium"
                      ? "default"
                      : "outline"
                  }
                  className="capitalize"
                >
                  {task.priority} Priority
                </Badge>
                {canEdit ? (
                  <TaskTitle title={task.title} taskId={task._id} />
                ) : null}
                <p className="text-sm text-foreground/70">
                  Created {formatDistanceToNow(new Date(task.createdAt), { addSuffix: true })}
                </p>
              </div>
              {canEdit && (
                <TaskStatusSelector status={task.status} taskId={task._id} />
              )}
            </div>

            {/* dates — editable for assignees/managers */}
            <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <DateField
                label="Start Date"
                value={(task as any).startDate}
                editable={canEdit}
                onChange={(iso) =>
                  updateDates(
                    { taskId: task._id, startDate: iso ?? "" },
                    {
                      onSuccess: () => toast.success("Start date updated"),
                      onError: (e: any) =>
                        toast.error(
                          e?.response?.data?.message || "Failed to update date"
                        ),
                    }
                  )
                }
              />
              <DateField
                label="Due Date"
                value={task.dueDate}
                editable={canEdit}
                onChange={(iso) =>
                  updateDates(
                    { taskId: task._id, dueDate: iso ?? "" },
                    {
                      onSuccess: () => toast.success("Due date updated"),
                      onError: (e: any) =>
                        toast.error(
                          e?.response?.data?.message || "Failed to update date"
                        ),
                    }
                  )
                }
              />
            </div>

            {/* description */}
            <div>
              <h3 className="text-sm font-semibold text-foreground/80 mb-1">
                Description
              </h3>
              {canEdit ? (
                <TaskDescription description={task.description || ""} taskId={task._id} />
              ) : (
                <p className="text-base text-foreground whitespace-pre-wrap">
                  {task.description || "—"}
                </p>
              )}
            </div>

            {/* assignees */}
            {canEdit ? (
              <TaskAssigneesSelector
                task={task}
                assignees={task.assignees}
                projectMembers={project.members as any}
              />
            ) : (
              <div>
                <h3 className="text-sm font-semibold text-foreground/80 mb-1">
                  Assignees
                </h3>
                <p className="text-base text-foreground">
                  {(task.assignees ?? []).map((a: any) => a.name).join(", ") || "Unassigned"}
                </p>
              </div>
            )}

            {canEdit && (
              <TaskPrioritySelector priority={task.priority} taskId={task._id} />
            )}

            {/* subtasks: checkbox list (read-only toggle disabled for non-editors) */}
            {canEdit ? (
              <SubTasksDetails subTasks={task.subtasks || []} taskId={task._id} />
            ) : (
              <div>
                <h3 className="text-sm font-semibold text-foreground/80 mb-2">
                  Sub Tasks
                </h3>
                {(task.subtasks ?? []).length ? (
                  <ul className="space-y-1">
                    {(task.subtasks ?? []).map((s: any) => (
                      <li key={s._id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={s.completed} readOnly />
                        <span className={s.completed ? "line-through text-muted-foreground" : "text-foreground"}>
                          {s.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-foreground/60">No sub tasks</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: comments (moved from where Watchers used to be) */}
        <div className="lg:w-96 shrink-0">
          <CommentSection taskId={task._id} members={project.members as any} />
        </div>
      </div>

      {/* Activity — full width at the bottom */}
      <TaskActivity resourceId={task._id} />
    </div>
  );
};

export default TaskDetails;
