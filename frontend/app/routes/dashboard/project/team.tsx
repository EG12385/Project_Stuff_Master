import { useParams } from "react-router";
import { Crown, ShieldCheck, User, Users } from "lucide-react";

import { Loader } from "@/components/loader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UseProjectQuery } from "@/hooks/use-project";

type Member = {
  user?: { _id: string; name?: string; profilePicture?: string };
  role?: "manager" | "contributor" | "viewer";
};

const ROLE_META: Record<string, { label: string; badge: string }> = {
  manager: {
    label: "Manager",
    badge: "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
  },
  contributor: {
    label: "Contributor",
    badge:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  viewer: {
    label: "Viewer",
    badge: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  },
};

const initials = (name?: string) =>
  (name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const Team = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { data, isLoading, isError } = UseProjectQuery(projectId!);

  if (isLoading) return <Loader />;
  if (isError || !data)
    return <div className="text-muted-foreground">Unable to load team</div>;

  const project = data.project;
  const members = ((project?.members as Member[]) ?? []).filter((m) => m?.user);

  const leadership = [
    { label: "Sponsor", value: project.sponsor, Icon: Crown },
    { label: "Project Manager", value: project.projectManager, Icon: ShieldCheck },
    { label: "Team Lead", value: project.teamLead, Icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Users className="size-6 text-primary" /> Team
      </h1>

      {/* Leadership */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Leadership</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-x-10 gap-y-4">
          {leadership.map(({ label, value, Icon }) => (
            <div key={label} className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {label}
                </p>
                <p className="text-base font-semibold text-foreground">
                  {value || "—"}
                </p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Members */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">
            Members ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="text-base text-muted-foreground italic">
              No team members assigned yet.
            </p>
          ) : (
            <ul className="divide-y">
              {members.map((m, i) => {
                const meta = ROLE_META[m.role ?? "contributor"] ?? ROLE_META.viewer;
                return (
                  <li
                    key={m.user?._id ?? i}
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                      {initials(m.user?.name)}
                    </span>
                    <span className="flex-1 text-base font-medium text-foreground">
                      {m.user?.name || "Unknown"}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
            <User className="size-3.5" /> Team members are set via the project's
            edit form (leadership &amp; assigned members).
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Team;
