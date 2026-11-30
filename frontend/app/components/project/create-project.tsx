import { projectSchema, PROJECT_CLASSIFICATIONS } from "@/lib/schema";
import { ProjectStatus } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../ui/form";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Calendar } from "../ui/calendar";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { UseCreateProject, UseUpdateProject } from "@/hooks/use-project";
import { useGetUsersQuery } from "@/hooks/use-user";

export type CreateProjectFormData = z.infer<typeof projectSchema>;

// Consistent form-dialog styling app-wide: capped height with an internal
// scrollbar so every field stays reachable on smaller screens, and a lighter
// (card/white) surface so the form stands out over the darkened backdrop.
const FORM_DIALOG_CLASS =
  "sm:max-w-[560px] max-h-[85vh] overflow-y-auto bg-card";

// Drop blank optional fields so the backend (which only overwrites fields it
// receives) never clobbers an existing value with an empty one.
const buildPayload = (
  values: CreateProjectFormData,
  { includeStatus }: { includeStatus: boolean }
) => {
  const p: Partial<CreateProjectFormData> = {
    title: values.title,
    classification: values.classification,
  };
  if (values.sponsor) p.sponsor = values.sponsor;
  if (values.projectManager) p.projectManager = values.projectManager;
  if (values.teamLead) p.teamLead = values.teamLead;
  if (values.memberIds?.length) p.memberIds = values.memberIds;
  if (values.startDate) p.startDate = values.startDate;
  if (values.dueDate) p.dueDate = values.dueDate;
  if (includeStatus && values.status) p.status = values.status;
  return p;
};

