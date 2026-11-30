import { z } from "zod";

const registerSchema = z.object({
  name: z.string().min(3, "Name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters long"),
});

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional(),
});

const verifyEmailSchema = z.object({
  token: z.string().min(1, "Token is required"),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token is required"),
  newPassword: z.string().min(8, "Password must be at least 8 characters long"),
  confirmPassword: z.string().min(1, "Confirm password is required"),
});

const emailSchema = z.object({
  email: z.string().email("Invalid email address"),
});

const inviteMemberSchema = z.object({
  email: z.string().email("Invalid email address"),
  role: z.enum(["admin", "member", "viewer"]),
});

const tokenSchema = z.object({
  token: z.string().min(1, "Token is required"),
});

const workspaceSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  color: z.string().min(1, "Color is required"),
});

const PROJECT_STATUSES = [
  "New",
  "Planning",
  "Execution",
  "High Risk",
  "Stabilization",
  "Signed-Off",
];

const PROJECT_CLASSIFICATIONS = [
  "Internal",
  "Enterprise",
  "Special",
  "Client Project",
];

// Create — status defaults to "New" in the controller; progress is derived.
// projectManager / teamLead / memberIds carry User ids from the dropdowns.
const projectSchema = z.object({
  title: z.string().min(3, "Title is required"),
  classification: z.enum(PROJECT_CLASSIFICATIONS).optional(),
  sponsor: z.string().optional(),
  projectManager: z.string().optional(),
  teamLead: z.string().optional(),
  memberIds: z.array(z.string()).optional(),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
});

// Update — every field optional; only provided fields are applied.
const projectUpdateSchema = z.object({
  title: z.string().min(3, "Title is required").optional(),
  classification: z.enum(PROJECT_CLASSIFICATIONS).optional(),
  sponsor: z.string().optional(),
  projectManager: z.string().optional(),
  teamLead: z.string().optional(),
  memberIds: z.array(z.string()).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
});

const taskSchema = z.object({
  title: z.string().min(1, "Task title is required"),
  description: z.string().optional(),
  status: z.enum(["New", "In Progress", "Under Review", "Complete", "Cancelled"]),
  priority: z.enum(["Low", "Medium", "High"]),
  phase: z
    .enum([
      "Phase 1: Initiation",
      "Phase 2: Planning",
      "Phase 3: Execution",
      "Phase 4: Monitoring & Onboarding",
      "Phase 5: Project Closure",
    ])
    .optional(),
  startDate: z.string().optional(),
  dueDate: z.string().min(1, "Due date is required"),
  assignees: z.array(z.string()).min(1, "At least one assignee is required"),
});

export {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  resetPasswordSchema,
  emailSchema,
  workspaceSchema,
  projectSchema,
  projectUpdateSchema,
  taskSchema,
  inviteMemberSchema,
  tokenSchema,
};
