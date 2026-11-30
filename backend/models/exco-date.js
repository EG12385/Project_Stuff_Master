import mongoose, { Schema } from "mongoose";

// A "Critical Upcoming Date" on the EXCO dashboard (e.g. next alignment session).
const excoDateSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    date: { type: Date },
    note: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const ExcoDate = mongoose.model("ExcoDate", excoDateSchema);

export default ExcoDate;
