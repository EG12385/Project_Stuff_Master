// Set the working role tiers:
//   estelle.gerber@ictglobe.com -> superadmin (also ensure verified so she can log in)
//   ictglobeprojects@gmail.com  -> admin  ("Project Manager" profile, admin-tier view)
// estelleg123@gmail.com is left as-is.
import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "../models/user.js";

dotenv.config();
await mongoose.connect(process.env.MONGODB_URI);
console.log("Mongo DB Connected");

const r1 = await User.updateOne(
  { email: "estelle.gerber@ictglobe.com" },
  { $set: { role: "superadmin", isEmailVerified: true } }
);
console.log("estelle.gerber@ictglobe.com -> superadmin:", r1.matchedCount ? "ok" : "NOT FOUND");

const r2 = await User.updateOne(
  { email: "ictglobeprojects@gmail.com" },
  { $set: { role: "admin" } }
);
console.log("ictglobeprojects@gmail.com -> admin:", r2.matchedCount ? "ok" : "NOT FOUND");

const all = await User.find({}, { email: 1, role: 1 }).lean();
console.log("all users:", all.map((u) => `${u.email}/${u.role}`));

await mongoose.disconnect();
