import { Link } from "react-router";
import { TrendingDown } from "lucide-react";
import { useAuth } from "@/provider/auth-context";
import { isAdminTier, isDivisionManager } from "@/lib/access";
import { Building2, FolderKanban, Headset, LayoutGrid, Settings2, TrendingUp, Wallet, Waypoints, type LucideIcon } from "lucide-react";
import { Loader } from "@/components/loader";
import { useDivisions, type DivisionMeta } from "@/hooks/use-performance";
import { DIVISION_COLOR } from "@/lib/divisions";
import { usePkTheme, lighten } from "@/components/performance/theme";


// Performance: one card per division, in the same order and colours as the Dashboard (the colours are the EXCO Divisional
// Updates colours). The sales divisions show their client numbers, Operations its live counts; the others are short pages for now.
const LOOK: Record<string, { icon: LucideIcon; color: string }> = {
  operations: { icon: Settings2, color: DIVISION_COLOR.operations },
  support: { icon: Headset, color: DIVISION_COLOR.support_resellers },
  "service-edge": { icon: Waypoints, color: DIVISION_COLOR.support_service_edge },
  finance: { icon: Wallet, color: DIVISION_COLOR.finance },
  "commercial-north": { icon: TrendingUp, color: DIVISION_COLOR.commercial_north },
  "commercial-south": { icon: TrendingUp, color: DIVISION_COLOR.commercial_south },
  enterprise: { icon: Building2, color: DIVISION_COLOR.enterprise },
  "project-management": { icon: FolderKanban, color: DIVISION_COLOR.projects },
};

const Stat = ({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) => (
  <div>
    <p className={`t-h2 tabular-nums ${highlight && value > 0 ? "text-amber-600" : ""}`}>{value}</p>
    <p className="t-small text-muted-foreground">{label}</p>
  </div>
);

function DivisionCard({ d }: { d: DivisionMeta }) {
  const { theme } = usePkTheme();
  const look = LOOK[d.key] ?? { icon: LayoutGrid, color: "#64748b" };
  const Icon = look.icon;
  const locked = d.canOpen === false;
  const Wrap = ({ children }: { children: React.ReactNode }) => locked ? (
    <div className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-md" aria-disabled="true" title="Your profile does not include this division">{children}</div>
  ) : (
    <Link
      to={`/performance/${d.key}`}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-md transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >{children}</Link>
  );
  return (
    <Wrap>
      <div className="h-1.5" style={{ background: look.color }} aria-hidden="true" />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg" style={{ background: `${look.color}33` }}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="t-h1 font-extrabold leading-tight" style={{ color: theme === "dark" ? lighten(look.color, 0.5) : look.color }}>{d.name}</h2>
            <p className="t-small text-muted-foreground">{d.description}</p>
          </div>
        </div>
        {d.totals ? (
          <div className="grid grid-cols-3 gap-2 border-t pt-3">
            <Stat label="Clients" value={d.totals.clients} />
            <Stat label="Active" value={d.totals.active} />
            <Stat label="New clients" value={d.totals.newClients.total} highlight />
          </div>
        ) : d.headline?.length ? (
          <div className="grid grid-cols-3 gap-2 border-t pt-3">
            {d.headline.map((h) => <Stat key={h.label} label={h.label} value={h.value} highlight={h.highlight} />)}
          </div>
        ) : locked ? (
          <p className="border-t pt-3 t-small text-muted-foreground">Overview only.</p>
        ) : (
          <p className="border-t pt-3 t-small text-muted-foreground">Monthly performance pack coming.</p>
        )}
        {locked ? <p className="t-small text-muted-foreground">🔒 Not part of your profile. From your profile account, ask an administrator if you need access.</p> : null}
      </div>
    </Wrap>
  );
}

export default function Performance() {
  const { data, isLoading } = useDivisions();
  const { user } = useAuth();
  if (isLoading) return <Loader />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="t-h1">Performance</h1>
        <p className="t-body text-muted-foreground">How each department is doing. Open a division you are part of to see its overview and any actions associated with your employment role.</p>
        {isAdminTier(user) || isDivisionManager(user) ? <Link to="/performance/billing-monitor" className="mt-2 inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold hover:bg-muted"><TrendingDown className="size-4" aria-hidden="true" />Billing monitor: how each CRM is trending</Link> : null}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {(data?.divisions ?? []).map((d) => <DivisionCard key={d.key} d={d} />)}
      </div>
    </div>
  );
}
