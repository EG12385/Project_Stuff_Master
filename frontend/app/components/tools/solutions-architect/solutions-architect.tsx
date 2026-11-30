import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, MessageSquare, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AskDialog } from "./ask-dialog";
import type { WheelContact } from "../product-wheel/types";
import { STATUS_LABEL, type ProductRef, type Scenario, type ScenarioData, type ScenarioStatus } from "./types";

import type { ProductLookup } from "@/lib/scenario-pdf";
export type { ProductLookup };

export const StatusBadge = ({ status }: { status: ScenarioStatus }) => (
  <Badge
    variant="outline"
    className={status === "approved"
      ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
      : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"}
  >
    {STATUS_LABEL[status]}
  </Badge>
);

/** "Last updated 30 Nov 2026, 15:59 by Name". Scenarios nobody has edited yet came from the starter draft. */
export const updatedText = (s: Pick<Scenario, "updatedAt" | "updatedBy">) =>
  s.updatedAt
    ? `Last updated ${new Date(s.updatedAt).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} by ${s.updatedBy ?? "starter draft (not edited yet)"}`
    : "";
export const UpdatedLine = ({ s, className = "" }: { s: Pick<Scenario, "updatedAt" | "updatedBy">; className?: string }) =>
  s.updatedAt ? <p className={`text-xs text-muted-foreground ${className}`}>{updatedText(s)}</p> : null;

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2 rounded-xl border bg-card p-5">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
);

const Bullets = ({ items, ordered }: { items: string[]; ordered?: boolean }) => {
  const L = ordered ? "ol" : "ul";
  return (
    <L className={`space-y-1.5 pl-5 text-sm ${ordered ? "list-decimal" : "list-disc"}`}>
      {items.map((t, i) => <li key={i}>{t}</li>)}
    </L>
  );
};

function Products({ refs, products, muted }: { refs: ProductRef[]; products: ProductLookup; muted?: boolean }) {
  return (
    <ul className="space-y-2">
      {refs.map((r) => {
        const p = products[r.productId];
        return (
          <li key={r.productId} className={`rounded-lg border p-3 ${muted ? "bg-muted/40" : "bg-background"}`}>
            <p className="text-sm font-medium">
              {p?.name ?? r.productId}
              {p && <span className="ml-2 text-xs font-normal text-muted-foreground">{p.category}</span>}
            </p>
            {r.why && <p className="mt-1 text-sm text-muted-foreground">{r.why}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function ScenarioDetail({ s, products, contact, onBack }: { s: Scenario; products: ProductLookup; contact: WheelContact | null; onBack: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" className="-ml-2 gap-1.5" onClick={onBack}><ArrowLeft className="size-4" />All scenarios</Button>
        <Button className="gap-1.5" onClick={() => setAsking(true)}><MessageSquare className="size-4" />Ask a Solutions Architect</Button>
      </div>
      <AskDialog scenario={s} products={products} contact={contact} open={asking} onOpenChange={setAsking} />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">{s.title}</h2>
          <StatusBadge status={s.status} />
        </div>
        {s.customerType && <p className="text-sm text-muted-foreground">{s.customerType}</p>}
        {s.situation && <p className="text-sm">“{s.situation}”</p>}
        {s.profile && <p className="text-sm text-muted-foreground">{s.profile}</p>}
      </div>

      {s.questionsToAsk.length > 0 && <Section title="Questions to ask"><Bullets ordered items={s.questionsToAsk} /></Section>}

      {(s.core.length > 0 || s.optional.length > 0) && (
        <Section title="Suggested solution">
          {s.core.length > 0 && <div className="space-y-2"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Core</p><Products refs={s.core} products={products} /></div>}
          {s.optional.length > 0 && <div className="space-y-2 pt-2"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Optional add-ons</p><Products muted refs={s.optional} products={products} /></div>}
        </Section>
      )}

      {s.checkBeforeQuoting.length > 0 && <Section title="Check before quoting"><Bullets items={s.checkBeforeQuoting} /></Section>}
      {s.talkingPoints.length > 0 && <Section title="Talking points"><Bullets items={s.talkingPoints} /></Section>}
      {s.watchOuts.length > 0 && <Section title="Watch-outs"><Bullets items={s.watchOuts} /></Section>}
      {s.confirmWithProfessionalServices.length > 0 && <Section title="Confirm with a solutions architect or product specialist"><Bullets items={s.confirmWithProfessionalServices} /></Section>}

      <Section title="Expert advice">
        {s.status === "under_review" ? (
          <p className="text-sm text-muted-foreground">Under review. An ICTGlobe Solutions Architect is still checking this scenario, so treat it as a guide and confirm before quoting.</p>
        ) : (
          <p className="whitespace-pre-line text-sm">{s.expertAdvice || "Approved by an ICTGlobe Solutions Architect."}</p>
        )}
      </Section>

      <UpdatedLine s={s} />
    </div>
  );
}

export function SolutionsArchitect({
  data, products, contact, selectedId, onSelect,
}: {
  data: ScenarioData; products: ProductLookup; contact: WheelContact | null; selectedId: string | null; onSelect: (id: string | null) => void;
}) {
  const [q, setQ] = useState("");
  const selected = data.scenarios.find((s) => s.id === selectedId) ?? null;

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return data.scenarios;
    return data.scenarios.filter((s) =>
      [s.title, s.customerType, s.situation, s.profile, ...s.needChips, ...s.core.map((r) => products[r.productId]?.name ?? "")]
        .join(" ").toLowerCase().includes(term));
  }, [data.scenarios, q, products]);

  if (selected) return <ScenarioDetail s={selected} products={products} contact={contact} onBack={() => onSelect(null)} />;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        These scenarios are being reviewed by an ICTGlobe Solutions Architect. Use them only as a guide and confirm with a solutions architect or product specialist before quoting.
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search scenarios, e.g. fibre or Teams" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search scenarios" />
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {data.scenarios.length === 0 ? "No scenarios yet." : "No scenarios match that search."}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((s) => (
            <button key={s.id} type="button" onClick={() => onSelect(s.id)}
              className="flex flex-col gap-2 rounded-xl border bg-card p-5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">{s.title}</h2>
                <StatusBadge status={s.status} />
              </div>
              {s.customerType && <p className="text-xs text-muted-foreground">{s.customerType}</p>}
              {s.situation && <p className="text-sm text-muted-foreground">“{s.situation}”</p>}
              {s.core.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {s.core.map((r) => <span key={r.productId} className="rounded-full border bg-muted px-2.5 py-0.5 text-xs">{products[r.productId]?.name ?? r.productId}</span>)}
                </div>
              )}
              <UpdatedLine s={s} className="mt-auto pt-2" />
            </button>
          ))}
        </div>
      )}
      {data.lastUpdated && (
        <p className="text-xs text-muted-foreground">
          Last updated {new Date(data.lastUpdated.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}{data.lastUpdated.by ? ` by ${data.lastUpdated.by}` : ""}.
        </p>
      )}
    </div>
  );
}
