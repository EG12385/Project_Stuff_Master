import { useParams } from "react-router";
import { ClientPage } from "@/components/performance/commercial/client-page";

// One client account of a Commercial division, opened from a sales rep's client list (View).
export default function PerformanceClient() {
  const { division = "", account = "" } = useParams();
  return <ClientPage divisionKey={division} account={decodeURIComponent(account)} />;
}
