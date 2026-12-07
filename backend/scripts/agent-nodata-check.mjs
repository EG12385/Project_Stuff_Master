// Stella-style agent whose client sheet is still Draft: the rep is told the data is waiting for approval.
import "dotenv/config";
import mongoose from "mongoose";
import { askAgent } from "../controllers/tools-agent-chat.js";
await mongoose.connect(process.env.MONGODB_URI);
let out; const res = { status: () => res, json: (b) => { out = b; return b; } };
await askAgent({ params: { slug: "stella" }, body: { question: "I3CN001 how can we improve this service?" }, user: { _id: new mongoose.Types.ObjectId(), name: "Check", role: "user", specialPermissions: { "agents:manage": true } } }, res);
console.log(out.outcome, "|", out.message);
await mongoose.disconnect();
