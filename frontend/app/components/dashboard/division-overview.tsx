import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Info } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DIVISION_COLOR } from "@/lib/divisions";
import { MiniChart } from "./mini-chart";
import { usePkTheme, lighten } from "@/components/performance/theme";
import type { DashboardCard, DashboardData, FlagLevel } from "@/hooks/use-dashboard";

/* The opening Dashboard: one card per division, in the same warm "vintage" style as the Global (KPI) page.
   Each card = status, three headline numbers, what needs attention, what is coming up, and a View button.
   Everything shown is a count, a percentage or a flag: no rand amounts and no names. */

// The Dashboard cards use the same division colours as the EXCO Divisional Updates (lib/divisions.ts).
const COLOUR: Record<string, string> = {
  operations: DIVISION_COLOR.operations,
  "channel-support": DIVISION_COLOR.support_resellers,
  "direct-support": DIVISION_COLOR.support_service_edge,
  finance: DIVISION_COLOR.finance,
  "commercial-north": DIVISION_COLOR.commercial_north,
  "commercial-south": DIVISION_COLOR.commercial_south,
  enterprise: DIVISION_COLOR.enterprise,
  projects: DIVISION_COLOR.projects,
};

const DOT: Record<FlagLevel, string> = { red: "bg-red-500", amber: "bg-amber-500" };
const MAX_FLAGS = 4;

const ago = (iso: string | null) => {
  if (!iso) return "";
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m === 1) return "1 minute ago";
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  return `${h} hour${h === 1 ? "" : "s"} ago`;
};

function DivisionCard({ d }: { d: DashboardCard }) {
  const { theme } = usePkTheme();
  const colour = COLOUR[d.key] ?? "#8a6d3b";
  const shown = d.attention.slice(0, MAX_FLAGS);
  const more = d.attention.length - shown.length;
  return (
    <Card className="flex flex-col overflow-hidden border-t-[6px] border-border shadow-md transition-shadow hover:shadow-lg" style={{ borderTopColor: colour }}>
      <CardHeader className="pb-2">
        <CardTitle className="t-h1 font-extrabold" style={{ color: theme === "dark" ? lighten(colour, 0.5) : colour }}>{d.title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        {d.status === "grey" && d.metrics.length === 0 ? (
          <p className="py-6 text-center t-body italic text-foreground/80">No data yet for this division.</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              {d.metrics.map((m) => (
                <div key={m.label} className="min-w-0">
                  <p className="t-h1 font-extrabold leading-none tabular-nums text-foreground">{m.value}</p>
                  <p className="mt-1.5 t-small font-medium leading-tight text-foreground">{m.label}</p>
                  {m.note && <p className="t-small leading-tight text-foreground/80">{m.note}</p>}
                </div>
              ))}
            </div>

            {d.chart && <div className="border-t pt-2.5"><MiniChart chart={d.chart} colour={colour} /></div>}

            <div className="space-y-1.5 border-t pt-2.5">
              <p className="t-small font-bold uppercase tracking-wide text-foreground">Needs attention</p>
              {shown.length === 0 ? (
                <p className="flex items-center gap-1.5 t-body text-emerald-800 dark:text-emerald-300"><CheckCircle2 className="size-3.5" />Nothing flagged right now.</p>
              ) : (
                <ul className="space-y-1">
                  {shown.map((a) => (
                    <li key={a.label} className="flex items-start gap-2 t-body">
                      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${DOT[a.level]}`} aria-label={a.level} />
                      <span className="min-w-0"><b className="tabular-nums">{a.count}{a.unit ?? ""}</b> {a.label}{a.hint && <span className="text-foreground/80"> ({a.hint})</span>}</span>
                    </li>
                  ))}
                  {more > 0 && <li className="pl-4 t-small text-foreground/80">and {more} more on the division page</li>}
                </ul>
              )}
            </div>

            {d.upcoming.length > 0 && (
              <div className="space-y-1 border-t pt-2.5">
                <p className="flex items-center gap-1.5 t-small font-bold uppercase tracking-wide text-foreground"><CalendarClock className="size-3.5" />Coming up</p>
                <ul className="space-y-0.5">
                  {d.upcoming.map((u) => (
                    <li key={u.label} className="flex items-baseline justify-between gap-2 t-body text-foreground">
                      <span>{u.label}</span><b className="tabular-nums">{u.count}{u.unit ?? ""}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
        <div className="mt-auto pt-1">
          <Button asChild variant="outline" className="w-full gap-1.5 t-body font-semibold"><Link to={d.view}>View<ArrowRight className="size-3.5" /></Link></Button>
        </div>
      </CardContent>
    </Card>
  );
}

// Needs attention today: left column = Operations and the support/finance cards, right column = Commercial and Projects.
const LEFT_COLUMN = ["operations", "channel-support", "direct-support", "finance"];

export function DivisionOverview({ data }: { data: DashboardData }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 t-small text-foreground">
        <span className="flex items-center gap-2"><Info className="size-4 shrink-0" style={{ color: "#8a6d3b" }} />
          {data.live ? <>Live figures{data.period ? <> · billing period <b>{data.period}</b></> : null}</> : "Live data is not connected on this server."}
        </span>
        <span>{data.updatedAt ? `Updated ${ago(data.updatedAt)}${data.stale ? " (refreshing)" : ""}` : ""}{data.missing > 0 ? ` · ${data.missing} source${data.missing === 1 ? "" : "s"} unavailable` : ""}</span>
      </div>

      {data.today.length > 0 && (
        <Card className="border-l-4 border-l-red-500 shadow-md">
          <CardContent className="space-y-3 p-5">
            <p className="flex items-center gap-2 t-h2"><AlertTriangle className="size-5 text-red-600" />Needs attention today</p>
            <div className="grid gap-x-8 gap-y-1.5 pt-1 md:grid-cols-2">
              {[data.today.filter((t) => LEFT_COLUMN.includes(t.key)), data.today.filter((t) => !LEFT_COLUMN.includes(t.key))].map((col, i) => (
                <ul key={i} className="space-y-1.5">
                  {col.map((t) => (
                    <li key={t.division + t.label} className="flex items-start gap-2 t-body">
                      <span className={`mt-2 size-2.5 shrink-0 rounded-full ${DOT[t.level]}`} />
                      <span><Link to={t.view} className="font-semibold hover:underline">{t.division}</Link>: <b className="tabular-nums">{t.count}{t.unit ?? ""}</b> {t.label}</span>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {data.divisions.map((d) => <DivisionCard key={d.key} d={d} />)}
      </div>
    </div>
  );
}
