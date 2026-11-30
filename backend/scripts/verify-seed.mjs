import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "../models/user.js";
import Task from "../models/task.js";
import Project from "../models/project.js";

dotenv.config();
await mongoose.connect(process.env.MONGODB_URI);

const email = "verify.tasks@example.local";
const hash = await bcrypt.hash("VerifyPass123!", 10);
await User.updateOne(
  { email },
  {
    $set: {
      name: "Verify Tasks",
      password: hash,
      role: "superadmin",
      isEmailVerified: true,
    },
  },
  { upsert: true }
);
console.log("seeded", email);

// find a project (via a task) with tasks to open
const t = await Task.findOne({}).select("_id project").lean();
if (t) {
  const p = await Project.findById(t.project).select("_id workspace title").lean();
  console.log("PROJECT", JSON.stringify(p));
  console.log("TASK", String(t._id));
}

await mongoose.disconnect();
