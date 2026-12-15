import { useParams } from "react-router";
import { CommercialRepPage } from "@/components/performance/commercial/rep-page";
import { FinanceStaffPage } from "@/components/performance/finance/staff-page";
import { SupportStaffPage } from "@/components/performance/support/staff-page";

// A staff member's own page, opened from the division page. Live data, standard personal-page layout.
// Sales reps: commercial/rep-page.tsx. Finance staff: finance/staff-page.tsx. Support staff (Channel and Direct): support/staff-page.tsx.
export default function PerformanceRep() {
  const { division = "", rep = "" } = useParams();
  const name = decodeURIComponent(rep);
  if (division === "finance") return <FinanceStaffPage name={name} />;
  if (division === "support" || division === "service-edge") return <SupportStaffPage divisionKey={division} name={name} />;
  return <CommercialRepPage divisionKey={division} rep={name} />;
}
