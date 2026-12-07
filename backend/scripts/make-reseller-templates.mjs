// Makes the two reseller templates in backend/data/sample-knowledge/ (blank-ish: headings, the product lists that come from
// the Product Wheel, and a few example lines Estelle gave). She fills in the rest in her own words.
// Usage (backend folder):  node scripts/make-reseller-templates.mjs     (re-running OVERWRITES the two files, so only run it on a fresh start)
import { createRequire } from "node:module";
const XLSX = createRequire(import.meta.url)("C:/Users/Estelle/Dev/ProjectStuff/frontend/node_modules/xlsx");

const out = (name) => new URL(`../data/sample-knowledge/${name}`, import.meta.url).pathname.replace(/^\//, "").replace(/%20/g, " ");
const sheet = (rows, widths) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws["!cols"] = widths.map((w) => ({ wch: w })); return ws; };

// ---------------------------------------------------------------------------------------------------------------
// 1. WHOLESALE SUPPLY GUIDE: one row per kind of service a reseller sells
// ---------------------------------------------------------------------------------------------------------------
const SUPPLY_HEAD = ["Service type", "Look for these words on their website", "ICTGlobe products that fit", "When each product fits", "Wholesale angle (why they would buy it from us)", "Status"];
const D = "Draft - please edit";
const supply = [
  ["Internet / fibre", "fibre, FTTH, FTTB, business internet, uncapped, ISP", "Business Fibre (FTTB); Home Fibre (FTTH); ICTGlobe Multi-Link (IML)", "", "We connect to almost all the internet providers. If they only use 2, we can add coverage, more choice and a backup line for their clients.", "Example from Estelle - please edit"],
  ["LTE / 5G data", "LTE, 5G, mobile data, wireless data, failover", "LTE & 5G", "", "", D],
  ["Microwave / radio links", "microwave, point-to-point, radio link, wireless link", "Microwave Links", "", "", D],
  ["Satellite internet", "satellite, VSAT, Starlink, remote sites", "Satellite Internet (VSAT)", "", "", D],
  ["Hosted phone systems (PBX)", "hosted PBX, cloud PBX, VoIP, 3CX, Vodia, phone system, unified communications", "VPBX Cloud PBX; Vodia PBX; Snaptel Cloud PBX; 3CX Hosted & Annual Licenses", "VPBX: ...  Vodia: ...  Snaptel: ...  3CX: ...  (one line per product: when you would pick it over the others)", "We have several phone systems, so they are not tied to one product when a client asks for something different.", "Example from Estelle - please edit"],
  ["Voice lines and SIP trunks", "SIP trunk, voice lines, ISDN replacement, telephone lines, call bundles, numbers", "Voice Lines & SIP Trunks", "", "", D],
  ["Microsoft Teams calling", "Teams calling, Teams phone, direct routing", "Microsoft Teams Calling", "", "", D],
  ["Call recording and analytics", "call recording, call analytics, speech analytics, compliance recording", "CallVault; CallAI; CallTMS", "", "", D],
  ["Contact centre and CRM", "contact centre, call centre, CRM, dialler, omnichannel", "Aluxium CRM & Contact Centre", "", "", D],
  ["Cloud hosting and servers", "cloud hosting, virtual servers, VPS, IaaS, hosted servers", "Cloud Hosting & Virtual Servers", "", "", D],
  ["Colocation / rack hosting", "colocation, rack space, data centre hosting", "Colocation", "", "", D],
  ["Backup and disaster recovery", "backup, disaster recovery, business continuity, DR", "StorVault Backup; Business Continuity & Disaster Recovery", "", "", D],
  ["Microsoft 365", "Microsoft 365, Office 365, Exchange Online, SharePoint, OneDrive", "Microsoft 365 Hosting", "", "", D],
  ["Business email hosting", "email hosting, hosted email, mail hosting, IceWarp", "IceWarp", "", "", D],
  ["Firewall and security", "firewall, UTM, managed security, antivirus, endpoint protection, cyber security", "Firewall as a Service", "", "", D],
  ["Managed IT services", "managed services, IT support, help desk, MSP, remote monitoring", "Managed IT Services; Integration Services; Custom Service Level Agreements", "", "", D],
  ["Growing their business (partner tools)", "(not on their website: always offered to resellers)", "ICTNinja Portal; ICTDigital Marketing; ICTforum; ICTGlobe Academy", "", "", D],
];
const supplyHelp = [
  ["How to fill in: Wholesale supply guide"],
  [""],
  ["One row = one kind of service a reseller or business partner may sell to their own clients."],
  ["Service type: the plain name of the service."],
  ["Look for these words on their website: the words that show a website sells this service. The agent will use them to spot it."],
  ["ICTGlobe products that fit: every ICTGlobe product that can supply it, separated by semicolons. Names must match the Product Wheel."],
  ["When each product fits: one short line per product, so the agent can pick the right one instead of always the first."],
  ["Wholesale angle: why a reseller would buy this from ICTGlobe. Remember they SELL to their own clients: think coverage, choice, one supplier, margin, white-label, support."],
  ["Status: leave 'Draft' until you are happy, then change to 'Approved'."],
  [""],
  ["Please do not put prices, discounts, commission or client names in this sheet."],
];

