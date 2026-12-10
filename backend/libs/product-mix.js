// Product mix of a client against the ICTGlobe Product Wheel (the categories and products of the Tools section). Rule based: the product text of what the
// client has on its active SOFs and in billing is matched to wheel products by keywords, so the CRM sees which products the client uses and which it does not.
// Rules are keyed by the wheel product slug. A product with no rule (added later in the editor) just shows as not in use.

// Connectivity products are exclusive: the first match wins, so "Home Fibre" does not also count as Business Fibre.
const EXCLUSIVE = [
  ["vsat", /satellite|vsat|starlink/],
  ["multilink", /multi-?link|\biml\b/],
  ["microwave", /microwave|point to point|\bp2p\b|\bptp\b|fixed wireless|tarana|link only|radio link|kliq|wireless link|herotel/],
  ["lte", /\blte\b|\b5g\b|\bsim only\b|data sim|sim card|vodacom sim|\bsim\b|uncapped wireless|vodacom business|\d+ ?gb (lte|data)|\bapn\b/],
  ["ftth", /home fibre|mfn home|\bftth\b|home fiber/],
  ["fttb", /fibre|fiber|\bdfa\b|openserve|frogfoot|vumatel|octotel|neometro|metrofibre|metro fibre|layer [23]|\bdia\b|broadband|connectivity|comsol|\bmpls\b|internet access|\bfib\b|\bi\d+fib|\d+ ?mb(ps|\/s)?\b|\d+\/\d+ ?mbps|office park|\bos lite|bursting|port access/],
];
// Hosting bandwidth and traffic lines are part of a hosting package, not a connectivity product.
const NOT_CONNECTIVITY = /hosting bandwidth|outbound traffic|traffic prioriti|\bvcpu\b|\bram\b/;
const RULES = {
  "3cx": /3cx|\b\d+ ?sc\b (professional|enterprise)|\bmmc\b/,
  vpbx: /vpbx|virtual pbx|cloud pbx(?!.*snaptel)/,
  vodia: /vodia/,
  snaptel: /snaptel/,
  sip: /\bsip\b|\bdids?\b|geo ?number|voice (rates?|calls|usage|package|channel)|\btrunks?\b|\bchannels?\b|inbound voice|porting|voice pack|\bminutes\b|voice dsl|number routing/,
  teams: /teams (calling|phone)|direct routing/,
  callvault: /callvault/,
  callai: /call ?ai\b/,
  calltms: /call ?tms|\btms\b/,
  aluxium: /aluxium|contact cent(re|er)|\bcrm\b/,
  vms: /\bvps\b|virtual server|cloud hosting|\bssd\b|cloud storage|file system storage|storage per (gb|tb)|cloud server|hosting server|windows (file )?server|ms serv|additional (memory|cpu|hard drive)|\bvcpu\b|virtual machine|cloudserver|win(dows)? server|remote desktop|sql server|\bspla\b|additional (hdd|ssd)|\bhdd\b|basic hosting|basic package includes|\bhosting\b(?!.*(co ?location|rack))/,
  colo: /colocation|co[ -]?location|\bcolo\b|rack space|rack unit|rack hosting|\bu space\b|rckhst|\b\d+u\b|power per/,
  storvault: /storvault|backup/,
  icewarp: /icewarp|mail ?box|email address/,
  bcdr: /disaster|\bbcdr\b|business continuity|replication/,
  m365: /exchange|office 365|microsoft 365|\bm365\b|\b365-|\b365 (business|e\d|f\d)|business (basic|standard|premium)/,
  faas: /firewall|fortigate|fortinet|sophos|pfsense|\bfaas\b/,
  managed: /managed|management bundle|\bnoc\b|monitoring|helpdesk|remote support|node access|\brmm\b|\brms\b/,
  integration: /integration|\bapi\b/,
  sla: /\bsla\b|service level/,
  ninja: /ninja|white label(l)?ed portal|client zone|billing platform/,
  ictdigital: /digital marketing|\bseo\b|website/,
  ictforum: /ictforum|\bforum\b/,
  academy: /academy|training/,
};

