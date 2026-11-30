import mongoose, { Schema } from "mongoose";

// Solutions Architect (Tools section): one document per customer scenario with the
// suggested products, questions to ask and what to check. Collection:
// tools_solution_scenarios. Products are referenced by their Product Wheel slug.
const productRef = {
  _id: false,
  productId: { type: String, required: true, trim: true },
  why: { type: String, default: "" },
};

const solutionScenarioSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    order: { type: Number, default: 0 },
    title: { type: String, required: true, trim: true },
    customerType: { type: String, default: "" },
    situation: { type: String, default: "" },
    profile: { type: String, default: "" },
    needChips: [{ type: String }],
    questionsToAsk: [{ type: String }],
    core: [productRef],
    optional: [productRef],
    checkBeforeQuoting: [{ type: String }],
    talkingPoints: [{ type: String }],
    watchOuts: [{ type: String }],
    confirmWithProfessionalServices: [{ type: String }],
    // Expert advice stays open ("Under review") until ICTGlobe Professional Services signs a scenario off.
    status: { type: String, enum: ["under_review", "approved"], default: "under_review" },
    expertAdvice: { type: String, default: "" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, collection: "tools_solution_scenarios" }
);

const SolutionScenario = mongoose.model("SolutionScenario", solutionScenarioSchema);

export default SolutionScenario;
