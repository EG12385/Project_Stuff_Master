// Makes the two reseller sheets in backend/data/sample-knowledge/, DRAFTED FROM THE PRODUCT WHEEL (backend/data/product-wheel.seed.json:
// each product's "what it is", "who it suits", "benefits" and "reseller opportunity" text), plus what Estelle told us about
// wholesale (ICTGlobe connects to almost all internet providers; many voice products). She checks and edits them.
// Usage (backend folder):  node scripts/make-reseller-templates.mjs     (re-running OVERWRITES the two files, so only run it on a fresh start)
import { createRequire } from "node:module";
const XLSX = createRequire(import.meta.url)("C:/Users/Estelle/Dev/ProjectStuff/frontend/node_modules/xlsx");

const out = (name) => new URL(`../data/sample-knowledge/${name}`, import.meta.url).pathname.replace(/^\//, "").replace(/%20/g, " ");
const sheet = (rows, widths) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws["!cols"] = widths.map((w) => ({ wch: w })); return ws; };
const S = "Draft from the Product Wheel - please check";
const SE = "Draft from the Product Wheel and Estelle's notes - please check";

// ---------------------------------------------------------------------------------------------------------------
// 1. WHOLESALE SUPPLY GUIDE: one row per kind of service a reseller sells
// ---------------------------------------------------------------------------------------------------------------
const SUPPLY_HEAD = ["Service type", "Look for these words on their website", "ICTGlobe products that fit", "When each product fits", "Wholesale angle (why they would buy it from us)", "Status"];
const supply = [
  ["Internet / fibre", "fibre, FTTH, FTTB, business internet, uncapped, ISP",
    "Business Fibre (FTTB); Home Fibre (FTTH); ICTGlobe Multi-Link (IML)",
    "Business Fibre (FTTB): head offices and branches, clients on cloud apps or VoIP | Home Fibre (FTTH): clients' remote and work-from-home staff, and an easy door-opener for voice and backup | ICTGlobe Multi-Link (IML): resellers who want to sell fibre under their own brand across many networks through one connection",
    "ICTGlobe connects to almost all the internet providers. A reseller that only uses a few can offer clients more coverage and choice, and with Multi-Link sell fibre nationally under their own brand without building a connection to every network.", SE],
  ["LTE / 5G data", "LTE, 5G, mobile data, wireless data, failover",
    "LTE & 5G",
    "LTE & 5G: a client waiting for fibre at a new branch, mobile teams, pop-up or site offices, remote workers, and a low-cost backup connection",
    "Lets them say yes straight away while fibre is being installed, and gives any client a low-cost backup line.", S],
  ["Microwave / radio links", "microwave, point-to-point, radio link, wireless link",
    "Microwave Links",
    "Microwave Links: areas without fibre, temporary or new sites, and a failover link next to fibre",
    "Lets them win clients where fibre is not available, and sell failover to clients who cannot afford to go offline when the fibre breaks.", S],
  ["Satellite internet", "satellite, VSAT, Starlink, remote sites, farms, mining",
    "Satellite Internet (VSAT)",
    "Satellite Internet (VSAT): farms, mining, rural businesses and remote sites where there is no signal and no fibre",
    "Lets them serve clients in places nothing else reaches. It is not affected by local line outages or cable theft, and grows from one site to many.", S],
  ["Hosted phone systems (PBX)", "hosted PBX, cloud PBX, VoIP, 3CX, Vodia, Snaptel, phone system, unified communications",
    "VPBX Cloud PBX; Snaptel Cloud PBX; Vodia PBX; 3CX Hosted & Annual Licenses",
    "VPBX Cloud PBX: small and medium businesses, new offices, ageing PBX, no box on site | Snaptel Cloud PBX: another cloud PBX option to match the right platform to a client; simple call routing | Vodia PBX: clients who live in Microsoft Teams, small call centres, any device | 3CX: replacing an old PBX, hybrid or remote teams, mobile and desktop apps, CRM and WhatsApp integration",
    "ICTGlobe has several phone systems, so the reseller can match the right platform to each client instead of forcing one product, and does not lose a deal when a client asks for something different.", SE],
  ["Voice lines and SIP trunks", "SIP trunk, voice lines, ISDN replacement, telephone lines, call bundles, numbers",
    "Voice Lines & SIP Trunks",
    "Voice Lines & SIP Trunks: any client with a PBX (3CX, Vodia or VPBX), and clients on expensive legacy lines; existing numbers can be ported",
    "Every phone system sale needs voice lines, and clients on legacy lines can save straight away.", S],
  ["Microsoft Teams calling", "Teams calling, Teams phone, direct routing",
    "Microsoft Teams Calling",
    "Microsoft Teams Calling: Microsoft 365 clients and hybrid teams already using Teams",
    "Clients already paying for Microsoft 365 can turn Teams into their phone system and keep their numbers.", S],
  ["Call recording and analytics", "call recording, call analytics, speech analytics, compliance recording, call reporting",
    "CallVault; CallAI; CallTMS",
    "CallVault: financial services, legal, healthcare, call centres, or clients who settle disputes by phone | CallAI: sales teams, service desks and contact centres that want to know what customers say | CallTMS: operations managers and multi-branch clients who want to see missed calls and call costs",
    "An add-on to every phone system sale: compliance, proof of what was said, coaching, and clear call reporting.", S],
  ["Contact centre, CRM and integration", "contact centre, call centre, CRM, dialler, customer records, integration",
    "Aluxium CRM & Contact Centre; Integration Services",
    "Aluxium CRM & Contact Centre: customer service and sales teams that keep records in spreadsheets | Integration Services: clients who already use a CRM or Microsoft Teams and are getting a new phone system",
    "Adds value to every 3CX or Vodia sale where the client already uses a CRM or Teams, and gives service teams a customer's history on screen.", S],
  ["Cloud hosting and servers", "cloud hosting, virtual servers, VPS, IaaS, hosted servers",
    "Cloud Hosting & Virtual Servers",
    "Cloud Hosting & Virtual Servers: clients with ageing on-site servers, growing applications, or teams needing remote access",
    "Solves a server that is due for replacement and the risk of power cuts taking client systems offline, with 24/7 support from ICTGlobe.", S],
  ["Colocation / rack hosting", "colocation, rack space, data centre hosting",
    "Colocation",
    "Colocation: enterprises with their own servers, ISPs and network operators, and clients at risk from power cuts",
    "A secure place in ICTGlobe's Tier 3 data centre in Centurion for client equipment, and for ISPs a place to interconnect with other networks.", S],
  ["Backup and disaster recovery", "backup, disaster recovery, business continuity, DR",
    "StorVault Backup; Business Continuity & Disaster Recovery",
    "StorVault Backup: every business, especially Microsoft 365 users and small offices without IT staff | Business Continuity & Disaster Recovery: regulated industries, enterprises, clients that cannot afford downtime, or after an outage or an audit",
    "Many Microsoft 365 clients assume their data is backed up. StorVault closes that gap, and the data stays in South Africa.", S],
  ["Microsoft 365", "Microsoft 365, Office 365, Exchange Online, SharePoint, OneDrive",
    "Microsoft 365 Hosting",
    "Microsoft 365 Hosting: businesses moving to Microsoft 365, clients paying for licences on a foreign card, growing teams adding users",
    "Rand billing and local support for the reseller's clients, and it opens the door to StorVault backup, Teams Calling and managed IT on the same account.", S],
  ["Business email hosting", "email hosting, hosted email, mail hosting, IceWarp, collaboration suite",
    "IceWarp",
    "IceWarp: SMEs that want email, chat, documents and meetings under one login, and clients reviewing email costs",
    "A complete email and collaboration suite for cost-conscious clients, with anti-spam and antivirus.", S],
  ["Firewall and security", "firewall, UTM, managed security, antivirus, endpoint protection, cyber security",
    "Firewall as a Service",
    "Firewall as a Service: any business on the internet, multi-branch organisations, and compliance-driven industries",
    "Pairs with every connectivity sale: once a client has a new line, the next question is who protects it. No firewall hardware to manage on site.", S],
  ["Managed IT services", "managed services, IT support, help desk, MSP, remote monitoring",
    "Managed IT Services; Custom Service Level Agreements",
    "Managed IT Services: SMEs without in-house IT, and busy internal IT teams | Custom Service Level Agreements: municipalities, the public sector and enterprises whose tenders require formal response and uptime commitments",
    "Lets the reseller offer IT support backed by ICTGlobe's certified team, with predictable monthly costs, and win tenders that need a formal SLA.", S],
  ["Growing their reseller business (partner tools)", "(not on their website: offered to every reseller)",
    "ICTNinja Portal; ICTDigital Marketing; ICTforum; ICTGlobe Academy",
    "ICTNinja Portal: every reseller (manage all clients in one place, handle number porting and VoIP themselves, reporting) | ICTDigital Marketing: resellers growing their brand or entering new markets | ICTforum: resellers who want partners for bigger multi-product deals | ICTGlobe Academy: every reseller and their new sales and support staff",
    "Saves admin time so they can spend more of it selling, generates leads, and a better-trained team spots more opportunities across the whole product range.", S],
];
const supplyHelp = [
  ["How to fill in / check: Wholesale supply guide"],
  [""],
  ["One row = one kind of service a reseller or business partner may sell to their own clients."],
  ["Service type: the plain name of the service."],
  ["Look for these words on their website: the words that show a website sells this service. The agent will use them to spot it."],
  ["ICTGlobe products that fit: every ICTGlobe product that can supply it, separated by semicolons. Names match the Product Wheel."],
  ["When each product fits: one short line per product (separated by |), so the agent can pick the right one instead of always the first."],
  ["Wholesale angle: why a reseller would buy this from ICTGlobe. Remember they SELL to their own clients: think coverage, choice, one supplier, margin, white-label, support."],
  ["Status: every row says Draft. When you are happy with a row, change it to Approved."],
  [""],
  ["Where the draft came from: the Product Wheel (what each product is, who it suits, its benefits and its reseller opportunity text). The 'look for these words' column and the Internet and Hosted phone system angles also use what you told us about wholesale."],
  ["Please do not put prices, discounts, commission or client names in this sheet."],
];

