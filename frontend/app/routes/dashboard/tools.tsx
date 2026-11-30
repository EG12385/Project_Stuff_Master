import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { Pencil, Eye, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProductWheelQuery } from "@/hooks/use-product-wheel";
import { ProductWheel } from "@/components/tools/product-wheel/product-wheel";
import { ProductWheelEditor } from "@/components/tools/product-wheel/product-wheel-editor";

// Every tool the portal offers. Add new tools here as they are built.
const TOOLS = [
  { id: "product-wheel", name: "Product Wheel", blurb: "A reseller guide to what ICTGlobe offers." },
];

export default function Tools() {
  const [params, setParams] = useSearchParams();
  const toolId = TOOLS.some((t) => t.id === params.get("tool")) ? params.get("tool")! : TOOLS[0].id;
  const editing = params.get("edit") === "1";
  const tool = TOOLS.find((t) => t.id === toolId)!;

  const { data, isLoading, isError } = useProductWheelQuery();
  const canEdit = !!data?.permissions.canEdit;

  // Someone without edit rights who opens an ?edit=1 link just sees the tool.
  useEffect(() => {
    if (data && !canEdit && editing) setParams({ tool: toolId }, { replace: true });
  }, [data, canEdit, editing, toolId, setParams]);

  const set = (next: Record<string, string>) => setParams(next);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-blue-700 dark:text-blue-400">
            <Wrench className="size-6" />Tools
          </h1>
          <p className="text-sm text-muted-foreground">{tool.blurb}</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={toolId} onValueChange={(v) => set({ tool: v })}>
            <SelectTrigger className="w-52" aria-label="Choose a tool"><SelectValue /></SelectTrigger>
            <SelectContent>{TOOLS.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
          </Select>
          {canEdit && (
            editing
              ? <Button variant="outline" className="gap-1.5" onClick={() => set({ tool: toolId })}><Eye className="size-4" />View tool</Button>
              : <Button variant="outline" className="gap-1.5" onClick={() => set({ tool: toolId, edit: "1" })}><Pencil className="size-4" />Edit tool</Button>
          )}
        </div>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {isError && <p className="text-sm text-red-600">The tool could not be loaded. Please refresh and try again.</p>}
      {data && (editing && canEdit ? <ProductWheelEditor data={data} /> : <ProductWheel data={data} />)}
    </div>
  );
}
