import type { TaskPriority } from "@/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { useUpdateTaskPriorityMutation } from "@/hooks/use-task";
import { toast } from "sonner";

export const TaskPrioritySelector = ({
  priority,
  taskId,
}: {
  priority: TaskPriority;
  taskId: string;
}) => {
  const { mutate, isPending } = useUpdateTaskPriorityMutation();

  const handleStatusChange = (value: string) => {
    mutate(
      { taskId, priority: value as TaskPriority },
      {
        onSuccess: () => {
          toast.success("Priority updated successfully");
        },
        onError: (error: any) => {
          const errorMessage = error.response.data.message;
          toast.error(errorMessage);
          console.log(error);
        },
      }
    );
  };
  const OPTIONS = [
    { value: "Low", dot: "bg-blue-500" },
    { value: "Medium", dot: "bg-orange-500" },
    { value: "High", dot: "bg-red-500" },
  ];

  return (
    <div className="space-y-1">
      <h3 className="text-sm font-semibold text-foreground">Task Priority</h3>
      <Select value={priority || ""} onValueChange={handleStatusChange}>
        <SelectTrigger className="w-[180px]" disabled={isPending}>
          <SelectValue placeholder="Priority" />
        </SelectTrigger>

        <SelectContent>
          {OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              <span className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${o.dot}`} />
                {o.value}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};