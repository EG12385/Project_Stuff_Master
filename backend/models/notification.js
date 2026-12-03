import mongoose, { Schema } from "mongoose";

// The bell in the top menu: anything addressed to one signed-in user (an update, a task, a reminder, a note).
// Created by libs/notify.js. Collection: notifications.
const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind: { type: String, enum: ["update", "task", "reminder", "note", "vetting", "access"], default: "update" },
    title: { type: String, required: true, trim: true },
    body: { type: String, default: "" },
    link: { type: String, default: "" }, // app path the notification opens, e.g. /vetting/<id>
    fromName: { type: String, default: "" }, // who or what caused it
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "notifications" }
);
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, readAt: 1 });

export default mongoose.model("Notification", notificationSchema);
