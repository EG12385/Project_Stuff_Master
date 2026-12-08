import { fetchData } from "@/lib/fetch-util";
import { useQuery } from "@tanstack/react-query";

// The opening Dashboard: eight division cards of counts, percentages and flags (the server never sends rand amounts or names).
export type FlagLevel = "red" | "amber";
export interface DashboardFlag { label: string; count: number; unit?: string; level: FlagLevel; hint?: string }
// A small chart on a card: counts or percentages only. tone colours one bar red or amber; stacked shows b (e.g. delayed) on top of a.
export interface DashboardChart {
  caption: string; valueLabel?: string; stacked?: boolean; seriesA?: string; seriesB?: string; unit?: string; ref?: number;
  bars: { label: string; a: number; b?: number; tone?: FlagLevel | null; hover?: string }[];
}
export interface DashboardCard {
  key: string; title: string; view: string;
  chart?: DashboardChart | null;
  status: "green" | "amber" | "red" | "grey";
  statusLabel?: string; // overrides the badge text, e.g. "No sales yet"
  metrics: { label: string; value: number | string; note?: string }[];
  attention: DashboardFlag[];
  upcoming: { label: string; count: number; unit?: string }[];
}
export interface DashboardData {
  divisions: DashboardCard[];
  today: { key: string; division: string; view: string; label: string; count: number; unit?: string; level: FlagLevel; hint?: string }[];
  live: boolean; period: string; updatedAt: string | null; stale: boolean; missing: number;
}

export const useDashboardQuery = () =>
  useQuery<DashboardData>({
    queryKey: ["dashboard-overview"],
    queryFn: () => fetchData("/dashboard/overview"),
    refetchInterval: 60_000, // the server keeps its own copy fresh; this just picks up the newest
    staleTime: 30_000,
  });
