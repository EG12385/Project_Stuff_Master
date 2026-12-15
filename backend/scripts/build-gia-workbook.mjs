// Builds GIA's knowledge workbook: "GIA Knowledge Workbook v1.xlsx" (backend/data/knowledge/).
// GIA = Globe Intelligent Agent, the agent for the Performance division sections. She holds the widest knowledge of ICTGlobe;
// the other agents stay narrow. Everything here is company knowledge: NO client data, NO personal names, NO contact details,
// NO prices. What is not certain is marked "to be confirmed" and listed on the last sheet ("To confirm", not loaded into GIA).
// Usage (backend folder):  node scripts/build-gia-workbook.mjs      then      node scripts/load-gia.mjs
import fs from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const XLSX = createRequire(import.meta.url)("C:/Users/Estelle/Dev/ProjectStuff/frontend/node_modules/xlsx");
const OUT = new URL("../data/knowledge/GIA Knowledge Workbook v1.xlsx", import.meta.url);
fs.mkdirSync(new URL("../data/knowledge/", import.meta.url), { recursive: true });

// ---------------------------------------------------------------- the saved questions, read from the code so they never drift
const src = fs.readFileSync(new URL("../libs/metabase.js", import.meta.url), "utf-8");
const copies = JSON.parse(fs.readFileSync(new URL("../data/metabase/slim-copies.json", import.meta.url), "utf-8")).originalToCopy;
const cards = [...src.matchAll(/^\s{2}(\d+): \{ name: "([^"]+)", ttl: (\d+)([^}]*)\}/gm)].map((m) => ({ id: Number(m[1]), name: m[2], ttl: Number(m[3]), rest: m[4] }));
const divisionOf = (n) => /^(Ops|CEL|Billing|Churn)/.test(n) ? "Operations"
  : /^(Commercial|CCC)/.test(n) ? "Commercial (North, South, Enterprise)"
  : /^SCC/.test(n) ? "Support (Channel and Direct)"
  : /^(FCC|Finance)/.test(n) ? "Finance"
  : /^Client/.test(n) ? "Client page (all divisions)" : "Other";
const cardRows = cards.map((c) => [
  c.name, String(copies[c.id] ?? c.id), copies[c.id] ? String(c.id) : "SLiM's own question", divisionOf(c.name),
  `Kept for about ${c.ttl} minutes, then refreshed in the background.` + (/text:/.test(c.rest) ? " Needs a client account code or order numbers to run." : "") + (/period: true/.test(c.rest) ? " Takes the period setting." : ""),
]);

// ---------------------------------------------------------------- the sheets: [headers, ...rows]. First column is the title.
const SHEETS = {};

SHEETS["Glossary"] = [["Term", "Meaning", "Note"],
  ["SLiM", "ICTGlobe's internal management system: Strategic, Leadership, Improved, Measures. It holds the Dashboard, Performance pages, Projects, EXCO, Global KPIs, Onboarding, Vetting and Tools.", ""],
  ["GIA", "Globe Intelligent Agent. The agent that helps people in the Performance division sections. Other agents (Wheeler, Archie, Quinn, Sage, Ledger, Pulse, Stella) each cover one narrow area.", ""],
  ["Metabase", "The reporting tool SLiM reads its live figures from. SLiM runs saved questions (called cards) and never sends its own queries.", "Read only."],
  ["Aluxium", "The system where orders (OR#), tickets and quotes are worked on. Every order or ticket reference in SLiM opens its Aluxium record in a new tab.", "Read only from SLiM today."],
  ["Ninja", "The data source (a Metabase database) for voice and service data such as numbers, PBX, licences and connectivity counts.", ""],
  ["Porta", "The voice billing platform. Voice invoices carry a Porta reference.", "Minutes only exist there; SLiM shows voice amounts from billing."],
  ["BP", "Used for the billing database in Metabase and for BP clients: ICTGlobe bills the customers of a BP client on their behalf. A reseller bills their own customers, so a reseller may have no invoices from ICTGlobe for them.", "Full expansion to be confirmed."],
  ["Reseller", "A partner who sells ICTGlobe services to their own customers. ICTGlobe works with the reseller, never directly with the reseller's customers.", "Never approach a reseller's or BP's end clients."],
  ["SOF", "Service order form: the signed order for services. Quotes and SOFs share one list, so a quote can be a signed SOF.", "Expansion to be confirmed."],
  ["OR#", "An order reference in Aluxium, for example 'OR# - Porting - SOF # - ACCOUNT - Customer'.", ""],
  ["MRC", "Monthly recurring charge: what a service bills every month. New MRC is the monthly value of newly sold or billed services. Churn MRC is what was lost.", "Amounts in billing are held in cents; SLiM shows rand."],
  ["NRC", "Non-recurring charge: a once-off amount, for example an installation.", ""],
  ["Annuity item", "One recurring service line in billing (the thing that produces MRC).", ""],
  ["Billing period", "ICTGlobe bills on its own period, not the calendar month. It runs from the 4th of one month to the 3rd of the next (for example 04 Dec to 03 Jan). Pages say 'Current billing period' and can look back 1, 2 or 3 periods.", ""],
  ["CEL", "Client Experience Liaison. Works orders through the Operations pipeline and has a personal page with a race, badges and a daily check list.", ""],
  ["CRM", "Customer Relationship Manager. The sales representative in Commercial, with their own clients, quotes, new MRC and target.", "Not the same as the Manager title."],
  ["FA", "Finance Administrator. Bills orders and works Finance tickets.", ""],
  ["SE", "Support Engineer.", ""],
  ["FS", "Field Services.", ""],
  ["QA", "Quality Assurance.", ""],
  ["North (Centurion)", "The northern business unit. In Metabase and Aluxium it is called Northern or Leo.", "Same thing, different names."],
  ["South (Stellenbosch)", "The southern business unit. In Metabase and Aluxium it is called Winelands or Orion.", "Same thing, different names."],
  ["MSP", "A business unit in Operations next to North and South. It is not one of the eight divisions on the Dashboard.", "Meaning of the letters to be confirmed."],
  ["Enterprise", "A Commercial branch with its own page and its own targets. Shows grey 'No sales yet' until it has sales.", ""],
  ["Pipeline", "The orders still being worked, by stage.", ""],
  ["Stage", "A step in the order workflow: Request Check, Vetting, Invoicing, Operations.", "See 'Order stages'."],
  ["Delayed", "An order past the cut-off of its targeted billing month, or past the limit of its current stage.", "Matches the Live Dashboard definition."],
  ["Stagnant (orders)", "The exact definition is not confirmed yet. On the Dashboard the flag turns amber at 5 stagnant orders and red at 10. Do not guess what makes an order stagnant.", "To be confirmed by the Operations manager."],
  ["Stagnant (tickets)", "A Finance ticket with no movement for more than 10 working days.", "The Operations meaning of stagnant is to be confirmed."],
  ["Pending cancellation", "An order flagged as being cancelled.", ""],
  ["VIP ticket", "A ticket in the 'Support VIP' helpdesk, or whose subject starts with 'VIP'.", ""],
  ["Escalated to management", "A ticket flagged as needing management help. Always shown red.", ""],
  ["SLA breached", "A ticket past its service level. Always shown red.", "How the SLA is set per queue is to be confirmed."],
  ["Red, amber, green", "Ticket health. Green is progressing. Amber needs follow-up. Red needs intervention.", ""],
  ["AB removal", "Taking a cancelled service off billing. Outstanding means not done yet; completed means done.", "Expansion of 'AB' to be confirmed."],
  ["Billing cut-off ticket", "A ticket raised so a service stops billing at the end of its period.", ""],
  ["Reconciliation", "Checking what was removed against what is still billing, to avoid over-billing.", ""],
  ["Over-billing risk", "A service still billing after it should have stopped.", "Shown as a rand value of MRC."],
  ["Pace", "How far a person or branch is against where they should be today. Percentage of target divided by the share of the month gone. 100% or more is OVER, 50% to 99% is NEAR, under 50% is UNDER.", ""],
  ["Target", "A monthly new-MRC goal. Set in SLiM by the rep's manager or an administrator; it replaces the fixed one Metabase holds. Quarterly targets can be edited too.", ""],
  ["Race", "The ranked view of people in a division (podium, standings, streaks).", "Last three sections of every division page are Race, Staff, AI."],
  ["Needs attention", "The flagged items on a Dashboard card. Amber or red when a number reaches its limit.", "See 'Flag rules'."],
  ["Joiner", "An agent that is still in training and cannot be asked questions yet.", ""],
];

SHEETS["Divisions"] = [["Division", "What it covers", "Units or groups", "Where in SLiM", "What it is built from"],
  ["Operations", "Orders moving through the pipeline, CEL performance, Billing and Churn, and a daily briefing.", "North (Leo), South (Orion), MSP. Billing and Churn cover five entities: North, South, MSP, Enterprise, Networks.", "Performance, Operations page; personal CEL pages", "Metabase cards: Ops, CEL, Billing, Churn."],
  ["Channel Support", "Tickets from resellers and partners.", "Helpdesks Channel Support and Channel Connectivity (the Channel Desks).", "Performance, Channel Support page", "Metabase cards: SCC."],
  ["Direct Support", "Tickets from direct clients, including VIP and Enterprise support.", "Helpdesks Support, Support VIP, Enterprise Support (the Support Desks).", "Performance, Direct Support page", "Metabase cards: SCC."],
  ["Finance", "Finance tickets (Debtors, Accounts, Creditors), billing control, AB removals, escalations, and the finance brief.", "Queue groups Debtors, Accounts, Creditors.", "Performance, Finance page; personal pages for Finance agents", "Metabase cards: FCC and Finance."],
  ["Commercial North", "Sales for the North branch: monthly new MRC against targets, quotes, pipelines, rep pages, client pages.", "Reps (CRMs) of the Northern branch.", "Performance, Commercial North page", "Metabase cards: Commercial, CCC."],
  ["Commercial South", "Sales for the South branch (Winelands in Metabase).", "Reps (CRMs) of the Winelands branch.", "Performance, Commercial South page", "Metabase cards: Commercial, CCC."],
  ["Enterprise", "Enterprise sales, tracked as its own Commercial branch.", "", "Performance, Enterprise page", "Metabase cards: Commercial."],
  ["Projects", "SLiM's own project data: overdue tasks, high risk projects, open critical risks, projects past due.", "", "Projects", "Not from Metabase."],
  ["Global", "Company-wide KPIs by division (Executive Scorecard).", "", "Global", "Uses sample data for now."],
  ["EXCO", "Executive committee: critical dates, action items, KPI card, message board, activity register for nine divisions.", "", "EXCO", "SLiM's own data."],
];

SHEETS["Order stages"] = [["Stage", "Limit in days", "What happens", "Who works it"],
  ["Request Check", "1", "The order is checked before it goes on.", "Operations (CELs)"],
  ["Vetting", "2", "The client and order are vetted.", "Operations"],
  ["Invoicing", "2", "The order is prepared for billing.", "Operations with Finance"],
  ["Operations", "30", "The service is delivered and completed.", "Operations (CELs)"],
];

SHEETS["Flag rules"] = [["Division and flag", "Amber at", "Red at", "Note"],
  ["Operations: Delayed orders", "20%", "40%", "Share of the pipeline."],
  ["Operations: Stagnant orders", "5", "10", ""],
  ["Operations: Pending cancellation", "5", "15", ""],
  ["Operations: High priority orders", "1", "3", ""],
  ["Operations: Orders with no CEL assigned", "1", "5", ""],
  ["Support: Red tickets", "1", "5", "Used for Channel and Direct Support."],
  ["Support: VIP client tickets", "1", "1", "Any open VIP ticket is flagged; a red VIP ticket shows red."],
  ["Support: SLA breached", "1", "1", "Critical: any breach is red."],
  ["Support: Escalated to management", "1", "1", "Critical: any escalation is red."],
  ["Support: Stagnant tickets", "1", "10", ""],
  ["Support: Reseller messages with no reply", "1", "10", ""],
  ["Support: Internal project tickets in red", "1", "2", "The Support 'Projects' queue is INTERNAL projects, not Project Management."],
  ["Finance: Orders waiting to be billed more than 10 days", "1", "10", ""],
  ["Finance: Red tickets", "1", "10", ""],
  ["Finance: Escalated to management", "1", "20", ""],
  ["Finance: Stagnant tickets", "1", "10", ""],
  ["Finance: Reseller messages with no reply", "1", "30", ""],
  ["Commercial: Behind the monthly pace", "under 100%", "under 50%", "Lower is worse. Used for North, South and Enterprise."],
  ["Commercial: Reps under pace", "1", "3", ""],
  ["Commercial: Quotes older than 30 days", "5", "15", ""],
  ["Projects: Projects marked High Risk", "1", "2", ""],
  ["Projects: Overdue tasks", "1", "10", ""],
  ["Projects: Open high or critical risks", "1", "3", ""],
  ["Projects: Projects past their due date", "1", "3", "Defaults. A manager settings page for each team is planned."],
];

SHEETS["Page guide"] = [["Page or section", "What it shows", "Notes"],
  ["Dashboard", "Eight division cards: status dot, three headline numbers, Needs attention, Coming up, and a View button.", "Counts and percentages only. No rand amounts, no rep names. Visible to all staff."],
  ["Performance", "The division pages and personal pages. Every division page ends with Race, Staff, AI.", "Needs the division to be open to you."],
  ["Overview tab or section", "Headline tiles and the billing period selector.", ""],
  ["Orders (Operations)", "The live order register with filters, plus delayed, stagnant, high priority and pending cancellation lists.", "Order numbers open in Aluxium."],
  ["CEL stats and race", "Podium, standings, spotlights, workload by stage, completion mix, last four periods, weekly MVP.", "Badges: Champion, Weekly MVP, Streak, Personal best, Closer of the day, Clean sheet."],
  ["Billing (Operations)", "Billed per unit and per finance administrator, new services, NRC, replacements, migrations, orders still to be billed and their age, data-quality exceptions.", ""],
  ["Churn (Operations)", "Billing cut-off tickets, removals done and outstanding, reconciliation, over-billing risk.", ""],
  ["Client page", "One client: header, contacts, SOFs with terms, customer base, services with latest invoice, voice from invoices, Ninja orders, quotes.", "Opened with View next to a client in a rep's list. Only the rep, their manager, or an administrator."],
  ["Period selector", "Drop-down on the right of the top bar. Finance: Today, Yesterday, Last 7 days, Last 30 days, This month. Operations: billing periods.", ""],
  ["Export workbook", "Every table can be exported to Excel with the columns showing.", "Allowed for Super Admin, CEO, MD, and Managers for their own division."],
  ["Find a ticket", "A search box on division and personal pages.", ""],
  ["Daily check list", "A personal task list per person per day, kept on the device.", "Can be exported to Excel or printed."],
  ["Ask GIA", "A menu on the AI section of division pages: Write AI Summary, Create Daily Check List.", "Produced only when asked."],
  ["Global", "Company KPIs by division.", ""],
  ["Projects", "Workspaces and projects: tasks, phases, risks, stakeholders, resources, Gantt, milestones, SWOT, chat, team, activity log.", ""],
];

SHEETS["Who handles what"] = [["Situation", "Who handles it", "Where to log or look"],
  ["A customer order needs to move or looks late", "The CEL on the order, then the Operations manager", "Open the order in Aluxium with its OR# number."],
  ["An order is waiting to be billed", "Finance Administrator", "Orders waiting to be billed on Operations Billing, or the Finance billing control."],
  ["A service must stop billing (cancellation)", "Finance, with Operations", "AB removals (Finance) and Churn (Operations)."],
  ["A reseller or partner asks for help", "Channel Support", "Channel Support helpdesks (Channel Support and Channel Connectivity)."],
  ["A direct client reports a problem", "Direct Support", "Support helpdesks (Support, Support VIP, Enterprise Support)."],
  ["A VIP client ticket", "Direct Support", "Support VIP helpdesk, or a ticket subject starting with VIP."],
  ["A client wants a quote or new services", "The Commercial rep (CRM) of that client", "Open quotes on the rep's page and the Commercial division page."],
  ["Questions about a reseller's own customers", "Nobody at ICTGlobe contacts them directly", "Speak to the reseller. Never approach their end clients."],
  ["A new client needs vetting", "Vetting and Onboarding", "SLiM Vetting and Onboarding sections."],
  ["An enquiry about an order", "The team that owns the order", "Open the order in Aluxium with the order number. SLiM does not log enquiries itself for now."],
  ["Access to a section is missing", "An administrator", "From your profile, request access; a Super Admin approves."],
  ["A figure or card looks wrong", "The person who owns that division page", "Check the period, the unit and when it was last updated first."],
];

SHEETS["Data sources"] = [["Metabase question", "ID SLiM runs", "Original ID", "Division", "Notes"], ...cardRows];

SHEETS["Rules for GIA"] = [["Rule", "What it means"],
  ["Only what is in the knowledge", "Answer from the approved knowledge. If it is not there, say so and point to the team that owns it. Never guess."],
  ["No personal data", "Never state or ask for personal email addresses, phone numbers, ID numbers or contact names."],
  ["No personal pay", "Personal figures such as commission are never shown anywhere in SLiM, and GIA never works them out."],
  ["Rand amounts", "Rand amounts are visible to everyone who may open that division. The Dashboard shows counts and percentages only."],
  ["Never approach end clients", "Never suggest contacting a reseller's or BP's end clients. Proposals go to the reseller or BP to confirm."],
  ["Prices and quotes", "GIA does not quote prices or promise coverage. Point to the Commercial rep or Quinn."],
  ["Say what the number is", "State the division, the period and when the figures were last updated. Say 'delayed', 'stagnant' and other terms exactly as defined here."],
  ["Hand over", "When unsure, or when someone asks for an action, hand over to the right person or team. A person checks before anything goes to a client."],
  ["Respect access", "Only describe a division to someone who may open it. Do not reveal figures from another division."],
  ["Names of units", "Say North (Centurion) and South (Stellenbosch). Leo and Northern both mean North; Orion and Winelands both mean South."],
];

// Approved questions and answers (loaded as a Q&A source)
const QA = [
  ["What is a billing period?", "ICTGlobe bills on its own period, from the 4th of one month to the 3rd of the next, for example 04 Dec to 03 Jan. The pages say Current billing period and let you look back one, two or three periods."],
  ["What does Delayed mean?", "An order is Delayed when it is past the cut-off of its targeted billing month, or past the limit of the stage it is in. The stage limits are Request Check 1 day, Vetting 2 days, Invoicing 2 days and Operations 30 days."],
  ["What do red and amber mean on a Dashboard card?", "A flag turns amber when a number reaches its first limit and red when it reaches the second. For example Delayed orders go amber at 20% of the pipeline and red at 40%. Some flags are always red: SLA breached and Escalated to management."],
  ["Why is Enterprise grey on the Dashboard?", "A branch with no sales yet is shown grey with 'No sales yet' instead of red, because it has no sales yet."],
  ["What is the difference between North, Leo and Northern?", "None. They are the same business unit, written North (Centurion) in SLiM. In the same way Orion and Winelands both mean South (Stellenbosch)."],
  ["What is MSP?", "MSP is a business unit in Operations next to North and South. It is not one of the eight divisions on the Dashboard."],
  ["Which helpdesks count as Direct Support?", "Support, Support VIP and Enterprise Support. Channel Support covers Channel Support and Channel Connectivity. Any other helpdesk is the internal Projects group."],
  ["Does the Support Projects queue mean Project Management?", "No. It means internal projects raised as tickets, not the Projects section of SLiM."],
  ["How is pace worked out?", "Take the percentage of target reached and divide it by the share of the month that has passed. 100% or more is OVER pace, 50% to 99% is NEAR, and under 50% is UNDER."],
  ["Who sets a rep's target?", "The rep's manager or an administrator sets it in SLiM. It replaces the fixed target that Metabase holds. Quarterly targets can be edited as well."],
  ["Who can see rand amounts?", "Everyone who may open that division. The Dashboard itself shows counts and percentages only. Personal figures such as commission are never shown anywhere in SLiM."],
  ["Who can export a division to Excel?", "Super Admin, the CEO and the Managing Director, and a Manager for their own division. Administrators keep the export as before."],
  ["Where do I log an enquiry about an order?", "Open the order in Aluxium with its order number (OR#) and log it there. Everything done in Aluxium flows back to SLiM through Metabase. SLiM does not log enquiries itself for now."],
  ["What opens when I click an order or ticket number?", "The record in Aluxium, in a new tab."],
  ["Why does a Finance ticket become stagnant?", "A Finance ticket with no movement for more than 10 working days is stagnant."],
  ["What do the ticket colours mean?", "Green is progressing. Amber needs follow-up. Red needs intervention."],
  ["How fresh is the data?", "Each Metabase question is kept for 5 to 30 minutes and refreshed in the background. Pages show when they were last updated. If Metabase cannot be reached, the last good figures are shown and marked stale."],
  ["What is a CEL?", "A Client Experience Liaison. They work orders through the pipeline. Their page shows a race, badges and a daily check list. CEL names and individual figures are visible to everyone who opens Operations."],
  ["What is the difference between CRM and Manager?", "CRM is the Customer Relationship Manager, the sales rep. Manager is a separate title; managers open every division and see their own team's reports."],
  ["Do Billing and Churn belong to Operations or Finance?", "Both. They stay on Operations and also appear on Finance, because Operations staff may not open Finance but can still see the orders."],
  ["Which Operations stage is the longest?", "Operations, with a 30 day limit. Request Check has 1 day, Vetting 2 days and Invoicing 2 days."],
  ["What can GIA do for me today?", "On a division page, GIA writes an AI summary or a daily check list when you ask. She explains terms, figures and where things live in SLiM from approved knowledge. She does not quote prices or contact clients."],
  ["Can a reseller's own customers be contacted?", "No. ICTGlobe works with the reseller or BP. Proposals and questions go to them to confirm."],
  ["Why can't I open a division?", "A section or division only shows when your profile includes it. Managers, the CEO, the Managing Director and administrators open all divisions; other staff open their own department and region. Ask an administrator, or request access from your profile."],
  ["Where does voice data come from?", "From billing invoices: lines called Voice Calls, Voice usage and DID Usage. Amounts only; minutes exist only in Porta."],
];

// Not loaded into GIA: what Estelle needs to confirm before this is approved.
SHEETS["To confirm"] = [["Item", "What is not certain", "Who can confirm"],
  ["Operations: what is Stagnant", "Only the Finance meaning (over 10 working days) is known.", "Operations manager"],
  ["Operations: Missed and SLA on-time", "Not decided. Proposal: Delayed = past the stage limit; on-time = completed within it.", "Estelle"],
  ["SLA breached (Support)", "How the service level is set per queue and per helpdesk.", "Support managers"],
  ["BP, MSP, AB, SOF", "Full expansions of these letters.", "Estelle"],
  ["CEL badges", "Exact rules for Champion, Weekly MVP, Streak, Personal best, Closer of the day, Clean sheet.", "Operations manager"],
  ["Commercial targets in Metabase", "Fixed monthly targets (some at R50k, Enterprise at R25k) sit inside the saved questions. Confirm they are only defaults.", "Commercial managers"],
  ["Division descriptions", "Please read 'Divisions' and correct any wording.", "Each division manager"],
  ["Who handles what", "Please check the 'Who handles what' sheet, especially Vetting, Onboarding and VIP handling.", "Division managers"],
  ["Procedures and policies", "No procedure documents are in this workbook yet. Add them as Q&A or sheets once written.", "Estelle"],
  ["Product knowledge", "GIA reads the Product Wheel catalogue in SLiM directly. Prices and coverage are not included on purpose.", "Estelle"],
];

// What a flag counts (added 2026-12-12 after GIA read "5" as "5%"): only Delayed orders and the Commercial pace are percentages.
const UNIT = [[/orders/i, "orders"], [/tickets/i, "tickets"], [/messages/i, "messages"], [/reps/i, "reps"], [/quotes/i, "quotes"], [/projects/i, "projects"], [/tasks/i, "tasks"], [/risks/i, "risks"]];
for (const r of SHEETS["Flag rules"].slice(1)) {
  if (/%|under/.test(r[1] + r[2])) continue;
  const u = UNIT.find(([re]) => re.test(r[0]))?.[1];
  if (u) r[3] = `Counted in ${u}, not percentages. ${r[3]}`.trim();
}
const ADD_QA = [
  ["What does Stagnant mean for an Operations order?", "The exact definition is not confirmed yet, so I cannot say what makes an order stagnant. Ask the Operations manager. What I do know: the Dashboard flag turns amber at 5 stagnant orders and red at 10. (For Finance tickets, stagnant means no movement for more than 10 working days.)"],
  ["Are the numbers in the flag rules percentages?", "No. Only Delayed orders (amber 20%, red 40% of the pipeline) and the Commercial pace (under 100% amber, under 50% red) are percentages. Every other flag counts items: orders, tickets, messages, quotes, reps, projects, tasks or risks. For example Stagnant orders is amber at 5 orders and red at 10 orders."],
];
QA.push(...ADD_QA);

// ---------------------------------------------------------------- write the workbook
const wb = XLSX.utils.book_new();
const cover = [["GIA Knowledge Workbook v1"], ["Globe Intelligent Agent: the widest agent, used in the Performance division sections."], [""],
  ["How this works"], ["Each sheet is one knowledge source. Upload one at a time on GIA's Knowledge page: Upload a sheet. First column is the title; keep every other column as 'Use'."],
  ["The 'Q and A' sheet goes in with 'Write questions and answers' (or is loaded by scripts/load-gia.mjs)."],
  ["Every source starts as a Draft. An Agent Creator reads it and approves it. Only approved sources are used."],
  ["The 'To confirm' sheet is a checklist for you. Do not upload it."], [""],
  ["Safety"], ["No client data, no personal names, no contact details, no prices. Add those only through the proper client-data path."]];
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cover), "Read me");
for (const [name, aoa] of Object.entries(SHEETS)) {
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = aoa[0].map((_, i) => ({ wch: Math.min(70, Math.max(14, ...aoa.map((r) => String(r[i] ?? "").length))) }));
  XLSX.utils.book_append_sheet(wb, ws, name);
}
const qa = XLSX.utils.aoa_to_sheet([["Question", "Approved answer"], ...QA]);
qa["!cols"] = [{ wch: 50 }, { wch: 110 }];
XLSX.utils.book_append_sheet(wb, qa, "Q and A");
XLSX.writeFile(wb, fileURLToPath(OUT));
fs.writeFileSync(new URL("../data/knowledge/gia-content.json", import.meta.url), JSON.stringify({ sheets: SHEETS, qa: QA, additions: ADD_QA }, null, 1));
console.log("Workbook written:", Object.keys(SHEETS).length + 2, "sheets;", cardRows.length, "saved questions listed;", QA.length, "Q&A.");
