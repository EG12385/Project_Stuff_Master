import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { Grid2x2, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useSwotQuery, useUpdateSwot, type Swot } from "@/hooks/use-swot";

type Key = keyof Swot;

const QUADRANTS: {
  key: Key;
  label: string;
  singular: string;
  head: string;
  box: string;
}[] = [
  {
    key: "strengths",
    label: "Strengths",
    singular: "strength",
    head: "text-emerald-600 dark:text-emerald-400",
    box: "border-emerald-200 dark:border-emerald-900/60",
  },
  {
    key: "weaknesses",
    label: "Weaknesses",
    singular: "weakness",
    head: "text-red-600 dark:text-red-400",
    box: "border-red-200 dark:border-red-900/60",
  },
  {
    key: "opportunities",
    label: "Opportunities",
    singular: "opportunity",
    head: "text-blue-600 dark:text-blue-400",
    box: "border-blue-200 dark:border-blue-900/60",
  },
  {
    key: "threats",
    label: "Threats",
    singular: "threat",
    head: "text-amber-600 dark:text-amber-400",
    box: "border-amber-200 dark:border-amber-900/60",
  },
];

const EMPTY: Swot = {
  strengths: [],
  weaknesses: [],
  opportunities: [],
  threats: [],
};

const SwotPage = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { data, isLoading, isError } = useSwotQuery(projectId!);
  const update = useUpdateSwot(projectId!);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Swot>(EMPTY);
  const [inputs, setInputs] = useState<Record<Key, string>>({
    strengths: "",
    weaknesses: "",
    opportunities: "",
    threats: "",
  });

  const swot = data?.swot ?? EMPTY;
  const canManage = data?.permissions?.canManage ?? false;

  // Seed the draft from server data whenever it changes.
  useEffect(() => {
    if (data?.swot) {
      setDraft({
        strengths: data.swot.strengths ?? [],
        weaknesses: data.swot.weaknesses ?? [],
        opportunities: data.swot.opportunities ?? [],
        threats: data.swot.threats ?? [],
      });
    }
  }, [data]);

  if (isLoading) return <Loader />;
  if (isError) return <div className="text-muted-foreground">Unable to load SWOT</div>;

  const addItem = (k: Key) => {
    const v = inputs[k].trim();
    if (!v) return;
    setDraft((d) => ({ ...d, [k]: [...d[k], v] }));
    setInputs((i) => ({ ...i, [k]: "" }));
  };
  const removeItem = (k: Key, idx: number) =>
    setDraft((d) => ({ ...d, [k]: d[k].filter((_, i) => i !== idx) }));

  const save = () => {
    update.mutate(draft, {
      onSuccess: () => {
        toast.success("SWOT updated");
        setEditing(false);
      },
      onError: (e: any) =>
        toast.error(e?.response?.data?.message || "Failed to save SWOT"),
    });
  };

  const source = editing ? draft : swot;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Grid2x2 className="size-6 text-primary" /> SWOT Analysis
        </h1>
        {canManage &&
          (editing ? (
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setEditing(false);
                  setDraft(swot);
                }}
              >
                Cancel
              </Button>
              <Button onClick={save} disabled={update.isPending}>
                {update.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          ) : (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="size-4 mr-2" /> Edit
            </Button>
          ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {QUADRANTS.map((q) => (
          <Card key={q.key} className={`shadow-md border ${q.box}`}>
            <CardHeader>
              <CardTitle
                className={`text-base font-bold uppercase tracking-wide ${q.head}`}
              >
                {q.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {source[q.key].length === 0 && !editing && (
                <p className="text-sm text-muted-foreground italic">None listed.</p>
              )}
              <ul className="space-y-1.5">
                {source[q.key].map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-[15px] text-foreground"
                  >
                    <span
                      className={`mt-2 size-1.5 rounded-full shrink-0 ${q.head
                        .replace("text-", "bg-")
                        .replace(/dark:text-\S+/, "")}`}
                    />
                    <span className="flex-1">{item}</span>
                    {editing && (
                      <button
                        onClick={() => removeItem(q.key, idx)}
                        className="text-muted-foreground hover:text-destructive shrink-0"
                        title="Remove"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {editing && (
                <div className="flex gap-2 pt-1">
                  <Input
                    value={inputs[q.key]}
                    onChange={(e) =>
                      setInputs((i) => ({ ...i, [q.key]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addItem(q.key);
                      }
                    }}
                    placeholder={`Add ${q.singular}…`}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => addItem(q.key)}
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default SwotPage;
