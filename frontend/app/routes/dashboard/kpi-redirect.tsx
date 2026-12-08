import { Navigate, useLocation } from "react-router";

// "KPIs" is now called Global. Old links and bookmarks (also with ?view=...) land there.
export default function KpiOldAddress() {
  const { search } = useLocation();
  return <Navigate to={`/global${search}`} replace />;
}
