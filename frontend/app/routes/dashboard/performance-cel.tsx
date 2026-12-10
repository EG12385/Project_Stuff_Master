import { useParams } from "react-router";
import { CelPage } from "@/components/performance/operations/cel-page";

// A CEL's portfolio page (Performance → Operations → CEL). Access is the same as the Operations page: the server only sends
// the figures to people who may open the Operations division.
export default function PerformanceCel() {
  const { cel = "" } = useParams();
  return <CelPage name={decodeURIComponent(cel)} />;
}
