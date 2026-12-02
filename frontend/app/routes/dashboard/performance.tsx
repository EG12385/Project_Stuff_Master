import { Link } from "react-router";
import { Building2, FolderKanban, Headset, LayoutGrid, Settings2, TrendingUp, Wallet, Waypoints, type LucideIcon } from "lucide-react";
import { Loader } from "@/components/loader";
import { useDivisions, type DivisionMeta } from "@/hooks/use-performance";
import { C } from "@/lib/palette";

// Performance: one card per division (v1's eight, in v1's order). The sales divisions show their client numbers;
// the others are short pages for now.
const LOOK: Record<string, { icon: LucideIcon; color: string }> = {
  finance: { icon: Wallet, color: C.violet },
  "commercial-north": { icon: TrendingUp, color: C.blue },
  "commercial-south": { icon: TrendingUp, color: C.sky },
  enterprise: { icon: Building2, color: C.teal },
  operations: { icon: Settings2, color: C.orange },
  support: { icon: Headset, color: C.green },
  "service-edge": { icon: Waypoints, color: C.pink },
  "project-management": { icon: FolderKanban, color: C.yellow },
};

const Stat = ({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) => (
  <div>
    <p className={`text-xl font-bold tabular-nums ${highlight && value > 0 ? "text-amber-600" : ""}`}>{value}</p>
    <p className="text-xs text-muted-foreground">{label}</p>
  </div>
);

function DivisionCard({ d }: { d: DivisionMeta }) {
  const look = LOOK[d.key] ?? { icon: LayoutGrid, color: C.slate };
  const Icon = look.icon;
  return (
    <Link
      to={`/performance/${d.key}`}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="h-1.5" style={{ background: look.color }} aria-hidden="true" />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg" style={{ background: `${look.color}33` }}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-semibold leading-tight">{d.name}</h2>
            <p className="text-xs text-muted-foreground">{d.description}</p>
          </div>
        </div>
        {d.totals ? (
          <div className="grid grid-cols-3 gap-2 border-t pt-3">
            <Stat label="Clients" value={d.totals.clients} />
            <Stat label="Active" value={d.totals.active} />
            <Stat label="New clients" value={d.totals.newClients.total} highlight />
          </div>
        ) : (
          <p className="border-t pt-3 text-xs text-muted-foreground">Monthly performance pack coming.</p>
        )}
      </div>
    </Link>
  );
}

export default function Performance() {
  const { data, isLoading } = useDivisions();
  if (isLoading) return <Loader />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold"><TrendingUp className="size-6 text-primary" />Performance</h1>
        <p className="text-sm text-muted-foreground">How each department is doing. Open a division you are part of to see its overview and any actions associated with your employment role.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {(data?.divisions ?? []).map((d) => <DivisionCard key={d.key} d={d} />)}
      </div>
    </div>
  );
}
