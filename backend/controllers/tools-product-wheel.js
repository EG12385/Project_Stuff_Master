import ProductCategory from "../models/tools-product-category.js";
import ProductSettings from "../models/tools-product-settings.js";
import SolutionScenario from "../models/tools-solution-scenario.js";
import { wheelAccess } from "../libs/special-permissions.js";

const SETTINGS_KEY = "product-wheel";

// Editing is granted per person in Members > "Special Permission":
//   productwheel:all, productwheel:settings, productwheel:cat:<category>.
// Admin tier may edit everything. See libs/special-permissions.js.

// Documents use `slug`; the app (and the original wheel) call it `id`.
const toApiProduct = (p) => {
  const o = {
    id: p.slug, name: p.name, what: p.what, offer: p.offer,
    ideal: [...(p.ideal || [])], benefits: [...(p.benefits || [])], opp: p.opp,
    help: p.help, related: [...(p.related || [])],
  };
  if (p.tech?.length) o.tech = [...p.tech];
  if (p.promo) o.promo = p.promo;
  if (p.reseller) o.reseller = true;
  if (p.verify) o.verify = true;
  if (p.ask?.length) o.ask = [...p.ask];
  if (p.say) o.say = p.say;
  if (p.label?.length) o.label = [...p.label];
  return o;
};
const toApiCategory = (c) => ({
  id: c.slug, name: c.name, tagline: c.tagline, wheel: [...(c.wheel || [])],
  icon: c.icon, color: c.color, products: (c.products || []).map(toApiProduct),
});
const fromApiProduct = (p) => ({
  slug: p.id, name: p.name, what: p.what, offer: p.offer, ideal: p.ideal, benefits: p.benefits,
  opp: p.opp, tech: p.tech || [], help: p.help, related: p.related || [],
  promo: p.promo || undefined, reseller: !!p.reseller, verify: !!p.verify,
  ask: p.ask || [], say: p.say || undefined, label: p.label || [],
});

const getProductWheel = async (req, res) => {
  try {
    const [categories, settings] = await Promise.all([
      ProductCategory.find().sort({ order: 1 }).populate("updatedBy", "name"),
      ProductSettings.findOne({ key: SETTINGS_KEY }).populate("updatedBy", "name"),
    ]);

    // Most recent change across everything, for the "Last updated" line.
    const stamps = [...categories, settings]
      .filter((d) => d?.updatedAt)
      .map((d) => ({ at: d.updatedAt, by: d.updatedBy?.name || null }))
      .sort((a, b) => new Date(b.at) - new Date(a.at));

    const access = wheelAccess(req.user);
    const editableCategories = categories.filter((c) => access.category(c.slug)).map((c) => c.slug);

    res.status(200).json({
      categories: categories.map(toApiCategory),
      needs: (settings?.needs || []).map((n) => ({ label: n.label, ids: [...n.ids] })),
      contact: settings?.contact ? JSON.parse(JSON.stringify(settings.contact)) : null,
      lastUpdated: stamps[0] || null,
      permissions: {
        canEdit: editableCategories.length > 0 || access.settings,
        categories: editableCategories,
        settings: access.settings,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateProductCategory = async (req, res) => {
  try {
    if (!wheelAccess(req.user).category(req.params.slug)) {
      return res.status(403).json({ message: "You do not have permission to edit this category" });
    }
    const cat = await ProductCategory.findOne({ slug: req.params.slug });
    if (!cat) return res.status(404).json({ message: "Category not found" });

    const { name, tagline, wheel, products } = req.body;

    // A product id must be unique across the whole wheel, and within this category.
    const ids = products.map((p) => p.id);
    if (new Set(ids).size !== ids.length) {
      return res.status(400).json({ message: "Two products in this category share the same id" });
    }
    const clash = await ProductCategory.findOne({
      slug: { $ne: cat.slug },
      "products.slug": { $in: ids },
    });
    if (clash) {
      return res.status(400).json({ message: `A product id is already used in "${clash.name}"` });
    }

    const before = cat.products.map((p) => p.slug);
    cat.name = name;
    cat.tagline = tagline;
    cat.wheel = wheel;
    cat.products = products.map(fromApiProduct);
    cat.updatedBy = req.user._id;
    await cat.save();

    // A deleted product must not linger in "customer need" chips or in other
    // products' "sell it with" lists.
    const removed = before.filter((id) => !ids.includes(id));
    if (removed.length) {
      await ProductSettings.updateOne({ key: SETTINGS_KEY }, { $pull: { "needs.$[].ids": { $in: removed } } });
      await ProductCategory.updateMany({}, { $pull: { "products.$[].related": { $in: removed } } });
      // ...and from the Solutions Architect's recommended products.
      await SolutionScenario.updateMany({}, { $pull: { core: { productId: { $in: removed } }, optional: { productId: { $in: removed } } } });
    }

    await cat.populate("updatedBy", "name");
    res.status(200).json(toApiCategory(cat));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateProductSettings = async (req, res) => {
  try {
    if (!wheelAccess(req.user).settings) {
      return res.status(403).json({ message: "You do not have permission to edit customer needs and contact details" });
    }
    const { needs, contact } = req.body;
    const settings = await ProductSettings.findOneAndUpdate(
      { key: SETTINGS_KEY },
      { needs, contact, updatedBy: req.user._id },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.status(200).json({
      needs: settings.needs.map((n) => ({ label: n.label, ids: [...n.ids] })),
      contact: JSON.parse(JSON.stringify(settings.contact)),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getProductWheel, updateProductCategory, updateProductSettings };
