import SolutionScenario from "../models/tools-solution-scenario.js";
import ProductCategory from "../models/tools-product-category.js";
import { hasSpecial } from "../libs/special-permissions.js";

// Whoever looks after this tool: admin tier, or the Special Permission
// "solutionsarchitect:manage" granted by a Super Admin in Members.
const MANAGE_KEY = "solutionsarchitect:manage";
const canManage = (user) => hasSpecial(user, MANAGE_KEY);

const toApi = (s) => ({
  id: s.slug,
  title: s.title,
  customerType: s.customerType,
  situation: s.situation,
  profile: s.profile,
  needChips: [...(s.needChips || [])],
  questionsToAsk: [...(s.questionsToAsk || [])],
  core: (s.core || []).map((r) => ({ productId: r.productId, why: r.why })),
  optional: (s.optional || []).map((r) => ({ productId: r.productId, why: r.why })),
  checkBeforeQuoting: [...(s.checkBeforeQuoting || [])],
  talkingPoints: [...(s.talkingPoints || [])],
  watchOuts: [...(s.watchOuts || [])],
  confirmWithProfessionalServices: [...(s.confirmWithProfessionalServices || [])],
  status: s.status,
  expertAdvice: s.expertAdvice || "",
  updatedAt: s.updatedAt,
  updatedBy: s.updatedBy?.name || null,
});

const slugify = (t) =>
  t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "scenario";

// Every product a scenario recommends must exist in the Product Wheel.
const unknownProducts = async (body) => {
  const wanted = [...body.core, ...body.optional].map((r) => r.productId);
  if (!wanted.length) return [];
  const cats = await ProductCategory.find({}, "products.slug");
  const known = new Set(cats.flatMap((c) => c.products.map((p) => p.slug)));
  return [...new Set(wanted.filter((id) => !known.has(id)))];
};

const getScenarios = async (req, res) => {
  try {
    const list = await SolutionScenario.find().sort({ order: 1, createdAt: 1 }).populate("updatedBy", "name");
    const stamps = list.map((s) => ({ at: s.updatedAt, by: s.updatedBy?.name || null })).sort((a, b) => new Date(b.at) - new Date(a.at));
    res.status(200).json({
      scenarios: list.map(toApi),
      lastUpdated: stamps[0] || null,
      permissions: { canEdit: canManage(req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createScenario = async (req, res) => {
  try {
    if (!canManage(req.user)) return res.status(403).json({ message: "You do not have permission to edit the Solutions Architect" });
    const bad = await unknownProducts(req.body);
    if (bad.length) return res.status(400).json({ message: `Unknown product: ${bad.join(", ")}` });

    let slug = slugify(req.body.title), n = 2;
    const base = slug;
    while (await SolutionScenario.exists({ slug })) slug = `${base}-${n++}`;
    const last = await SolutionScenario.findOne().sort({ order: -1 });

    const doc = await SolutionScenario.create({ ...req.body, slug, order: (last?.order ?? -1) + 1, updatedBy: req.user._id });
    await doc.populate("updatedBy", "name");
    res.status(201).json(toApi(doc));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateScenario = async (req, res) => {
  try {
    if (!canManage(req.user)) return res.status(403).json({ message: "You do not have permission to edit the Solutions Architect" });
    const doc = await SolutionScenario.findOne({ slug: req.params.slug });
    if (!doc) return res.status(404).json({ message: "Scenario not found" });
    const bad = await unknownProducts(req.body);
    if (bad.length) return res.status(400).json({ message: `Unknown product: ${bad.join(", ")}` });

    doc.set({ ...req.body, updatedBy: req.user._id });
    await doc.save();
    await doc.populate("updatedBy", "name");
    res.status(200).json(toApi(doc));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteScenario = async (req, res) => {
  try {
    if (!canManage(req.user)) return res.status(403).json({ message: "You do not have permission to edit the Solutions Architect" });
    const gone = await SolutionScenario.findOneAndDelete({ slug: req.params.slug });
    if (!gone) return res.status(404).json({ message: "Scenario not found" });
    res.status(200).json({ id: gone.slug });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getScenarios, createScenario, updateScenario, deleteScenario };
