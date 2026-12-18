// The support tickets of one client account (the "Support" section of the client page), from the Aluxium question "Client - Support tickets"
// (data/metabase/Client - Support tickets.sql, id CLIENT_SUPPORT_ID in libs/metabase.js). Like libs/client.js this only reshapes what Metabase answered;
// the period choice and the "what do they struggle with" figures are worked out on the page, from these rows, so changing the period is instant.

const text = (v) => (v == null ? "" : String(v).trim());
const yes = (v) => v === true || v === 1 || String(v).toLowerCase() === "true";

// The one text value the question takes: ACCOUNT|Client name|Customer|Customer ... (separators and quote marks cannot be sent, so they are removed;
// at most 150 customers, the longest names first dropped last so a big reseller still fits).
const clean = (s) => text(s).replace(/[|"`\\<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
export const supportKey = (account, company, customers = []) => {
  const names = [...new Set(customers.map(clean).filter((n) => n.length >= 4))].slice(0, 150);
  return [text(account), clean(company) || text(account), ...names].join("|");
};

export const shapeTickets = (rows) =>
  (Array.isArray(rows) ? rows : []).map((r) => ({
    ticket: Number(r.ticket) || 0,
    url: text(r.url),
    subject: text(r.subject),
    desk: text(r.desk),
    status: text(r.status),
    open: yes(r.is_open),
    priority: text(r.priority) || "No priority",
    agent: text(r.agent),
    client: text(r.client),
    loggedBy: text(r.logged_by) === "Reseller" ? "Reseller" : "Customer",
    created: text(r.created).slice(0, 10),
    closed: text(r.closed).slice(0, 10),
    daysToResolve: r.days_to_resolve == null || r.days_to_resolve === "" ? null : Number(r.days_to_resolve),
    slaResponse: text(r.sla_response_state),
    slaResolve: text(r.sla_resolve_state),
    tags: text(r.tags).split(",").map((t) => t.trim()).filter(Boolean),
  })).filter((t) => t.ticket && t.created);
