import { Navigate } from "react-router";

// "Divisions" is now called Performance. Old links and bookmarks land there.
export default function Divisions() {
  return <Navigate to="/performance" replace />;
}
