import { useEffect, useMemo, type ComponentType } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ClipboardList, Eye, Pencil, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProductWheelQuery } from "@/hooks/use-product-wheel";
import { ProductWheel } from "@/components/tools/product-wheel/product-wheel";
import { ProductWheelEditor } from "@/components/tools/product-wheel/product-wheel-editor";
import { useRequestsQuery, useScenariosQuery } from "@/hooks/use-solutions-architect";
import { AgentsPage } from "@/components/tools/intelligent-agents/agents-page";
import { FeedbackPage } from "@/components/tools/intelligent-agents/feedback-page";
import { AgentsAcademyPage } from "@/components/tools/intelligent-agents/agents-academy-page";
import { KnowledgePage } from "@/components/tools/intelligent-agents/knowledge-page";
import { useAgentCatalog } from "@/hooks/use-agents";
import { Badge } from "@/components/ui/badge";
import { RequestsLog } from "@/components/tools/solutions-architect/requests-log";
import { SolutionsArchitect, type ProductLookup } from "@/components/tools/solutions-architect/solutions-architect";
import { SolutionsEditor } from "@/components/tools/solutions-architect/solutions-editor";
import { AgentsArt, ArchitectArt, ART_BG, CalculatorArt, WheelPreview } from "@/components/tools/tool-art";

// Every tool the portal offers. Add a tool here as it is built: set `ready: true`
// and give it a page below. Tools that are not ready show "Soon..."; a tool with `planning: true` shows a blue "Planning in Progress!" that links to its sample page.
interface ToolInfo {
  id: string;
  name: string;
  blurb: string;
  ready: boolean;
  /** Not live yet, but has a sample page to look at. The card button stays blue and links to it. */
  planning?: boolean;
  Art: ComponentType;
}
const TOOLS: ToolInfo[] = [
  { id: "product-wheel", name: "Product Wheel", ready: true, Art: WheelPreview,
    blurb: "A reseller guide to what ICTGlobe offers: browse by category, search, or start from a customer need." },
  { id: "sales-calculator", name: "Sales Calculator", ready: false, Art: CalculatorArt,
    blurb: "Work out a customer quote quickly and consistently." },
  { id: "solutions-architect", name: "Solutions Architect", ready: true, Art: ArchitectArt,
    blurb: "Customer scenarios with suggested products, questions to ask and what to check before quoting." },
  { id: "intelligent-agents", name: "Globe Intelligent Agents", ready: false, planning: true, Art: AgentsArt,
    blurb: "Custom AI Agents, trained by the best, empowered to work with ICTGlobe's own products and data." },
];

// Dark grey dropdowns with white text so they stand out (works for light and dark views).
const DARK_TRIGGER = "w-64 border-neutral-700 bg-neutral-800 text-white hover:bg-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700 [&_svg:not([class*='text-'])]:text-white data-[placeholder]:text-white";
const DARK_CONTENT = "border-neutral-700 bg-neutral-800 text-white";
const DARK_ITEM = "focus:bg-neutral-700 focus:text-white data-[disabled]:text-neutral-400 [&_svg:not([class*='text-'])]:text-white";

/* ---------------- landing: four cards ---------------- */
function ToolCard({ tool }: { tool: ToolInfo }) {
  return (
    <Card className="flex flex-col gap-0 overflow-hidden p-0">
      <div className="flex h-52 items-center justify-center p-4 sm:h-64" style={{ background: ART_BG }} aria-hidden={!tool.ready && !tool.planning}>
        <div className="h-full w-full max-w-[320px] select-none pointer-events-none"><tool.Art /></div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h2 className="text-lg font-semibold">{tool.name}</h2>
        <p className="flex-1 text-sm text-muted-foreground">{tool.blurb}</p>
        {tool.ready || tool.planning ? (
          <Button asChild className={`mx-auto mt-3 w-full max-w-sm ${tool.ready ? "" : "bg-blue-500 hover:bg-blue-400"}`}>
            <Link to={`/tools?tool=${tool.id}`}>{tool.ready ? "Open" : "Planning in Progress!"}</Link>
          </Button>
        ) : (
          <Button variant="outline" disabled className="mx-auto mt-3 w-full max-w-sm">Soon...</Button>
        )}
      </div>
    </Card>
  );
}

