import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { VettingSubjectInput } from "@/hooks/use-vetting";

// The details Experian's Normal Search V2 needs for a person (see backend/libs/experian.js), plus the branch.
// Field sizes follow the Experian guide: names 35 characters, address lines 40.
export const BRANCHES = [
  { value: "ICT North", label: "ICTGlobe Northern" },
  { value: "ICT South", label: "ICTGlobe Southern" },
  { value: "Enterprise", label: "ICTGlobe Enterprise" },
];

export const EMPTY_SUBJECT: VettingSubjectInput = {
  forename: "", forename2: "", surname: "", idType: "id", idNumber: "", gender: "M", dateOfBirth: "",
  address1: "", address2: "", address3: "", postalCode: "", cell: "", homeTel: "", email: "", branch: "ICT North",
};

// A South African ID number carries the date of birth and gender: fill them in for the rep.
const fromSaId = (id: string): { dateOfBirth: string; gender: "M" | "F" } | null => {
  if (!/^\d{13}$/.test(id)) return null;
  const yy = +id.slice(0, 2), mm = id.slice(2, 4), dd = id.slice(4, 6);
  let year = 2000 + yy;
  if (year > new Date().getFullYear() - 18) year = 1900 + yy; // customers are adults
  const d = new Date(Date.UTC(year, +mm - 1, +dd));
  if (isNaN(d.getTime()) || d.getUTCMonth() !== +mm - 1) return null;
  return { dateOfBirth: `${year}-${mm}-${dd}`, gender: +id.slice(6, 10) < 5000 ? "F" : "M" };
};

const Field = ({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) => (
  <div className={`space-y-1.5 ${className ?? ""}`}>
    <Label className="t-small font-medium">{label}</Label>
    {children}
    {error ? <p role="alert" className="t-small text-red-600">{error}</p> : hint ? <p className="t-small text-muted-foreground">{hint}</p> : null}
  </div>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-3">
    <h3 className="border-b pb-1.5 t-small font-semibold">{title}</h3>
    <div className="grid gap-4 sm:grid-cols-2">{children}</div>
  </section>
);

export function IndividualForm({ initial, submitLabel, busy, errors = {}, onSubmit, onCancel, branchLocked }: {
  /** the branch is fixed (it comes from the sales rep's division); only a manager or admin can transfer a client */
  branchLocked?: boolean;
  initial?: Partial<VettingSubjectInput>; submitLabel: string; busy?: boolean; errors?: Record<string, string>;
  onSubmit: (v: VettingSubjectInput) => void; onCancel?: () => void;
}) {
  const [v, setV] = useState<VettingSubjectInput>({ ...EMPTY_SUBJECT, ...initial });
  const set = <K extends keyof VettingSubjectInput>(k: K, val: VettingSubjectInput[K]) => setV((s) => ({ ...s, [k]: val }));
  const input = (k: keyof VettingSubjectInput, props: React.ComponentProps<typeof Input> = {}) => (
    <Input value={v[k] as string} onChange={(e) => set(k, e.target.value as never)} aria-invalid={!!errors[k]} className={errors[k] ? "border-red-500" : ""} {...props} />
  );

  const changeId = (val: string) => {
    const id = val.replace(/\s/g, "");
    const auto = v.idType === "id" ? fromSaId(id) : null;
    setV((s) => ({ ...s, idNumber: id, ...(auto ?? {}) }));
  };

  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); onSubmit(v); }} noValidate>
      <Section title="Who is the customer?">
        <Field label="First name" error={errors.forename}>{input("forename", { maxLength: 35, autoComplete: "off" })}</Field>
        <Field label="Second name (optional)" error={errors.forename2}>{input("forename2", { maxLength: 35 })}</Field>
        <Field label="Surname" error={errors.surname}>{input("surname", { maxLength: 35 })}</Field>
        <Field label="Identity document">
          <Select value={v.idType} onValueChange={(x) => set("idType", x as "id" | "passport")}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="id">South African ID number</SelectItem>
              <SelectItem value="passport">Passport</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label={v.idType === "id" ? "ID number" : "Passport number"} error={errors.idNumber} hint={v.idType === "id" ? "13 digits. The date of birth and gender fill in from it." : undefined}>
          <Input value={v.idNumber} onChange={(e) => changeId(e.target.value)} inputMode={v.idType === "id" ? "numeric" : "text"} maxLength={v.idType === "id" ? 13 : 13} aria-invalid={!!errors.idNumber} className={errors.idNumber ? "border-red-500" : ""} />
        </Field>
        <Field label="Date of birth" error={errors.dateOfBirth}>{input("dateOfBirth", { type: "date" })}</Field>
        <Field label="Gender" error={errors.gender}>
          <Select value={v.gender} onValueChange={(x) => set("gender", x as "M" | "F")}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="M">Male</SelectItem>
              <SelectItem value="F">Female</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </Section>

      <Section title="How do we reach them?">
        <Field label="Email" error={errors.email}>{input("email", { type: "email", maxLength: 120 })}</Field>
        <Field label="Cell number" error={errors.cell}>{input("cell", { inputMode: "tel", maxLength: 13 })}</Field>
      </Section>

      <Section title="Home address">
        <Field label="Address line 1" error={errors.address1} className="sm:col-span-2">{input("address1", { maxLength: 40 })}</Field>
        <Field label="Suburb or town" error={errors.address2}>{input("address2", { maxLength: 40 })}</Field>
        <Field label="Address line 3 (optional)" error={errors.address3}>{input("address3", { maxLength: 40 })}</Field>
        <Field label="Postal code" error={errors.postalCode}>{input("postalCode", { inputMode: "numeric", maxLength: 5 })}</Field>
      </Section>

      <Section title="ICTGlobe">
        <Field label="Branch">
          {branchLocked ? (
            <>
              <p className="flex h-9 items-center rounded-md border bg-muted/40 px-3 t-small">{BRANCHES.find((b) => b.value === v.branch)?.label ?? v.branch}</p>
              <p className="mt-1 t-small text-muted-foreground">Set by the sales rep's division. A manager or admin can transfer the client to another division.</p>
            </>
          ) : <Select value={v.branch} onValueChange={(x) => set("branch", x)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{BRANCHES.map((b) => <SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>)}</SelectContent>
          </Select>}
        </Field>
      </Section>

      <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={busy}>{busy ? "Saving..." : submitLabel}</Button>
      </div>
    </form>
  );
}
