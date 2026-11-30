// Dummy data seeder for the Onboarding (Activity Tracker) section — lets you
// exercise KPIs, filters, the 3 branch cards, breakdown, export and the change
// log without real data. Safe & idempotent: it clears its own dummy set
// (accountId starting "DM-") and resets the onboarding change log each run.
//
//   node scripts/dummy/seed-onboarding.mjs
//
import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "../../models/user.js";
import Onboarding from "../../models/onboarding.js";
import ActivityLog from "../../models/activity.js";

dotenv.config();
await mongoose.connect(process.env.MONGODB_URI);

// Attribute dummy records + log to a real admin so "By" shows a name.
const admin = await User.findOne({ role: { $in: ["superadmin", "admin"] } }).select("_id name");
const by = admin?._id;

// Reset previous dummy set + onboarding change log.
await Onboarding.deleteMany({ accountId: /^DM-/ });
await ActivityLog.deleteMany({ resourceType: "Onboarding" });

const REPS = [
  "Chantelle Linford", "Nadine Winterbach", "Carmen Furstenburg", "John Botha",
  "Phil Cronje", "Eugene v d Walt", "Lauren Cornelius", "Jason Myburgh",
];
const TYPES = ["Reseller", "Business Partner", "Enterprise", "Direct", "Other"];
const MONTHS = ["Jan 2026", "Feb 2026", "Mar 2026", "April 2026", "May 2026", "Jun 2026", "Jul 2026"];
const YN = ["Yes", "No", "Pending"];

const DUMMY = [
  // ICT North
  ["Skyline Connect", "ICT North", "Active", 0, 68000],
  ["Northgate Telecoms", "ICT North", "New", 1, 24000],
  ["Aurora Fibre", "ICT North", "Active", 2, 152000],
  ["Peak Networks", "ICT North", "Inactive", 3, 0],
  ["Summit ISP", "ICT North", "New", 4, 41000],
  // ICT South
  ["Coastal Comms", "ICT South", "Active", 5, 98000],
  ["Southbay Fibre", "ICT South", "Suspended", 6, 12000],
  ["Harbour Connect", "ICT South", "Active", 7, 210000],
  ["Cape Link", "ICT South", "New", 0, 33000],
  ["Marine Networks", "ICT South", "Inactive", 1, 0],
  // Enterprise
  ["Vantage Holdings", "Enterprise", "Active", 2, 540000],
  ["Meridian Group", "Enterprise", "New", 3, 320000],
  ["Apex Industries", "Enterprise", "Active", 4, 780000],
  ["Zenith Corp", "Enterprise", "Suspended", 5, 95000],
];

let n = 1;
const created = [];
for (const [name, branch, status, i, total] of DUMMY) {
  const doc = await Onboarding.create({
    name,
    accountId: `DM-${String(n).padStart(4, "0")}`,
    type: TYPES[n % TYPES.length],
    branch,
    status,
    salesRep: REPS[i % REPS.length],
    monthTab: MONTHS[n % MONTHS.length],
    activeDate: new Date(2026, (n % 7) + 1, (n % 27) + 1),
    totalValue: total,
    numClients: (n % 5) + 1,
    mra: YN[n % 3], nrc: YN[(n + 1) % 3], nda: YN[(n + 2) % 3],
    sla: ["Standard", "Premium", "Enterprise"][n % 3],
    notes: "Dummy record for testing.",
    createdBy: by,
  });
  created.push(doc);
  n++;
}

// A few change-log entries so Recent Activity has content.
if (by) {
  for (const doc of created.slice(0, 6)) {
    await ActivityLog.create({
      user: by,
      action: "created_onboarding",
      resourceType: "Onboarding",
      resourceId: doc._id,
      details: { action: "Added", subject: doc.name, branch: doc.branch, description: `added ${doc.name} on ${doc.branch}` },
    });
  }
  await ActivityLog.create({
    user: by,
    action: "updated_onboarding",
    resourceType: "Onboarding",
    resourceId: created[0]._id,
    details: { action: "Updated", subject: created[0].name, branch: created[0].branch, description: `updated ${created[0].name}` },
  });
}

console.log(`SEEDED ${created.length} dummy onboardings (attributed to ${admin?.name || "no admin found"})`);
await mongoose.disconnect();