/* ---------------- an open tool ---------------- */
function ProductWheelTool({ editing, onEdit, category, onCategory }: {
  editing: boolean; onEdit: (on: boolean) => void; category: string | null; onCategory: (id: string | null) => void;
}) {
  const { data, isLoading, isError } = useProductWheelQuery();
  const canEdit = !!data?.permissions.canEdit;

  // Someone without edit rights who opens an ?edit=1 link just sees the tool.
  useEffect(() => {
    if (data && !canEdit && editing) onEdit(false);
  }, [data, canEdit, editing, onEdit]);

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex justify-end">
          {editing
            ? <Button variant="outline" className="gap-1.5" onClick={() => onEdit(false)}><Eye className="size-4" />View products</Button>
            : <Button variant="outline" className="gap-1.5" onClick={() => onEdit(true)}><Pencil className="size-4" />Edit products</Button>}
        </div>
      )}
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {isError && <p className="text-sm text-red-600">The tool could not be loaded. Please refresh and try again.</p>}
      {data && (editing && canEdit
        ? <ProductWheelEditor key={category ?? "all"} data={data} initialCategoryId={category} />
        : <ProductWheel data={data} category={category} onCategoryChange={onCategory} />)}
    </div>
  );
}

type ArchitectMode = "view" | "log" | "edit";

function SolutionsArchitectTool({ mode, onMode, scenarioId, onSelect }: {
  mode: ArchitectMode; onMode: (m: ArchitectMode) => void; scenarioId: string | null; onSelect: (id: string | null) => void;
}) {
  const scenarios = useScenariosQuery();
  const wheel = useProductWheelQuery(); // product names + the need chips come from the Product Wheel
  const canEdit = !!scenarios.data?.permissions.canEdit;

  const products = useMemo<ProductLookup>(() => {
    const m: ProductLookup = {};
    wheel.data?.categories.forEach((c) => c.products.forEach((p) => { m[p.id] = { name: p.name, category: c.name }; }));
    return m;
  }, [wheel.data]);
  const productOptions = useMemo(() => Object.entries(products).map(([value, p]) => ({ value, label: p.name })), [products]);
  const needOptions = useMemo(() => (wheel.data?.needs ?? []).map((n) => ({ value: n.label, label: n.label })), [wheel.data]);

  // The questions log is for the people who look after the scenarios, admins and super admins only.
  const requests = useRequestsQuery(canEdit);
  const alerts = (requests.data?.summary.filter((s) => s.flagged).length ?? 0) + (requests.data?.similar?.length ?? 0);

  useEffect(() => {
    if (scenarios.data && !canEdit && mode !== "view") onMode("view");
  }, [scenarios.data, canEdit, mode, onMode]);

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant={mode === "view" ? "default" : "outline"} className="gap-1.5" onClick={() => onMode("view")}><Eye className="size-4" />View scenarios</Button>
          <Button variant={mode === "log" ? "default" : "outline"} className="gap-2" onClick={() => onMode("log")}>
            <ClipboardList className="size-4" />Questions log
            {alerts > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-[11px] font-medium text-white">{alerts}</span>}
          </Button>
          <Button variant={mode === "edit" ? "default" : "outline"} className="gap-1.5" onClick={() => onMode("edit")}><Pencil className="size-4" />Edit scenarios</Button>
        </div>
      )}
      {(scenarios.isLoading || wheel.isLoading) && <p className="text-sm text-muted-foreground">Loading…</p>}
      {(scenarios.isError || wheel.isError) && <p className="text-sm text-red-600">The tool could not be loaded. Please refresh and try again.</p>}
      {canEdit && mode === "log" && (
        <div className="rounded-xl border bg-background p-4 md:p-6">
          <RequestsLog data={requests.data} loading={requests.isLoading} failed={requests.isError} />
        </div>
      )}
      {scenarios.data && wheel.data && mode !== "log" && (mode === "edit" && canEdit
        ? <SolutionsEditor key={scenarioId ?? "all"} initialOpenId={scenarioId} data={scenarios.data} productOptions={productOptions} needOptions={needOptions} />
        : <SolutionsArchitect data={scenarios.data} products={products} contact={wheel.data.contact} selectedId={scenarioId} onSelect={onSelect} />)}
    </div>
  );
}

