import mongoose, { Schema } from "mongoose";

// Product Wheel (Tools section): the "start from a customer need" chips and the
// contact details shown on the wheel. One document only (key = "product-wheel").
const productSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "product-wheel" },
    needs: [
      {
        _id: false,
        label: { type: String, required: true, trim: true },
        ids: [{ type: String, trim: true }], // product slugs
      },
    ],
    contact: {
      phoneLocal: { type: String, default: "" },
      phoneIntl: { type: String, default: "" },
      email: { type: String, default: "" },
      ticket: { type: String, default: "" },
      site: { type: String, default: "" },
      crm: {
        first: { type: String, default: "" },
        name: { type: String, default: "" },
        role: { type: String, default: "" },
        initials: { type: String, default: "" },
        office: { type: String, default: "" },
        mobile: { type: String, default: "" },
        email: { type: String, default: "" }, // address shown on screen
        sendTo: { type: String, default: "" }, // where emails really go (testing); empty = use the shown address
        web: { type: String, default: "" },
        webLabel: { type: String, default: "" },
      },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, collection: "tools_product_settings" }
);

const ProductSettings = mongoose.model("ProductSettings", productSettingsSchema);

export default ProductSettings;
