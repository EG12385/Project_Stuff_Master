import mongoose, { Schema } from "mongoose";

// Product Wheel (Tools section): one document per wheel category, with its
// products nested inside. `slug` is the stable, url-safe id used in links and
// in "related products" / "customer need" references (sent to the app as `id`).
const productSchema = new Schema(
  {
    slug: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    what: { type: String, default: "", trim: true },
    offer: { type: String, default: "", trim: true },
    ideal: [{ type: String, trim: true }],
    benefits: [{ type: String, trim: true }],
    opp: { type: String, default: "", trim: true },
    tech: [{ type: String, trim: true }],
    help: { type: String, default: "", trim: true },
    // Either a product slug, or { segment: <category slug>, label }
    related: [{ type: Schema.Types.Mixed }],
    promo: { type: String, trim: true },
    reseller: { type: Boolean, default: false },
    verify: { type: Boolean, default: false },
    ask: [{ type: String, trim: true }],
    say: { type: String, trim: true },
    label: [{ type: String, trim: true }],
  },
  { _id: false }
);

const productCategorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    order: { type: Number, default: 0 },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, default: "", trim: true },
    wheel: [{ type: String, trim: true }], // 1–2 lines of text on the wheel slice
    icon: { type: String, required: true },
    color: { type: String, required: true }, // theme slot, e.g. "--c0"
    products: [productSchema],
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, collection: "tools_product_categories" }
);

const ProductCategory = mongoose.model("ProductCategory", productCategorySchema);

export default ProductCategory;
