import { Navigate, useLocation } from "react-router";

// The old address of the New client form. It now lives in Vetting, so old links and bookmarks are sent there.
export default function OnboardingNewRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/vetting/new${search}`} replace />;
}
