import { X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/* Chips for a list of picked values, plus a dropdown to add another. */
export function ChipPicker({
  value, onChange, options, placeholder = "Add…", max,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  max?: number;
}) {
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  const available = options.filter((o) => !value.includes(o.value));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {value.length === 0 && <span className="text-xs text-muted-foreground">None</span>}
        {value.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full border bg-muted px-2.5 py-0.5 text-xs">
            {labelOf(v)}
            <button type="button" aria-label={`Remove ${labelOf(v)}`} onClick={() => onChange(value.filter((x) => x !== v))}>
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      {available.length > 0 && (max === undefined || value.length < max) && (
        <Select value="" onValueChange={(v) => onChange([...value, v])}>
          <SelectTrigger className="h-8 w-full max-w-xs text-xs"><SelectValue placeholder={placeholder} /></SelectTrigger>
          <SelectContent>
            {available.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
