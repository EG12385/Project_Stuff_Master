// One-off: promote the two owner accounts to the top "superadmin" tier.
// Usage: node scripts/promote-superadmin.mjs
import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "../models/user.js";

dotenv.config();

const EMAILS = ["ictglobeprojects@gmail.com", "estelleg123@gmail.com"];

await mongoose.connect(process.env.MONGODB_URI);
console.log("Mongo DB Connected");

for (const email of EMAILS) {
  const result = await User.updateOne({ email }, { $set: { role: "superadmin" } });
  if (result.matchedCount === 0) {
    console.log(`No user found for ${email}`);
  } else {
    console.log(`Updated ${email} -> role: superadmin`);
  }
}

await mongoose.disconnect();
console.log("Disconnected");
