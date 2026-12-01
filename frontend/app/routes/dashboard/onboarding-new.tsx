import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ArrowLeft, Building2, FileCheck2, Handshake, Store, User } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { IndividualForm } from "@/components/vetting/individual-form";
import { errorMessage, fieldErrors, useCreateCase, type VettingSubjectInput } from "@/hooks/use-vetting";
import { cn } from "@/lib/utils";

// Onboard a customer: the sales rep captures who the customer is, then uploads their documents on the next screen
// and submits for vetting. Individuals only for now; the other customer types follow.
const TYPES = [
  { id: "individual", label: "Individual", hint: "A person or sole proprietor", icon: User, ready: true },
  { id: "business", label: "Business or enterprise", hint: "Coming soon", icon: Building2, ready: false },
  { id: "reseller", label: "Reseller", hint: "Coming soon", icon: Store, ready: false },
  { id: "partner", label: "Business partner", hint: "Coming soon", icon: Handshake, ready: false },
];

export function meta() {
  return [{ title: "Onboard a customer" }];
}

export default function OnboardingNew() {
  const create = useCreateCase();
  const navigate = useNavigate();
  // Arriving from a sales rep's client list in Performance pre-fills the rep and the division.
  const [params] = useSearchParams();
  const rep = params.get("rep") ?? "";
  const branch = ["ICT North", "ICT South", "Enterprise"].includes(params.get("branch") ?? "") ? params.get("branch")! : undefined;
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (body: VettingSubjectInput) => {
    setErrors({});
    create.mutate(rep ? { ...body, salesRepName: rep } : body, {
      onSuccess: (c) => { toast.success("Details saved. Now add the documents."); navigate(`/vetting/${c.id}`); },
      onError: (e) => {
        const f = fieldErrors(e);
        setErrors(f);
        toast.error(Object.keys(f).length ? "Please correct the highlighted fields." : errorMessage(e));
      },
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <button type="button" onClick={() => navigate(-1)} className="mb-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Back</button>
        <h1 className="text-2xl font-bold">Onboard a customer</h1>
        {rep && <p className="text-sm font-medium">For sales rep {rep}</p>}
        <p className="text-sm text-muted-foreground">Step 1 of 2: who the customer is. Next you add their signed forms and documents, then submit for vetting.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4" role="radiogroup" aria-label="Customer type">
        {TYPES.map((t) => (
          <button
            key={t.id} type="button" role="radio" aria-checked={t.id === "individual"} disabled={!t.ready}
            className={cn("rounded-lg border p-3 text-left transition-colors", t.ready ? "border-primary bg-primary/5" : "cursor-not-allowed opacity-50")}
          >
            <t.icon className="mb-1.5 size-5 text-primary" aria-hidden="true" />
            <span className="block text-sm font-medium">{t.label}</span>
            <span className="block text-xs text-muted-foreground">{t.hint}</span>
          </button>
        ))}
      </div>

      <Card className="shadow-sm">
        <CardContent className="pt-6">
          <IndividualForm initial={branch ? { branch } : undefined} submitLabel="Save and add documents" busy={create.isPending} errors={errors} onSubmit={submit} />
        </CardContent>
      </Card>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <FileCheck2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        These details are used for the credit check and are only visible to you and the vetting team. The customer must sign the credit check consent before any search is run.
      </p>
    </div>
  );
}
