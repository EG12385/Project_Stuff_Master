import { z } from "zod";
import { ProjectStatus, TaskStatus, TaskPriority } from "@/types";

// Auth
export const signInSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password is required"),
  rememberMe: z.boolean().optional(),
});

export const signUpSchema = z
  .object({
    name: z.string().min(3, "Name must be at least 3 characters"),
    email: z.string().email("Invalid email address"),
    password: z.string().min(8, "Password must be 8 characters"),
    confirmPassword: z.string().min(8, "Password must be 8 characters"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(8, "Password must be 8 characters"),
    confirmPassword: z.string().min(8, "Password must be 8 characters"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address"),
});

// Workspace
export const workspaceSchema = z.object({
  name: z.string().min(3, "Name must be at least 3 characters"),
  color: z.string().min(3, "Color must be at least 3 characters"),
  description: z.string().optional(),
});

// Project — matches the rebuilt Create/Edit form. Leadership + members are
// selected from real users (ids); status is optional (defaults "New" on
// create, editable later); progress is derived, never entered.
export const PROJECT_CLASSIFICATIONS = [
  "Internal",
  "Enterprise",
  "Special",
  "Client Project",
] as const;

export const projectSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  classification: z.enum(PROJECT_CLASSIFICATIONS),
  sponsor: z.string().optional(),
  projectManager: z.string().optional(),
  teamLead: z.string().optional(),
  memberIds: z.array(z.string()).optional(),
  status: z.nativeEnum(ProjectStatus).optional(),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
});

// Task
export const createTaskSchema = z.object({
  title: z.string().min(1, "Task title is required"),
  description: z.string().optional(),
  status: z.nativeEnum(TaskStatus),
  priority: z.nativeEnum(TaskPriority),
  startDate: z.string().optional(),
  dueDate: z.string().min(1, "Due date is required"),
  assignees: z.array(z.string()).min(1, "At least one assignee is required"),
});

// Invite Member
export const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "member", "viewer"]),
});
