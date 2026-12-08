import { LayoutDashboard } from "lucide-react";
import { useNavigate } from "react-router";
import { Loader } from "@/components/loader";
import { DivisionOverview } from "@/components/dashboard/division-overview";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDashboardQuery } from "@/hooks/use-dashboard";

// Required to avoid Router GET error
export const loader = async () => {
  return null;
};

// Same dark dropdown as the Tools page.
const DARK_TRIGGER = "w-64 border-neutral-700 bg-neutral-800 text-white hover:bg-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700 [&_svg:not([class*='text-'])]:text-white data-[placeholder]:text-white";
const DARK_CONTENT = "border-neutral-700 bg-neutral-800 text-white";
const DARK_ITEM = "focus:bg-neutral-700 focus:text-white data-[disabled]:text-neutral-400 [&_svg:not([class*='text-'])]:text-white";

// The opening Dashboard: a high-level overview of every division, for all staff. Counts, percentages and flags only;
// the detail (and any money) lives on the division pages and in Global.
export default function DashboardRoute() {
  const { data, isLoading, isError } = useDashboardQuery();
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      {/* Pinned to the top, like the Tools page, so the division dropdown stays reachable while the page scrolls. */}
      <div className="sticky top-0 z-20 -mx-2 flex flex-col gap-3 border-b bg-background px-2 py-3 sm:-mx-6 sm:px-6 md:flex-row md:items-start md:justify-between lg:-mx-8 lg:px-8">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <LayoutDashboard className="size-6 text-primary" /> ICTGlobe Live Dashboard (Data)
          </h1>
          <p className="text-sm text-foreground/70">A live overview of every division. Choose a division to go straight to its page.</p>
        </div>
        <Select value="all" onValueChange={(v) => { const d = data?.divisions.find((x) => x.key === v); if (d) navigate(d.view); }}>
          <SelectTrigger className={DARK_TRIGGER} aria-label="Go to a division"><SelectValue /></SelectTrigger>
          <SelectContent className={DARK_CONTENT}>
            <SelectItem value="all" className={DARK_ITEM}>All divisions</SelectItem>
            {(data?.divisions ?? []).map((d) => <SelectItem key={d.key} value={d.key} className={DARK_ITEM}>{d.title}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? <Loader /> : isError || !data ? (
        <div className="text-foreground/70">The Dashboard could not be loaded. Please try again in a moment.</div>
      ) : (
        <DivisionOverview data={data} />
      )}
    </div>
  );
}