const matches = (text) => {
  const t = String(text ?? "").replace(/&#0?39;|&amp;|&nbsp;/g, " ").toLowerCase();
  const out = new Set();
  const first = NOT_CONNECTIVITY.test(t) ? null : EXCLUSIVE.find(([, re]) => re.test(t)); if (first) out.add(first[0]);
  for (const [slug, re] of Object.entries(RULES)) if (re.test(t)) out.add(slug);
  if (out.has("m365")) out.delete("icewarp"); // Exchange mailboxes are Microsoft 365, not Icewarp
  return out;
};

// categories: the wheel categories from the database [{ slug, name, color, products: [{ slug, name }] }]
// summaryRows: serviceSummary.rows. extra: { ninja: totals from the Ninja client list, voice: the billed voice object }
export const buildProductMix = (categories, summaryRows, extra = {}) => {
  const used = new Map(); // product slug -> { qty, monthly, lines: [name], sources: Set, removed }
  const touch = (slug) => { if (!used.has(slug)) used.set(slug, { qty: 0, monthly: 0, lines: [], sources: new Set(), removed: 0 }); return used.get(slug); };
  let unmatched = 0; const other = [];
  for (const r of summaryRows) {
    const slugs = matches(r.name);
    const qty = r.billed || r.not_billed || 0;
    if (!slugs.size) { if (r.status !== "Removed from billing") { unmatched += 1; other.push(r); } continue; }
    for (const slug of slugs) {
      const u = touch(slug);
      if (qty > 0) { u.qty += qty; u.monthly += r.billed_monthly || (r.not_billed ? r.sold_monthly : 0); u.lines.push(r.name); u.sources.add(r.billed ? "Billing" : "SOF, not billed"); }
      else if (r.removed > 0) u.removed += r.removed;
    }
  }
  const ninja = extra.ninja || {};
  if (ninja.sip_accounts) { const u = touch("sip"); u.qty += ninja.sip_accounts; u.sources.add("Ninja"); u.lines.push(`${ninja.sip_accounts} SIP accounts in Ninja`); }
  if (ninja.licences) { const u = touch("3cx"); u.qty += ninja.licences; u.sources.add("Ninja"); u.lines.push(`${ninja.licences} licences in Ninja`); }
  if (ninja.servers) { const u = touch("vms"); u.qty += ninja.servers; u.sources.add("Ninja"); u.lines.push(`${ninja.servers} servers in Ninja`); }
  if (extra.voice) { const u = touch("sip"); u.sources.add("Voice invoices"); if (!u.lines.length) u.lines.push("Voice calls billed on the invoices"); }
  const r2 = (v) => Math.round(v * 100) / 100;
  const cats = categories.map((c) => {
    const products = c.products.map((p) => { const u = used.get(p.slug); return { slug: p.slug, name: p.name, used: !!(u && (u.qty > 0 || u.sources.size)), qty: u?.qty || 0, monthly: r2(u?.monthly || 0), sources: u ? [...u.sources] : [], lines: u ? [...new Set(u.lines)].slice(0, 6) : [], removed: u?.removed || 0 }; });
    return { slug: c.slug, name: c.name, wheel: c.wheel || [], color: c.color, products, used: products.filter((p) => p.used).length, total: products.length };
  });
  // "Other": the services no wheel product matches yet (hardware, IP blocks, fees, anything new), so nothing is hidden until the rules or the wheel cover them.
  // It is not part of the 30 wheel products and does not count in the used / total.
  if (other.length) {
    const products = other.map((r) => { const qty = r.billed || r.not_billed || 0; return { slug: `other-${r.name}`, name: String(r.name).replace(/&#0?39;/g, "'").replace(/^(MIG|IML) ?- ?/i, ""), used: true, qty, monthly: r2(r.billed_monthly || (r.not_billed ? r.sold_monthly : 0)), sources: [r.billed ? "Billing" : "SOF, not billed"], lines: [], removed: 0 }; })
      .sort((a, b) => b.monthly - a.monthly || a.name.localeCompare(b.name)).slice(0, 300);
    cats.push({ slug: "other", name: "Other", wheel: ["Other", "unmapped"], color: "", products, used: unmatched, total: unmatched, other: true });
  }
  const core = cats.filter((c) => !c.other);
  return { categories: cats, used: core.reduce((t, c) => t + c.used, 0), total: core.reduce((t, c) => t + c.total, 0), unmatched };
};
