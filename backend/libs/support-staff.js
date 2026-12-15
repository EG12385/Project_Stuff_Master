// The Support staff list for the Channel Support and Direct Support pages (agreed with Estelle 2026-12-14, from her org chart and staff sheet).
// One place for who is in which division, section and role. The Metabase cards "SUP - Held in other desks", "SUP - Activity by period" and "SUP - Tasks open"
// carry the same Aluxium user ids in their SQL (data/metabase/SUP - ....sql): when this list changes, change them too.
//
// division: "Channel" (ICTGlobe Support, formerly) or "Direct" (Service Edge, now Direct Support). Not on the list: Carla Panayi and Adriaan Smith (left),
// Jean du Bois and Thabiso Moraba (deactivated in Aluxium). People may work tickets in the other division's desks: the page shows "belongs to", it never moves them.
// role codes: MG manager/head, LD lead, SC service controller, L1, L2, L3, GS general support, NOC, FS field services, ONB onboarding.

export const ROLES = {
  MG: "Manager", LD: "Lead", SC: "Service Controller", L1: "L1", L2: "L2", L3: "L3", GS: "General Support", NOC: "NOC", FS: "Field Services", ONB: "Onboarding",
};

// uid = the Aluxium user id; name = how Aluxium spells it (matched ignoring case and extra spaces); alt = other spellings seen on the staff sheet.
export const SUPPORT_STAFF = [
  // Channel Support
  { uid: 43, name: "Lucien Brink", division: "Channel", section: "Management", role: "MG", reportsTo: "" },
  { uid: 338, name: "Nkokgi Skosana", alt: ["Nkokgeleng Skosana", "Nkokgeleng Kunene"], division: "Channel", section: "Service Controllers", role: "SC", reportsTo: "Lucien Brink" },
  { uid: 335, name: "Pusetso Makgamatha", alt: ["Pusestso Makgamatha"], division: "Channel", section: "Service Controllers", role: "SC", reportsTo: "Lucien Brink" },
  { uid: 152, name: "Theuns Botha", alt: ["Theunis Botha"], division: "Channel", section: "Support", role: "L3", lead: true, reportsTo: "Lucien Brink" },
  { uid: 334, name: "Ompfa Matshusa", alt: ["Ompha Matshusa"], division: "Channel", section: "Support", role: "ONB", reportsTo: "Theuns Botha" },
  { uid: 340, name: "Joel Ngwepe", division: "Channel", section: "Support", role: "ONB", reportsTo: "Theuns Botha" },
  { uid: 295, name: "Jacques Coetzee", division: "Channel", section: "General Support", role: "GS", reportsTo: "Lucien Brink" },
  { uid: 415, name: "Bevon Bornman", division: "Channel", section: "General Support", role: "GS", reportsTo: "Lucien Brink" },
  { uid: 293, name: "Razzaak Johnson", alt: ["Abdur-Razzaak Johnson"], division: "Channel", section: "General Support", role: "GS", reportsTo: "Lucien Brink" },
  { uid: 453, name: "Jean Lambrechts", alt: ["Johannes Lambrechts"], division: "Channel", section: "General Support", role: "GS", reportsTo: "Lucien Brink" },
  { uid: 464, name: "Thobani Nzimande", division: "Channel", section: "General Support", role: "GS", reportsTo: "Lucien Brink" }, // new staff, placed here by Estelle "for now"
  { uid: 462, name: "Mukundi Kutama", division: "Channel", section: "General Support", role: "GS", reportsTo: "Lucien Brink" }, // new staff, placed here by Estelle "for now"
  { uid: 179, name: "Jacques Burger", division: "Channel", section: "NOC", role: "L3", reportsTo: "Lucien Brink" },
  { uid: 341, name: "Thuso Makgato", division: "Channel", section: "NOC", role: "NOC", reportsTo: "Lucien Brink" },
  { uid: 286, name: "Simon Tshehla", division: "Channel", section: "NOC", role: "NOC", reportsTo: "Lucien Brink" },
  // Direct Support
  { uid: 330, name: "Bennie Joubert", division: "Direct", section: "Management", role: "MG", reportsTo: "" },
  { uid: 357, name: "Ethan Schwab", division: "Direct", section: "Support", role: "LD", lead: true, note: "L1 and L2 support", reportsTo: "Bennie Joubert" },
  { uid: 438, name: "Zayia Brakni", division: "Direct", section: "Service Controllers", role: "SC", note: "L1; can also back up GSE", reportsTo: "Ethan Schwab" },
  { uid: 432, name: "Fortunate Mtsweni", alt: ["Forunte Mtsweni"], division: "Direct", section: "Service Controllers", role: "SC", note: "L1", reportsTo: "Ethan Schwab" },
  { uid: 436, name: "Dylan van Wyngaard", division: "Direct", section: "Support", role: "L2", note: "Business partners and enterprise", reportsTo: "Ethan Schwab" },
  { uid: 454, name: "Christi Venter", division: "Direct", section: "Support", role: "L2", note: "Business partners and enterprise", reportsTo: "Ethan Schwab" },
  { uid: 311, name: "Nolo Kunene", alt: ["Lehlohonolo Kunene"], division: "Direct", section: "Support", role: "L2", note: "Enterprise", reportsTo: "Ethan Schwab" },
  { uid: 313, name: "Quinten Tolmay", alt: ["Quintin Tolmay", "Quintin Tolmay"], division: "Direct", section: "Support", role: "LD", lead: true, note: "Leads Field Services", reportsTo: "Bennie Joubert" },
  { uid: 13, name: "Cephas Zvenyika", alt: ["Chephas Zvenyika"], division: "Direct", section: "Field Services", role: "FS", reportsTo: "Quinten Tolmay" },
  { uid: 352, name: "Cetric Malepe", division: "Direct", section: "Field Services", role: "FS", reportsTo: "Quinten Tolmay" },
  { uid: 24, name: "Johannes Mooka", division: "Direct", section: "Field Services", role: "FS", reportsTo: "Quinten Tolmay" },
];

const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();

export const staffByName = (name) => SUPPORT_STAFF.find((s) => norm(s.name) === norm(name) || (s.alt || []).some((a) => norm(a) === norm(name)));
export const staffOf = (division) => SUPPORT_STAFF.filter((s) => s.division === division);
export const idsOf = (division) => staffOf(division).map((s) => s.uid);
export const sectionsOf = (division) => [...new Set(staffOf(division).map((s) => s.section))];
