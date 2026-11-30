// Central project-scoped authorization. Effective rights combine the GLOBAL
// role (User.role: superadmin | admin | user | client) with the PROJECT role
// (project.members[].role: manager | contributor | viewer).
//
// PM and Team Lead both map to the project "manager" role (confirmed 14 Jul).
// Every task/project mutation must run through these — never trust the client.

export const isAdminTier = (user) =>
  user?.role === "superadmin" || user?.role === "admin";

// Works whether members.user is populated (has _id) or a raw ObjectId.
const memberId = (m) => (m.user?._id ? m.user._id : m.user);

export const getProjectRole = (project, userId) => {
  const m = (project.members || []).find(
    (mem) => memberId(mem).toString() === userId.toString()
  );
  return m ? m.role : null;
};

// Can this user see the project at all? Admin tier bypasses membership.
export const isProjectMember = (project, user) =>
  isAdminTier(user) || getProjectRole(project, user._id) !== null;

// Manager-tier within a project (PM / Team Lead) — full in-project control.
export const canManageProject = (project, user) =>
  isAdminTier(user) || getProjectRole(project, user._id) === "manager";

// Modify a SPECIFIC task: manager/admin, or a contributor who is an assignee
// of this task (v1's "team members update only their own tasks"). Viewers and
// non-member contributors cannot.
export const canModifyTask = (task, project, user) => {
  if (canManageProject(project, user)) return true;
  const role = getProjectRole(project, user._id);
  if (role !== "contributor") return false;
  return (task.assignees || []).some(
    (a) => (a?._id ? a._id : a).toString() === user._id.toString()
  );
};

// Comment / subtask on own tasks (same rule as modify).
export const canComment = (task, project, user) =>
  canModifyTask(task, project, user);

// Client/external users get sensitive project fields stripped from responses
// (redact server-side — do not send-then-hide as v1 did). Project name stays.
export const redactProjectForUser = (project, user) => {
  if (user?.role !== "client") return project;
  const p = project?.toObject ? project.toObject() : { ...project };
  delete p.sponsor;
  delete p.projectManager;
  delete p.teamLead;
  delete p.projectToken;
  return p;
};

// Convenience bundle returned on GETs so the UI renders the right controls
// (still re-checked server-side on every mutation).
export const effectivePermissions = (project, user) => ({
  canManage: canManageProject(project, user),
  isMember: isProjectMember(project, user),
  isClient: user?.role === "client",
});
