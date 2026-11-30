// Loads the Product Wheel content (taken from the published ictglobe-product-wheel.html)
// into MongoDB. Safe to run more than once: existing categories and settings are left
// alone unless you add --force, which replaces them with the seed file.
// Usage (from the backend folder):  node scripts/seed-product-wheel.mjs [--force]
import dotenv from "dotenv";
import mongoose from "mongoose";
import { readFileSync } from "node:fs";
import ProductCategory from "../models/tools-product-category.js";
import ProductSettings from "../models/tools-product-settings.js";

dotenv.config({ quiet: true });
const force = process.argv.includes("--force");
const seed = JSON.parse(readFileSync(new URL("../data/product-wheel.seed.json", import.meta.url), "utf8"));

await mongoose.connect(process.env.MONGODB_URI);

let created = 0, replaced = 0, kept = 0;
for (const [order, c] of seed.categories.entries()) {
  const doc = {
    slug: c.id, order, name: c.name, tagline: c.tagline, wheel: c.wheel, icon: c.icon, color: c.color,
    products: c.products.map((p) => ({
      slug: p.id, name: p.name, what: p.what, offer: p.offer, ideal: p.ideal, benefits: p.benefits,
      opp: p.opp, tech: p.tech || [], help: p.help, related: p.related || [],
      promo: p.promo, reseller: !!p.reseller, verify: !!p.verify,
      ask: p.ask || [], say: p.say, label: p.label || [],
    })),
  };
  const existing = await ProductCategory.findOne({ slug: c.id });
  if (existing && !force) { kept++; continue; }
  if (existing) { await ProductCategory.replaceOne({ slug: c.id }, doc); replaced++; }
  else { await ProductCategory.create(doc); created++; }
}

const hasSettings = await ProductSettings.exists({ key: "product-wheel" });
if (!hasSettings || force) {
  await ProductSettings.findOneAndUpdate(
    { key: "product-wheel" },
    { needs: seed.needs, contact: seed.contact },
    { upsert: true, setDefaultsOnInsert: true }
  );
  console.log(hasSettings ? "Settings replaced." : "Settings created.");
} else {
  console.log("Settings already exist, left alone.");
}

const total = await ProductCategory.countDocuments();
const products = (await ProductCategory.find()).reduce((n, c) => n + c.products.length, 0);
console.log(`Categories: ${created} created, ${replaced} replaced, ${kept} kept. Now in database: ${total} categories, ${products} products.`);
await mongoose.disconnect();
