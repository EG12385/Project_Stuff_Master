import { memo, useMemo, useState } from "react";
import { Link } from "react-router";
import { Badge, Kpi, Kpis, Person, Tbl } from "../operations/ui";
import { shortDate } from "@/lib/operations";
import type { DivisionOnboarding, OnboardingStage } from "@/hooks/use-performance";

// New Onboarding: every new client of the division and where it is, so two people never approach the same client and the whole team
// sees the same picture. It is read-only: a client is worked on (documents, submitting, cancelling, transferring) from the rep's own page.
// No ID numbers, documents or credit results are shown here. The list comes from SLiM's own vetting and Onboarding records.
export const STAGES: { key: OnboardingStage; label: string; hint: string; tone: "g" | "a" | "r" | "n" }[] = [
  { key: "draft", label: "Draft", hint: "Being filled in by the rep", tone: "n" },
  { key: "vetting", label: "Vetting in progress", hint: "With the vetting team", tone: "a" },
  { key: "info", label: "Needs information", hint: "Sent back to the rep", tone: "r" },
  { key: "approved", label: "Approved", hint: "Ready for Onboarding", tone: "g" },
  { key: "onboarding", label: "In Onboarding", hint: "Onboarding process under way", tone: "a" },
  { key: "active", label: "Active", hint: "Recently went active", tone: "g" },
];
const BY_KEY = Object.fromEntries(STAGES.map((s) => [s.key, s]));

function NewOnboardingSection({ ob }: { ob: DivisionOnboarding }) {
  const [stage, setStage] = useState<OnboardingStage | "all">("all");
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const inQ = (i: DivisionOnboarding["items"][number]) => !needle || [i.name, i.salesRepName].join(" ").toLowerCase().includes(needle);
  const base = useMemo(() => ob.items.filter(inQ), [ob.items, needle]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = base.filter((i) => stage === "all" || i.stage === stage);
  const comingIn = ob.totals.draft + ob.totals.vetting + ob.totals.info + ob.totals.approved;
  return (
    <section id="s-onboarding">
      <div className="sec">
        <div className="hd">Onboarding</div>
        <Kpis>
          <Kpi value={comingIn} label="Clients on their way in" sub="draft, vetting, info, approved" />
          <Kpi value={ob.totals.vetting} label="In vetting" />
          <Kpi value={ob.totals.info} label="Need information" tone={ob.totals.info > 0 ? "bad" : "good"} />
          <Kpi value={ob.totals.approved} label="Approved, not yet in Onboarding" />
          <Kpi value={ob.totals.onboarding} label="In Onboarding" />
          <Kpi value={ob.totals.active} label="Went active" sub={`last ${ob.activeDays} days`} tone="good" />
        </Kpis>
        <div className="tools" style={{ marginTop: 12 }}>
          <button type="button" className={`pill ${stage === "all" ? "on" : ""}`} onClick={() => setStage("all")}>All<span className="cnt">{base.length}</span></button>
          {STAGES.map((s) => (
            <button key={s.key} type="button" className={`pill ${stage === s.key ? "on" : ""}`} onClick={() => setStage(s.key)} title={s.hint}>{s.label}<span className="cnt">{base.filter((i) => i.stage === s.key).length}</span></button>
          ))}
          <input className="srch" type="search" placeholder="Search client or sales rep…" aria-label="Search the new clients" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="muted" style={{ margin: "0 0 10px" }}>Showing <b>{rows.length}</b> of {ob.items.length} client{ob.items.length === 1 ? "" : "s"}</div>
        <div className="muted" style={{ margin: "-4px 0 10px" }}>New clients can only be added from a CRM&apos;s personal page.</div>
        <Tbl
          name="Onboarding"
          head={["Client", "Status", "Sales rep", "Last updated", "What is outstanding", ""]}
          empty={ob.items.length ? "Nothing matches." : "No new clients on their way in right now."}
          rows={rows.map((i) => [
            <b key="n">{i.name}</b>,
            <Badge key="s" tone={BY_KEY[i.stage]?.tone ?? "n"}>{BY_KEY[i.stage]?.label ?? i.stage}</Badge>,
            i.salesRepName ? <Person key="r" name={i.salesRepName} /> : <span key="r" className="muted">Not set</span>,
            shortDate(i.updatedAt),
            i.outstanding.length ? i.outstanding.join(" · ") : "Nothing outstanding",
            i.repLink ? <Link key="l" to={i.repLink} style={{ fontWeight: 700, color: "var(--pk-ink)", textDecoration: "underline dotted", whiteSpace: "nowrap" }}>Open rep page</Link> : "",
          ])}
        />
      </div>
    </section>
  );
}
export const NewOnboarding = memo(NewOnboardingSection);
