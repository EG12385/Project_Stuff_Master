import mongoose, { Schema } from "mongoose";

// A message in the (single, org-wide) EXCO Team Chat. Any signed-in user posts;
// the author or an admin can delete. Basic version — to be elaborated later.
const MESSAGE_TAGS = [
  "General", "Support", "Finance", "Operations", "Commercial",
  "Enterprise", "Procurement", "Connectivity", "Projects",
];

const excoMessageSchema = new Schema(
  {
    sender: { type: Schema.Types.ObjectId, ref: "User" },
    text: { type: String, required: true, trim: true },
    tag: { type: String, enum: MESSAGE_TAGS, default: "General" },
  },
  { timestamps: true }
);

const ExcoMessage = mongoose.model("ExcoMessage", excoMessageSchema);

export { MESSAGE_TAGS };
export default ExcoMessage;
