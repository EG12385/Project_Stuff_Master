import type { Subtask } from "@/types";
import { useState } from "react";
import { Checkbox } from "../ui/checkbox";
import { cn } from "@/lib/utils";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Trash2 } from "lucide-react";
import {
  useAddSubTaskMutation,
  useUpdateSubTaskMutation,
  useDeleteSubTaskMutation,
} from "@/hooks/use-task";
import { toast } from "sonner";

export const SubTasksDetails = ({
  subTasks,
  taskId,
}: {
  subTasks: Subtask[];
  taskId: string;
}) => {
  const [newSubTask, setNewSubTask] = useState("");
  const { mutate: addSubTask, isPending } = useAddSubTaskMutation();
  const { mutate: updateSubTask, isPending: isUpdating } =
    useUpdateSubTaskMutation();
  const { mutate: deleteSubTask, isPending: isDeleting } =
    useDeleteSubTaskMutation();

  const handleToggleTask = (subTaskId: string, checked: boolean) => {
    updateSubTask(
      { taskId, subTaskId, completed: checked },
      {
        onSuccess: () => {
          toast.success("Sub task updated successfully");
        },
        onError: (error: any) => {
          const errMessage = error.response.data.message;
          console.log(error);
          toast.error(errMessage);
        },
      }
    );
  };

  const handleDeleteSubTask = (subTaskId: string) => {
    deleteSubTask(
      { taskId, subTaskId },
      {
        onSuccess: () => {
          toast.success("Sub task removed");
        },
        onError: (error: any) => {
          const errMessage = error.response.data.message;
          console.log(error);
          toast.error(errMessage);
        },
      }
    );
  };

  const handleAddSubTask = () => {
    addSubTask(
      { taskId, title: newSubTask },
      {
        onSuccess: () => {
          setNewSubTask("");
          toast.success("Sub task added successfully");
        },
        onError: (error: any) => {
          const errMessage = error.response.data.message;
          console.log(error);
          toast.error(errMessage);
        },
      }
    );
  };

  return (
    <div className="mb-6">
      <h3 className="text-sm font-semibold text-foreground/80 mb-2">
        Sub Tasks
      </h3>

      <div className="space-y-2 mb-4">
        {subTasks.length > 0 ? (
          subTasks.map((subTask) => (
            <div
              key={subTask._id}
              className="flex items-center gap-2 group"
            >
              <Checkbox
                id={subTask._id}
                checked={subTask.completed}
                onCheckedChange={(checked) =>
                  handleToggleTask(subTask._id, !!checked)
                }
                disabled={isUpdating}
                className="size-4 border-foreground/40"
              />

              <label
                htmlFor={subTask._id}
                className={cn(
                  "text-sm flex-1 cursor-pointer",
                  subTask.completed
                    ? "line-through text-foreground/50"
                    : "text-foreground"
                )}
              >
                {subTask.title}
              </label>

              <button
                type="button"
                onClick={() => handleDeleteSubTask(subTask._id)}
                disabled={isDeleting}
                title="Delete sub task"
                className="text-foreground/40 hover:text-red-600 p-1 shrink-0"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))
        ) : (
          <div className="text-sm text-foreground/60">No sub tasks</div>
        )}
      </div>

      <div className="flex ">
        <Input
          placeholder="Add a sub task"
          value={newSubTask}
          onChange={(e) => setNewSubTask(e.target.value)}
          className="mr-1"
          disabled={isPending}
        />

        <Button
          onClick={handleAddSubTask}
          disabled={isPending || newSubTask.length === 0}
        >
          Add
        </Button>
      </div>
    </div>
  );
};
