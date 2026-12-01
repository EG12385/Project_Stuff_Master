import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, CalendarDays, Pencil, ShieldAlert } from "lucide-react";
import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { PackClientsPanel } from "@/components/performance/pack-clients-panel";
import { PackSofPanel } from "@/components/performance/pack-sof-panel";
import { ACCENTS } from "@/components/performance/pack-view";
import { CartoonAvatar, avatarFor } from "@/components/performance/avatars";
import { AiCard, AvatarPicker, CustomerCard, KpiCard, SofCard, ToolsCard, TrendCard } from "@/components/performance/rep-cards";
import { RepCalendar } from "@/components/performance/rep-calendar";
import { ThemeToggle, usePkTheme } from "@/components/performance/theme";
import { C } from "@/lib/palette";
import { useRep } from "@/hooks/use-performance";
import { useAuth } from "@/provider/auth-context";
import "@/components/performance/pack.css";

// A sales rep's own page, opened from "View clients" on the division page. It is for the sales rep, the person they report
// to (set in Members) and admins. Top: the rep's picture and name (with the calendar), then new MRC against target by
// business quarter. Below: personal KPIs and the customer base, SOF performance across the page, then the AI overview and
// the SLiM tools. Personal KPIs, the AI overview and the calendar are mock-ups for now.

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
  const { theme } = usePkTheme();
  const [clientsOpen, setClientsOpen] = useState(false);
  const [sofsOpen, setSofsOpen] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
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
  const counts = data.rep.counts;
  const avatar = avatarFor(data.rep.name, data.avatar);
  const onboardUrl = data.isSelf || isAdmin ? `/onboarding/new?${new URLSearchParams({ rep: data.rep.name, branch: data.division.branch }).toString()}` : undefined;
  const inactive = data.rep.clients.filter((c) => (c.kind === "billing" && c.status === "Stopped") || (c.kind === "onboarding" && (c.status === "Suspended" || c.status === "Inactive"))).length;

  return (
    <div className="space-y-4">
      <div>{back}<h1 className="text-2xl font-bold">{data.rep.name}</h1><p className="text-sm text-muted-foreground">Sales rep, {data.division.name}. Private to {data.isSelf ? "you, your manager" : "the rep, their manager"} and admins.</p></div>

      <div className="pk rp" style={{ ...accent, padding: 16 }} data-pk-theme={theme}>
        <div className="rp-hero">
          <div className="rp-card rp-id">
            <div className="rp-photo">
              <CartoonAvatar id={avatar} size="100%" />
              <button type="button" onClick={() => setPickOpen(true)} aria-label="Change the picture" title="Change the picture"><Pencil size={14} aria-hidden="true" /></button>
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="rp-name">{data.rep.name}</div>
              <div className="rp-sub">Sales rep, {data.division.name}</div>
              <span className="rp-chip g">{counts.active} active</span><span className="rp-chip r">{inactive} inactive</span>{counts.inVetting > 0 && <span className="rp-chip a">{counts.inVetting} in vetting</span>}
              <div className="rp-icons">
                <button type="button" className="rp-iconbtn" onClick={() => setCalOpen(true)}><CalendarDays size={18} aria-hidden="true" />Calendar</button>
                <ThemeToggle />
              </div>
            </div>
          </div>
          <div className="rp-hero-pic"><Hero /></div>
        </div>

        <TrendCard page={data} />

        <div className="rp-grid">
          <KpiCard />
          <CustomerCard page={data} onOpen={() => setClientsOpen(true)} onboardUrl={onboardUrl} />
          <SofCard page={data} onViewSofs={() => setSofsOpen(true)} />
          <AiCard name={data.rep.name} />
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
      {calOpen && <RepCalendar name={data.rep.name} accent={accent} onClose={() => setCalOpen(false)} />}
      {pickOpen && <AvatarPicker page={data} current={avatar} onClose={() => setPickOpen(false)} />}
    </div>
  );
}
