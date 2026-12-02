import { useState } from "react";
import { toast } from "sonner";
import { errorMessage, useCancelCase, useTransferCase } from "@/hooks/use-vetting";
import { useDivisions } from "@/hooks/use-performance";

// Cancel or transfer a client that is still in vetting, from the sales rep's customer list. This is for the vetting
// request only: everything else about a client comes from the company's systems, not from SLiM. The panel opens under the
// row (inside the slide-out) rather than as a pop-up, so it stays on top of the list.
export type RowMode = "cancel" | "transfer";

export function RowPanel({ id, name, mode, divisionKey, repName, onClose }: { id: string; name: string; mode: RowMode; divisionKey: string; repName: string; onClose: () => void }) {
  const cancel = useCancelCase();
  const transfer = useTransferCase();
  const { data } = useDivisions();
  const divisions = (data?.divisions ?? []).filter((d) => d.kind === "sales");
  const [target, setTarget] = useState(divisionKey);
  const reps = (divisions.find((d) => d.key === target)?.repNames ?? []).filter((n) => !(target === divisionKey && n.toLowerCase() === repName.toLowerCase()));
  const [rep, setRep] = useState("");
  const [text, setText] = useState("");
  const busy = cancel.isPending || transfer.isPending;
  const chosenRep = reps.includes(rep) ? rep : reps[0] ?? "";

  const doCancel = () => cancel.mutate({ id, reason: text.trim() || undefined }, { onSuccess: () => { toast.success(`${name} cancelled`); onClose(); }, onError: (e) => toast.error(errorMessage(e)) });
  const doTransfer = () => {
    const branch = divisions.find((d) => d.key === target)?.branch;
    if (!branch || !chosenRep) return;
    transfer.mutate({ id, salesRepName: chosenRep, branch, note: text.trim() || undefined }, { onSuccess: () => { toast.success(`${name} transferred to ${chosenRep}`); onClose(); }, onError: (e) => toast.error(errorMessage(e)) });
  };

  return (
    <div className="pk-act-panel" role="group" aria-label={mode === "cancel" ? `Cancel ${name}` : `Transfer ${name}`}>
      {mode === "cancel" ? (
        <>
          <p><b>Cancel the request for {name}?</b> It leaves vetting and the division's onboarding list. The history keeps a record. Nothing else in SLiM changes.</p>
          <input className="pk-search" placeholder="Reason (optional)" aria-label="Reason for cancelling" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
          <div className="pk-act-btns">
            <button type="button" className="pk-btn danger" disabled={busy} onClick={doCancel}>{cancel.isPending ? "Cancelling..." : "Cancel request"}</button>
            <button type="button" className="pk-btn ghost" disabled={busy} onClick={onClose}>Keep it</button>
          </div>
        </>
      ) : (
        <>
          <p><b>Transfer {name}</b> to another sales rep or division. The new rep gets the request on their page and is told. Only the vetting request moves.</p>
          <div className="pk-act-row">
            <label>Division
              <select className="pk-search" value={target} onChange={(e) => { setTarget(e.target.value); setRep(""); }}>
                {divisions.map((d) => <option key={d.key} value={d.key}>{d.name}</option>)}
              </select>
            </label>
            <label>Sales rep
              <select className="pk-search" value={chosenRep} onChange={(e) => setRep(e.target.value)} disabled={reps.length === 0}>
                {reps.length === 0 ? <option value="">No other reps listed</option> : reps.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <input className="pk-search" placeholder="Note (optional)" aria-label="Note for the transfer" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} />
          <div className="pk-act-btns">
            <button type="button" className="pk-btn grn" disabled={busy || !chosenRep} onClick={doTransfer}>{transfer.isPending ? "Transferring..." : "Transfer"}</button>
            <button type="button" className="pk-btn ghost" disabled={busy} onClick={onClose}>Close</button>
          </div>
        </>
      )}
    </div>
  );
}
