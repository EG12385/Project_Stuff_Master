import mongoose, { Schema } from "mongoose";

// A manual link from a billing account (BP, e.g. IEMI003) to its Ninja account, so the client page can show its voice billing. Ninja keeps its
// own account codes, so the automatic match (ECM001 = IECM001) only works for some accounts. Set by the CRM of the account, a division manager
// or an admin. Collection: client_voice_links.
const schema = new Schema(
  {
    account: { type: String, required: true, unique: true, uppercase: true, trim: true }, // billing account number
    ninjaAccount: { type: String, required: true, trim: true },
    ninjaName: { type: String, default: "" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedByName: { type: String, default: "" },
  },
  { timestamps: true, collection: "client_voice_links" }
);

export default mongoose.model("ClientVoiceLink", schema);