// ---------------------------------------------------------------------------------------------------------------
// 2. PARTNER TYPES: one row per kind of reseller / business partner
// ---------------------------------------------------------------------------------------------------------------
const TYPE_HEAD = ["Partner type", "How to recognise them", "What usually matters to them", "Lead with (ICTGlobe products)", "Good questions for the rep to ask", "Status"];
const types = [
  ["Internet service provider (ISP)", "Sells internet connections to businesses or homes", "Coverage, uptime, backup lines, more than one supplier", "ICTGlobe Multi-Link (IML); Business Fibre (FTTB); LTE & 5G; Microwave Links", "Which providers do you use today? Where do you have gaps in coverage?", D],
  ["Managed service provider (MSP) / IT support company", "Sells IT support, hosting, backup and security to small businesses", "One supplier, good support, tools to manage clients", "Managed IT Services; Cloud Hosting & Virtual Servers; StorVault Backup; Firewall as a Service; ICTNinja Portal", "", D],
  ["Telecom / voice reseller", "Sells phone systems, lines and numbers", "A choice of phone systems, reliable voice, quick set-up", "VPBX Cloud PBX; Vodia PBX; Snaptel Cloud PBX; 3CX; Voice Lines & SIP Trunks; Microsoft Teams Calling", "", D],
  ["IT hardware / software reseller", "Sells computers, software and licences", "Adding recurring services to hardware sales", "Microsoft 365 Hosting; Cloud Hosting & Virtual Servers; Business Fibre (FTTB)", "", D],
  ["Call centre / contact centre", "Runs or sells contact centre services", "Call quality, recording, reporting, compliance", "Aluxium CRM & Contact Centre; CallVault; CallAI; Voice Lines & SIP Trunks", "", D],
  ["Other / not sure", "Does not clearly fit the types above", "", "", "", D],
];
const typesHelp = [
  ["How to fill in: Partner types"],
  [""],
  ["One row = one kind of reseller or business partner that ICTGlobe supplies as a wholesaler."],
  ["How to recognise them: what a rep or the agent would notice on their website."],
  ["What usually matters to them: what they care about when choosing a supplier."],
  ["Lead with: the ICTGlobe products to suggest first. Names must match the Product Wheel; separate with semicolons."],
  ["Good questions for the rep to ask: questions that help the rep learn more, for example which suppliers they use today."],
  ["Status: leave 'Draft' until you are happy, then change to 'Approved'."],
  [""],
  ["Please do not put prices, discounts, commission or client names in this sheet."],
];

const make = (file, head, rows, tabName, helpRows, widths) => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet([head, ...rows], widths), tabName);
  XLSX.utils.book_append_sheet(wb, sheet(helpRows, [140]), "How to fill in");
  XLSX.writeFile(wb, out(file));
  console.log("Wrote", file, `(${rows.length} rows)`);
};
make("Template - Wholesale supply guide.xlsx", SUPPLY_HEAD, supply, "Wholesale supply guide", supplyHelp, [30, 48, 55, 60, 70, 28]);
make("Template - Partner types.xlsx", TYPE_HEAD, types, "Partner types", typesHelp, [34, 46, 46, 60, 55, 22]);