// ---------------------------------------------------------------------------------------------------------------
// 2. PARTNER TYPES: one row per kind of reseller / business partner
// ---------------------------------------------------------------------------------------------------------------
const TYPE_HEAD = ["Partner type", "How to recognise them", "What usually matters to them", "Lead with (ICTGlobe products)", "Good questions for the rep to ask", "Status"];
const types = [
  ["Internet service provider (ISP)", "Sells internet connections (fibre, wireless, LTE) to businesses or homes, often under its own brand",
    "Coverage across many networks, uptime and backup lines, selling fibre under its own brand",
    "ICTGlobe Multi-Link (IML); Business Fibre (FTTB); Home Fibre (FTTH); Microwave Links; LTE & 5G; Satellite Internet (VSAT); Colocation",
    "Which fibre networks and providers do you use today? Do any of your clients struggle to get connected at all? What happens to your clients when their fibre goes down?", S],
  ["Managed service provider (MSP) / IT support company", "Sells IT support, hosting, backup and security to small businesses",
    "One supplier for many services, good support behind them, tools to manage many clients",
    "Managed IT Services; Cloud Hosting & Virtual Servers; StorVault Backup; Firewall as a Service; Microsoft 365 Hosting; Integration Services; ICTNinja Portal",
    "When is your clients' office server due for replacement? If a client deleted a mailbox today, could you get it back? What is protecting your clients' networks right now?", S],
  ["Telecom / voice reseller", "Sells phone systems, voice lines and numbers",
    "A choice of phone systems, reliable voice lines, number porting and quick set-up",
    "VPBX Cloud PBX; Snaptel Cloud PBX; Vodia PBX; 3CX; Voice Lines & SIP Trunks; Microsoft Teams Calling; CallVault; Integration Services; ICTNinja Portal",
    "Which phone systems do you sell today? Do your clients already live in Microsoft Teams? How old are your clients' phone systems?", S],
  ["IT hardware / software reseller", "Sells computers, software and licences",
    "Adding recurring services to one-off hardware and software sales",
    "Microsoft 365 Hosting; StorVault Backup; Firewall as a Service; Cloud Hosting & Virtual Servers; Business Fibre (FTTB); Managed IT Services",
    "Who manages your clients' Microsoft 365 licences and how are they billed? Do your clients have a backup? Who looks after their IT when something breaks?", S],
  ["Call centre / contact centre", "Runs or sells contact centre services, or has agent teams on phones",
    "Call quality, recording and proof of calls, reporting, customer records",
    "Aluxium CRM & Contact Centre; CallVault; CallAI; CallTMS; Vodia PBX; Voice Lines & SIP Trunks; Integration Services",
    "How do you know what customers are really saying on calls? Do you know how many calls you missed last month? Where do you keep track of customers and their queries?", S],
  ["Other / not sure", "Does not clearly fit the types above", "", "Start with ICTNinja Portal and ICTGlobe Academy, then the services their website mentions", "What does the business sell to its own clients?", S],
];
const typesHelp = [
  ["How to fill in / check: Partner types"],
  [""],
  ["One row = one kind of reseller or business partner that ICTGlobe supplies as a wholesaler."],
  ["How to recognise them: what a rep or the agent would notice on their website."],
  ["What usually matters to them: what they care about when choosing a supplier."],
  ["Lead with: the ICTGlobe products to suggest first. Names match the Product Wheel; separate with semicolons."],
  ["Good questions for the rep to ask: questions that help the rep learn more about the partner. Most come from the 'ask' questions in the Product Wheel, reworded for a reseller."],
  ["Status: every row says Draft. When you are happy with a row, change it to Approved."],
  [""],
  ["Where the draft came from: 'Lead with' and the questions come from the Product Wheel. 'How to recognise them' and 'What usually matters' are general wording and need your checking most."],
  ["Please do not put prices, discounts, commission or client names in this sheet."],
];

const make = (file, head, rows, tabName, helpRows, widths) => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet([head, ...rows], widths), tabName);
  XLSX.utils.book_append_sheet(wb, sheet(helpRows, [140]), "How to fill in");
  XLSX.writeFile(wb, out(file));
  console.log("Wrote", file, `(${rows.length} rows)`);
};
make("Template - Wholesale supply guide.xlsx", SUPPLY_HEAD, supply, "Wholesale supply guide", supplyHelp, [34, 48, 55, 90, 75, 40]);
make("Template - Partner types.xlsx", TYPE_HEAD, types, "Partner types", typesHelp, [34, 50, 50, 70, 80, 40]);
