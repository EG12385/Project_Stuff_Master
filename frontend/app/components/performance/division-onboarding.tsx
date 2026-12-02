import { useMemo, useState } from "react";
import { Link } from "react-router";
import { C } from "@/lib/palette";
import { useDivisionOnboarding, type OnboardingStage } from "@/hooks/use-performance";
import "./pack.css";

// The Onboarding section of a division page. Everyone who can open Performance sees every new client of the division and
// where it is, so two people never contact the same client and it is transparent. It is read-only: a client is worked on
// (documents, submitting, cancelling, transferring, adding to Onboarding) from the sales rep's own page, which only the rep,
// their manager and admins can open. No ID numbers, documents or credit results are shown here.
const STAGES: { key: OnboardingStage; label: string; hint: string; color: string }[] = [
  { key: "draft", label: "Draft", hint: "Being filled in by the rep", color: C.slate },
  { key: "vetting", label: "Vetting in progress", hint: "With the vetting team", color: C.blue },
  { key: "info", label: "Needs information", hint: "Sent back to the rep", color: C.orange },
  { key: "approved", label: "Approved", hint: "Ready for Onboarding", color: C.green },
  { key: "onboarding", label: "In Onboarding", hint: "Onboarding process under way", color: C.sky },
  { key: "active", label: "Active", hint: "", color: C.teal },
];
const BY_KEY = Object.fromEntries(STAGES.map((s) => [s.key, s]));
const PAGE = 12;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function DivisionOnboarding({ division }: { division: string }) {
  const { data, isLoading, isError } = useDivisionOnboarding(division);
  const [stage, setStage] = useState<OnboardingStage | null>(null); // click a tile to filter, click again to clear
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.items ?? []).filter((i) => (!stage || i.stage === stage) && (!needle || i.name.toLowerCase().includes(needle) || i.salesRepName.toLowerCase().includes(needle)));
  }, [data, stage, q]);

  if (isLoading || isError || !data) return null; // people without access to Performance simply do not get the section
  const rows = shown.slice(0, limit);

  return (
    <section className="pk-dark" aria-label="Onboarding">
      <h3 className="pk-hd" style={{ marginBottom: 6 }}>Onboarding</h3>
      <p style={{ textAlign: "center", fontSize: ".8125rem", color: "rgba(var(--w),.65)", margin: "0 0 16px" }}>
        New clients of this division in vetting and where each one is with, so nobody contacts the same client twice. You can work on a client from your personal page.
      </p>
      <div className="pk-spots" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        {STAGES.map((s) => (
          <button
            key={s.key} type="button" aria-pressed={stage === s.key} onClick={() => { setStage(stage === s.key ? null : s.key); setLimit(PAGE); }}
            className="pk-chart" style={{ borderTop: `4px solid ${s.color}`, textAlign: "left", cursor: "pointer", outline: stage === s.key ? `2px solid ${s.color}` : "none" }}
          >
            <div className="pk-chart-ttl" style={{ marginBottom: 4 }}>{s.label}</div>
            <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--pk-ink)" }}>{data.totals[s.key]}</div>
            <div style={{ fontSize: ".8125rem", color: "rgba(var(--w),.65)" }}>{s.key === "active" ? `Went active in the last ${data.activeDays} days` : s.hint}</div>
          </button>
        ))}
      </div>

      <div style={{ padding: "14px 0 0" }}>
        <input className="pk-search" type="search" placeholder="Search by client or sales rep" aria-label="Search the onboarding list" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
      </div>
      <div style={{ overflowX: "auto", marginTop: 10 }}>
        <table className="pk-tbl" style={{ minWidth: 820 }}>
          <thead><tr><th>Client</th><th>Status</th><th>Sales rep</th><th>Last updated</th><th>What is outstanding</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: "center", padding: "26px 12px", color: "rgba(var(--w),.6)" }}>{data.items.length === 0 ? "No new clients on their way in right now." : "Nothing matches."}</td></tr>
            ) : rows.map((i) => {
              const s = BY_KEY[i.stage];
              return (
                <tr key={i.key}>
                  <td style={{ fontWeight: 600 }}>{i.name}</td>
                  <td><span className="pk-pill" style={{ background: `${s.color}33`, color: "var(--pk-ink)" }}>{s.label}</span></td>
                  <td style={{ whiteSpace: "nowrap" }}>{i.salesRepName || "Not set"}</td>
                  <td style={{ whiteSpace: "nowrap", fontSize: ".8125rem", color: "rgba(var(--w),.7)" }}>{when(i.updatedAt)}</td>
                  <td style={{ fontSize: ".8125rem" }}>{i.outstanding.length ? i.outstanding.map((o) => <div key={o}>{o}</div>) : <span style={{ color: "rgba(var(--w),.55)" }}>Nothing outstanding</span>}</td>
                  <td style={{ textAlign: "right" }}>{i.repLink && <Link to={i.repLink} className="rp-btn" style={{ padding: "3px 10px", whiteSpace: "nowrap" }}>Open rep page</Link>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {shown.length > rows.length && <button type="button" className="pk-more" onClick={() => setLimit((n) => n + PAGE)}>Show more ({shown.length - rows.length} left)</button>}
    </section>
  );
}
