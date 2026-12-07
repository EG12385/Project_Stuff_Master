import "dotenv/config";
import mongoose from "mongoose";
import Agent from "../models/tools-agent.js";
await mongoose.connect(process.env.MONGODB_URI);
const line = "If <knowledge> says something is NOT in this data (for example product names or dates), say plainly that you cannot tell that from the data. Never say that nothing is due or that there is nothing to review just because the data does not show it.";
const a = await Agent.findOne({ slug: "stella" }).lean();
if ((a.prompt.howTo || []).includes(line)) console.log("already there");
else { await Agent.updateOne({ slug: "stella" }, { $push: { "prompt.howTo": line } }); console.log("added"); }
await mongoose.disconnect();
