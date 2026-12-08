import { Loader } from "@/components/loader";
import { DivisionOverview } from "@/components/dashboard/division-overview";
import { useDashboardQuery } from "@/hooks/use-dashboard";

// Required to avoid Router GET error
export const loader = async () => {
  return null;
};

// The opening Dashboard: a high-level overview of every division, for all staff. Counts, percentages and flags only;
// the detail (and any money) lives on the division pages and in Global.
export default function DashboardRoute() {
  const { data, isLoading, isError } = useDashboardQuery();

  if (isLoading) return <Loader />;
  if (isError || !data) {
    return <div className="text-muted-foreground">The Dashboard could not be loaded. Please try again in a moment.</div>;
  }
  return <DivisionOverview data={data} />;
}