/* =========================================================================
   Shared form body — used by both Create and Edit dialogs
========================================================================= */
const ProjectFormFields = ({
  form,
  showStatus,
}: {
  form: ReturnType<typeof useForm<CreateProjectFormData>>;
  showStatus: boolean;
}) => {
  const { data: users = [], isLoading: usersLoading } = useGetUsersQuery();

  return (
    <div className="space-y-5">
      {/* Title */}
      <FormField
        control={form.control}
        name="title"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Project Title</FormLabel>
            <FormControl>
              <Input {...field} placeholder="Project Title" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Classification */}
      <FormField
        control={form.control}
        name="classification"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Project Classification</FormLabel>
            <FormControl>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select classification" />
                </SelectTrigger>
                <SelectContent>
                  {PROJECT_CLASSIFICATIONS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Sponsor */}
      <FormField
        control={form.control}
        name="sponsor"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Project Sponsor</FormLabel>
            <FormControl>
              <Input
                {...field}
                value={field.value ?? ""}
                placeholder="Sponsor name (optional)"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Status (edit only) */}
      {showStatus && (
        <FormField
          control={form.control}
          name="status"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Project Status</FormLabel>
              <FormControl>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(ProjectStatus).map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      {/* Project Manager + Team Lead */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="projectManager"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Project Manager</FormLabel>
              <FormControl>
                <Select
                  value={field.value ?? ""}
                  onValueChange={field.onChange}
                  disabled={usersLoading}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select manager" />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((u) => (
                      <SelectItem key={u._id} value={u._id}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="teamLead"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Team Lead</FormLabel>
              <FormControl>
                <Select
                  value={field.value ?? ""}
                  onValueChange={field.onChange}
                  disabled={usersLoading}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select team lead" />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((u) => (
                      <SelectItem key={u._id} value={u._id}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Team Members (multi-select) */}
      <FormField
        control={form.control}
        name="memberIds"
        render={({ field }) => {
          const selected = field.value ?? [];
          return (
            <FormItem>
              <FormLabel>Team Members</FormLabel>
              <FormControl>
                <Popover modal={true}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal min-h-11"
                      disabled={usersLoading}
                    >
                      {selected.length === 0 ? (
                        <span className="text-muted-foreground">
                          Select team members
                        </span>
                      ) : (
                        `${selected.length} member${selected.length > 1 ? "s" : ""} selected`
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 max-h-64 overflow-y-auto" align="start">
                    <div className="flex flex-col gap-1">
                      {users.map((u) => {
                        const checked = selected.includes(u._id);
                        return (
                          <label
                            key={u._id}
                            className="flex items-center gap-2 p-2 rounded hover:bg-muted cursor-pointer"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(c) => {
                                field.onChange(
                                  c
                                    ? [...selected, u._id]
                                    : selected.filter((id) => id !== u._id)
                                );
                              }}
                            />
                            <span className="truncate flex-1 text-sm">
                              {u.name}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </PopoverContent>
                </Popover>
              </FormControl>
              <FormMessage />
            </FormItem>
          );
        }}
      />

      {/* Start + End dates */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(["startDate", "dueDate"] as const).map((name) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{name === "startDate" ? "Start Date" : "End Date"}</FormLabel>
                <FormControl>
                  <Popover modal={true}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={
                          "w-full justify-start text-left font-normal " +
                          (!field.value ? "text-muted-foreground" : "")
                        }
                      >
                        <CalendarIcon className="size-4 mr-2" />
                        {field.value ? (
                          format(new Date(field.value), "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent>
                      <Calendar
                        mode="single"
                        selected={field.value ? new Date(field.value) : undefined}
                        onSelect={(date) =>
                          field.onChange(date?.toISOString() || undefined)
                        }
                      />
                    </PopoverContent>
                  </Popover>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </div>
    </div>
  );
};

/* =========================================================================
   Create
========================================================================= */
interface CreateProjectDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
}

export const CreateProjectDialog = ({
  isOpen,
  onOpenChange,
  workspaceId,
}: CreateProjectDialogProps) => {
  const form = useForm<CreateProjectFormData>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      title: "",
      classification: "Internal",
      sponsor: "",
      projectManager: undefined,
      teamLead: undefined,
      memberIds: [],
      startDate: "",
      dueDate: "",
    },
  });

  const { mutate, isPending } = UseCreateProject();

  const onSubmit = (values: CreateProjectFormData) => {
    if (!workspaceId) return;
    mutate(
      { projectData: buildPayload(values, { includeStatus: false }) as CreateProjectFormData, workspaceId },
      {
        onSuccess: () => {
          toast.success("Project created successfully");
          form.reset();
          onOpenChange(false);
        },
        onError: (error: any) => {
          toast.error(error?.response?.data?.message || "Failed to create project");
          console.log(error);
        },
      }
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className={FORM_DIALOG_CLASS}>
        <DialogHeader>
          <DialogTitle className="text-2xl">Create Project</DialogTitle>
          <DialogDescription>Add a new project to the portfolio</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <ProjectFormFields form={form} showStatus={false} />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creating..." : "Create Project"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

/* =========================================================================
   Edit
========================================================================= */
interface EditProjectDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  // Portfolio-row shape (status/classification arrive as plain strings).
  project: {
    _id: string;
    title: string;
    status: string;
    classification?: string;
    sponsor?: string;
  };
}

export const EditProjectDialog = ({
  isOpen,
  onOpenChange,
  workspaceId,
  project,
}: EditProjectDialogProps) => {
  const form = useForm<CreateProjectFormData>({
    resolver: zodResolver(projectSchema),
    values: {
      title: project.title,
      classification: (project.classification ??
        "Internal") as CreateProjectFormData["classification"],
      sponsor: project.sponsor ?? "",
      projectManager: undefined,
      teamLead: undefined,
      memberIds: [],
      status: project.status as ProjectStatus,
      startDate: "",
      dueDate: "",
    },
  });

  const { mutate, isPending } = UseUpdateProject(workspaceId);

  const onSubmit = (values: CreateProjectFormData) => {
    mutate(
      { projectId: project._id, projectData: buildPayload(values, { includeStatus: true }) },
      {
        onSuccess: () => {
          toast.success("Project updated");
          onOpenChange(false);
        },
        onError: (error: any) => {
          toast.error(error?.response?.data?.message || "Failed to update project");
          console.log(error);
        },
      }
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className={FORM_DIALOG_CLASS} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="text-2xl">Update Project</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <ProjectFormFields form={form} showStatus={true} />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
