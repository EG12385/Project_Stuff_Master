import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { PackClientsPanel } from "@/components/performance/pack-clients-panel";
import { PackSofPanel } from "@/components/performance/pack-sof-panel";
import { ACCENTS } from "@/components/performance/pack-view";
import { AiCard, CalendarCard, CustomerCard, KpiCard, SofCard, ToolsCard, TrendCard, repColor } from "@/components/performance/rep-cards";
import { C } from "@/lib/palette";
import { useRep } from "@/hooks/use-performance";
import { useAuth } from "@/provider/auth-context";
import "@/components/performance/pack.css";

// A sales rep's own page, opened from "View clients" on the division page. It is for the sales rep, the person they report
// to (set in Members) and admins. Top: how the rep has done against their target. Below: six cards (personal KPIs, an AI
// overview, the customer base, SOF performance, a calendar and the SLiM tools). Personal KPIs, the AI overview and the
// calendar are mock-ups for now.
const initials = (name: string) => { const p = name.trim().split(/\s+/); return p.length >= 2 ? p[0][0] + p[1][0] : (p[0]?.[0] ?? "?"); };

// A placeholder picture until real photos are chosen: a small skyline in the app palette.
const Hero = () => (
  <svg viewBox="0 0 190 110" width="100%" height="100%" role="img" aria-label="Placeholder picture" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2f66" /><stop offset="1" stopColor="#0E1F5B" /></linearGradient>
      <linearGradient id="hero-b1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.sky} /><stop offset="1" stopColor="#1E7BB0" /></linearGradient>
      <linearGradient id="hero-b2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.violet} /><stop offset="1" stopColor="#6B46F5" /></linearGradient>
      <linearGradient id="hero-b3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.teal} /><stop offset="1" stopColor="#08869E" /></linearGradient>
    </defs>
    <rect width="190" height="110" fill="url(#hero-sky)" />
    <circle cx="150" cy="30" r="15" fill={C.yellow} opacity=".9" />
    <rect x="14" y="52" width="30" height="58" fill="url(#hero-b1)" /><rect x="50" y="30" width="34" height="80" fill="url(#hero-b2)" />
    <rect x="90" y="60" width="28" height="50" fill="url(#hero-b3)" /><rect x="124" y="70" width="52" height="40" fill="url(#hero-b1)" />
    {[0, 1, 2, 3].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={58 + c * 14} y={38 + r * 16} width="8" height="8" fill="rgba(255,255,255,.55)" />))}
  </svg>
);

export default function PerformanceRep() {
  const { division = "", rep = "" } = useParams();
  const name = decodeURIComponent(rep);
  const { data, isLoading, error } = useRep(division, name);
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [clientsOpen, setClientsOpen] = useState(false);
  const [sofsOpen, setSofsOpen] = useState(false);
  const back = (
    <Link to={`/performance/${division}`} className="mb-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Back to the division</Link>
  );

  if (isLoading) return <Loader />;
  if (error || !data) {
    const forbidden = (error as any)?.response?.status === 403;
    return (
      <div className="space-y-3 py-10 text-center">
        {forbidden && <ShieldAlert className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />}
        <p className="text-lg font-semibold">{forbidden ? "This page is private" : "We could not find that sales rep"}</p>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">{forbidden ? "A sales rep's page is open to the rep, the person they report to, and admins." : "They may not be in this division."}</p>
        <Button variant="outline" onClick={() => navigate(`/performance/${division}`)}>Back to the division</Button>
      </div>
    );
  }

  const a = ACCENTS[division] ?? ACCENTS["commercial-north"];
  const accent = { "--div": a.div, "--div-dark": a.dark, "--div-strip": a.strip } as React.CSSProperties;
  const col = repColor(data.rep.name);
  const counts = data.rep.counts;
  const onboardUrl = data.isSelf || isAdmin ? `/onboarding/new?${new URLSearchParams({ rep: data.rep.name, branch: data.division.branch }).toString()}` : undefined;
  const inactive = data.rep.clients.filter((c) => (c.kind === "billing" && c.status === "Stopped") || (c.kind === "onboarding" && (c.status === "Suspended" || c.status === "Inactive"))).length;

  return (
    <div className="space-y-4">
      <div>{back}<h1 className="text-2xl font-bold">{data.rep.name}</h1><p className="text-sm text-muted-foreground">Sales rep, {data.division.name}. Private to {data.isSelf ? "you, your manager" : "the rep, their manager"} and admins.</p></div>

      <div className="pk rp" style={{ ...accent, padding: 16 }}>
        <div className="rp-hero">
          <div className="rp-card" style={{ flex: "1 1 320px", display: "flex", gap: 14, alignItems: "center" }}>
            <div style={{ width: 64, height: 64, borderRadius: "50%", background: col.color, color: "#0c1628", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "1.3rem", flexShrink: 0, boxShadow: `0 0 0 3px ${col.dark}55, 0 6px 14px rgba(0,0,0,.4)` }} aria-hidden="true">{initials(data.rep.name)}</div>
            <div>
              <div style={{ fontSize: "1.05rem", fontWeight: 600, color: "#fff" }}>{data.rep.name}</div>
              <div style={{ fontSize: ".74rem", color: "rgba(255,255,255,.55)", marginBottom: 6 }}>Sales rep, {data.division.name}</div>
              <span className="rp-chip g">{counts.active} active</span><span className="rp-chip r">{inactive} inactive</span>{counts.inVetting > 0 && <span className="rp-chip a">{counts.inVetting} in vetting</span>}
            </div>
          </div>
          <div className="rp-hero-pic"><Hero /></div>
        </div>

        <TrendCard page={data} />

        <div className="rp-grid">
          <KpiCard />
          <AiCard name={data.rep.name} />
          <CustomerCard page={data} onOpen={() => setClientsOpen(true)} onboardUrl={onboardUrl} />
          <SofCard page={data} onViewSofs={() => setSofsOpen(true)} />
          <CalendarCard name={data.rep.name} />
          <ToolsCard />
        </div>
      </div>

      {clientsOpen && <PackClientsPanel rep={data.rep} accent={accent} isOfficer={isAdmin} onboardUrl={onboardUrl} onClose={() => setClientsOpen(false)} />}
      {sofsOpen && (
        <PackSofPanel
          sofs={data.sofs} title={`${data.rep.name.split(/\s+/)[0]} — SOF List`} total={data.sofTotal} asOf={data.pack?.importedAt ?? new Date().toISOString()}
          source={data.pack ? `Refreshed monthly from the billing system. Pack: ${data.pack.period}.` : "No data yet."} accent={accent} onClose={() => setSofsOpen(false)}
        />
      )}
    </div>
  );
}
