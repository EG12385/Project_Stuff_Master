// End to end through the chat controller: an Agent Creator asks Stella about a NEW prospect (a link, no client ID), and a normal
// rep asks about a client that is not theirs. Uses the real database and the local model, and one real public website.
import "dotenv/config";
import mongoose from "mongoose";
import { askAgent } from "../controllers/tools-agent-chat.js";
await mongoose.connect(process.env.MONGODB_URI);
const ask = async (name, special, question) => {
  let out; const res = { status: () => res, json: (b) => { out = b; return b; } };
  await askAgent({ params: { slug: "stella" }, body: { question }, user: { _id: new mongoose.Types.ObjectId(), name, role: "user", specialPermissions: special } }, res);
  console.log(`\n[${name}] ${question}\n=> ${out.outcome}\n${out.message}`);
};
await ask("Some Rep", {}, "I3CT001 what could we suggest? https://ictglobe.com");
await ask("Some Rep", {}, "I3CT001 what could we suggest?");
await ask("Some Rep", {}, "What could we offer this prospect? https://ictglobe.com");
await mongoose.disconnect();
