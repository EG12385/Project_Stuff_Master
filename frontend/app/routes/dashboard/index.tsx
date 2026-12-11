import { Loader } from "@/components/loader";
import { DivisionOverview } from "@/components/dashboard/division-overview";
import { useDashboardQuery } from "@/hooks/use-dashboard";

// Required to avoid Router GET error
export const loader = async () => {
  return null;
};

// Today's date for the page title, e.g. "Tuesday, 8 December 2026".
const today = () => new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

// The opening Dashboard: a high-level overview of every division, for all staff. Counts, percentages and flags only;
// the detail (and any money) lives on the division pages and in Global. Each card's View button opens its division.
export default function DashboardRoute() {
  const { data, isLoading, isError } = useDashboardQuery();

  return (
    <div className="space-y-6">
      {/* Page title, in the same place and style as the Tools page. */}
      <div className="pb-1">
        <h1 className="t-h1">
          ICTGlobe Live Dashboard: {today()}
        </h1>
        <p className="mt-0.5 t-body text-muted-foreground">A live overview of every division. To open a division use view on a card.</p>
      </div>

      {isLoading ? <Loader /> : isError || !data ? (
        <div className="t-body text-foreground">The Dashboard could not be loaded. Please try again in a moment.</div>
      ) : (
        <DivisionOverview data={data} />
      )}
    </div>
  );
}
