import mongoose, { Schema } from "mongoose";

// Solutions Architect (Tools section): a log of what people ask and download, so the
// people who look after the scenarios can see who asked what and when, and spot topics
// that are asked about often (training needs). Collection: tools_solution_requests.
// No customer details are stored; the question text is whatever the person typed.
const solutionRequestSchema = new Schema(
  {
    scenarioSlug: { type: String, required: true, index: true },
    scenarioTitle: { type: String, default: "" }, // snapshot, in case the scenario is renamed or removed later
    type: { type: String, enum: ["ask", "download"], required: true }, // ask = question + draft email; download = PDF downloaded again
    question: { type: String, default: "" },
    askedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    askedByName: { type: String, default: "" }, // snapshot of the name at the time
    // Demo entries (scripts/demo-solution-log.mjs) show how flagging works. They appear in the log but are
    // never counted in the permanent monthly archive.
    demo: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "tools_solution_requests" }
);
solutionRequestSchema.index({ createdAt: -1 });

const SolutionRequest = mongoose.model("SolutionRequest", solutionRequestSchema);

export default SolutionRequest;
