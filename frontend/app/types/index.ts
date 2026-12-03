// User, Workspace, Project, Task, Attachments, Members, etc.

export interface User {
  _id: string;
  email: string;
  name: string;
  createdAt: string;
  isEmailVerified: boolean;
  updatedAt: string;
  profilePicture?: string;
  role: "superadmin" | "admin" | "user" | "client";
  status?: "invited" | "active" | "disabled";
  regions?: string[];
  departments?: string[];
  title?: string;
  modules?: Record<string, boolean>;
  specialPermissions?: Record<string, boolean>;
  /** the person this member reports to (their manager) */
  reportsTo?: string | null;
  /** two-factor authentication (authenticator app) is switched on */
  is2FAEnabled?: boolean;
}

export interface Workspace {
  _id: string;
  name: string;
  description?: string;
  owner: User | string;
  color: string;
  projects?: Project[];
  members: {
    user: User;
    role: "admin" | "member" | "owner" | "viewer";
    joinedAt: string;
  }[];
  tasks?: Task[];  
  notes?: Note[];   
  createdAt: string;
  updatedAt: string;
}


// Project and Task Enums — mirrors v1 (SLiM) status vocabulary
export enum ProjectStatus {
  NEW = "New",
  PLANNING = "Planning",
  EXECUTION = "Execution",
  HIGH_RISK = "High Risk",
  STABILIZATION = "Stabilization",
  SIGNED_OFF = "Signed-Off",
}

export enum TaskStatus {
  NEW = "New",
  IN_PROGRESS = "In Progress",
  UNDER_REVIEW = "Under Review",
  COMPLETE = "Complete",
  CANCELLED = "Cancelled",
}

export enum TaskPriority {
  HIGH = "High",
  MEDIUM = "Medium",
  LOW = "Low",
}

// Project, Task, Subtask, Attachments
export interface Project {
  _id: string;
  title: string;
  description?: string;
  status: ProjectStatus;
  classification?: "Internal" | "Enterprise" | "Special" | "Client Project";
  sponsor?: string;
  teamLead?: string;
  projectManager?: string;
  projectToken?: string;
  workspace: Workspace;
  startDate: string;
  dueDate: string;
  progress: number;
  tasks: Task[];
  members: {
    user: User;
    role: "admin" | "member" | "owner" | "viewer";
  }[];
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
}

export interface Subtask {
  _id: string;
  title: string;
  completed: boolean;
  createdAt: string;
}

export interface Task {
  _id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  phase?: string;
  project: Project;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
  dueDate: string;
  priority: TaskPriority;
  assignee: User | string;
  createdBy: User | string;
  assignees: User[];
  subtasks?: Subtask[];
  watchers?: User[];
  attachments?: Attachment[];
}

export interface Attachment {
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  uploadedBy: string;
  uploadedAt: string;
  _id: string;
}

// Stats, Dashboard Types
export interface StatsCardProps {
  totalProjects: number;
  totalTasks: number;
  totalProjectInProgress: number;
  totalTaskCompleted: number;
  totalTaskToDo: number;
  totalTaskInProgress: number;
  totalOverdueTasks: number;
}

export interface TaskTrendsData {
  name: string;
  completed: number;
  inProgress: number;
  todo: number;
}

export interface TaskPriorityData {
  name: string;
  value: number;
  color: string;
}

export interface ProjectStatusData {
  name: string;
  value: number;
  color: string;
}

export interface WorkspaceProductivityData {
  name: string;
  completed: number;
  total: number;
}


export type ProjectMemberRole = "manager" | "contributor" | "viewer";

export interface Comment {
  _id: string;
  text: string;
  task: string;
  author: User;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  _id: string;
  content: string;
  createdAt: string;
  createdBy: User | string;
}