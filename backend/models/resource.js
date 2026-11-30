import mongoose, { Schema } from "mongoose";

// A project-scoped resource uploaded by any project member. A resource is
// either a LINK (url) or an uploaded FILE stored in Mongo as base64 (fileData,
// kept select:false so it never bloats list queries — served on demand via the
// file endpoint). uploadedBy + timestamps drive the "Uploaded by X · <date>"
// attribution and the own-resource delete rule (see controller).
const resourceSchema = new Schema(
  {
    project: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    type: {
      type: String,
      enum: ["Document", "Image", "Video", "Link", "Other"],
      default: "Document",
    },
    // Link-based resources.
    url: { type: String, trim: true },
    // Uploaded-file resources (from the user's device).
    fileName: { type: String, trim: true },
    fileType: { type: String, trim: true }, // MIME type
    fileSize: { type: Number }, // bytes (original)
    fileData: { type: String, select: false }, // base64 payload
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const Resource = mongoose.model("Resource", resourceSchema);

export default Resource;
