import mongoose, { Schema } from "mongoose";

// A Teams Chat message on a project. Any project member may post; categories
// let members flag task suggestions / risk concerns (which managers action).
const projectMessageSchema = new Schema(
  {
    project: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    sender: { type: Schema.Types.ObjectId, ref: "User" },
    text: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["General", "Task Suggestion", "Risk Awareness"],
      default: "General",
    },
  },
  { timestamps: true }
);

const ProjectMessage = mongoose.model("ProjectMessage", projectMessageSchema);

export default ProjectMessage;