export default function Tools() {
  const [params, setParams] = useSearchParams();
  const open = TOOLS.find((t) => t.id === params.get("tool") && (t.ready || t.planning)) ?? null;
  const editing = params.get("edit") === "1";

  const go = (value: string) => setParams(value === "all" ? {} : { tool: value });
  const scenarioId = params.get("scenario");
  const keep = Object.fromEntries(["category", "scenario"].flatMap((k) => (params.get(k) ? [[k, params.get(k)!]] : [])));
  const setEditing = (on: boolean) => setParams(on && open ? { tool: open.id, ...keep, edit: "1" } : open ? { tool: open.id, ...keep } : {}, { replace: true });
  const selectScenario = (id: string | null) =>
    setParams({ tool: "solutions-architect", ...(id ? { scenario: id } : {}), ...(editing ? { edit: "1" } : {}) });
  // Solutions Architect has three screens: the scenarios, the questions log and the editor.
  const architectMode: ArchitectMode = editing ? "edit" : params.get("log") === "1" ? "log" : "view";
  const setArchitectMode = (m: ArchitectMode) =>
    setParams({ tool: "solutions-architect", ...(m === "edit" ? { edit: "1" } : m === "log" ? { log: "1" } : {}) }, { replace: true });

  // The dropdown depends on where you are: the landing page lists every tool ("All tools" lives
  // only there); inside a tool the page already has "All tools" at the top, so on the Solutions
  // Architect the dropdown lists its scenarios, and on the Product Wheel it lists the categories.
  const isArchitect = open?.id === "solutions-architect";
  const isWheel = open?.id === "product-wheel";
  const isAgents = open?.id === "intelligent-agents";
  const { agents: agentList, loaded: agentsLoaded } = useAgentCatalog();
  const agentId = params.get("agent") && (!agentsLoaded || agentList.some((a) => a.id === params.get("agent"))) ? params.get("agent") : null;
  const scenarioList = useScenariosQuery(isArchitect);
  const wheelList = useProductWheelQuery(isWheel);
  const categories = wheelList.data?.categories ?? [];
  const categoryParam = params.get("category");
  const category = categories.some((c) => c.id === categoryParam) ? categoryParam : null;
  const selectCategory = (id: string | null) =>
    setParams({ tool: "product-wheel", ...(id ? { category: id } : {}), ...(editing ? { edit: "1" } : {}) }, { replace: true });
  const toolItems = TOOLS.map((t) => ({ value: t.id, label: `${t.name}${t.ready ? "" : t.planning ? " (planning)" : " (soon)"}`, disabled: !t.ready && !t.planning }));
  const dropdown = !open
    ? { label: "Choose a tool", value: "all", onChange: go, items: [{ value: "all", label: "All tools", disabled: false }, ...toolItems] }
    : isAgents
      ? { label: "Choose an agent", value: agentId ?? "all", onChange: (v: string) => setParams({ tool: "intelligent-agents", ...(v === "all" ? {} : { agent: v }), ...(["feedback", "knowledge"].includes(params.get("view") ?? "") ? { view: params.get("view")! } : {}) }),
          items: [{ value: "all", label: params.get("view") === "feedback" ? "All agents (SWOT)" : params.get("view") === "knowledge" ? "Choose an agent" : "All agents", disabled: false }, ...agentList.map((a) => ({ value: a.id, label: `${a.name}, ${a.role}`, disabled: false }))] }
    : isArchitect
      ? { label: "Choose a scenario", value: scenarioId ?? "all", onChange: (v: string) => selectScenario(v === "all" ? null : v),
          items: [{ value: "all", label: "All scenarios", disabled: false }, ...(scenarioList.data?.scenarios ?? []).map((s) => ({ value: s.id, label: s.title, disabled: false }))] }
      : { label: "Choose a category", value: category ?? "all", onChange: (v: string) => selectCategory(v === "all" ? null : v),
          items: [{ value: "all", label: "All categories", disabled: false }, ...categories.map((c) => ({ value: c.id, label: c.name, disabled: false }))] };

  return (
    <div className="space-y-6">
      {/* Pinned to the top so the tool dropdown stays reachable while the page scrolls. */}
      <div className="sticky top-0 z-20 -mx-2 flex flex-col gap-3 border-b bg-background px-2 py-3 sm:-mx-6 sm:px-6 md:flex-row md:items-start md:justify-between lg:-mx-8 lg:px-8">
        <div>
          {open && (
            <Link to="/tools" className="mb-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" /> All tools
            </Link>
          )}
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wrench className="size-6 text-primary" /> {open ? open.name : "Tools"}
            {isAgents && <Badge variant="outline" className="border-amber-400 bg-amber-100 font-semibold tracking-wide text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">TEST PAGE</Badge>}
          </h1>
          <p className="text-sm text-muted-foreground">
            {open ? open.blurb : "Choose a tool to open. More tools are on the way."}
          </p>
        </div>
        <Select value={dropdown.value} onValueChange={dropdown.onChange}>
          <SelectTrigger className={DARK_TRIGGER} aria-label={dropdown.label}><SelectValue /></SelectTrigger>
          <SelectContent className={DARK_CONTENT}>
            {dropdown.items.map((i) => <SelectItem key={i.value} value={i.value} disabled={i.disabled} className={DARK_ITEM}>{i.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {open?.id === "product-wheel" ? (
        <ProductWheelTool editing={editing} onEdit={setEditing} category={category} onCategory={selectCategory} />
      ) : isAgents ? (
        params.get("view") === "feedback" ? <FeedbackPage agentId={agentId} /> : params.get("view") === "academy" ? <AgentsAcademyPage /> : params.get("view") === "knowledge" ? <KnowledgePage agentId={agentId} /> : <AgentsPage agentId={agentId} />
      ) : open?.id === "solutions-architect" ? (
        <SolutionsArchitectTool mode={architectMode} onMode={setArchitectMode} scenarioId={scenarioId} onSelect={selectScenario} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {TOOLS.map((t) => <ToolCard key={t.id} tool={t} />)}
        </div>
      )}
    </div>
  );
}
