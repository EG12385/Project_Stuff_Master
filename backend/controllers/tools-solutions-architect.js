import SolutionScenario from "../models/tools-solution-scenario.js";
import SolutionRequest from "../models/tools-solution-request.js";
import SolutionRequestArchive from "../models/tools-solution-request-archive.js";
import { ALL, RETENTION_MONTHS, summarise, toRows } from "../jobs/solution-request-retention.js";
import { similarQuestions } from "../libs/similar-questions.js";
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

// ---- questions / downloads log -------------------------------------------------
// A scenario asked about this many times within WINDOW_DAYS is flagged "training suggested".
const WINDOW_DAYS = 30;
const TRAINING_THRESHOLD = 3;

// Anyone on staff can add an entry (it is written for them); only the people who look
// after the scenarios (and admin tier) can read the log.
const logRequest = async (req, res) => {
  try {
    const { scenarioId, type } = req.body;
    const question = (req.body.question || "").trim();
    if (type === "ask" && !question) return res.status(400).json({ message: "A question is required" });
    const scenario = await SolutionScenario.findOne({ slug: scenarioId }, "title");
    if (!scenario) return res.status(404).json({ message: "Scenario not found" });
    await SolutionRequest.create({
      scenarioSlug: scenarioId, scenarioTitle: scenario.title, type,
      question: type === "ask" ? question : "", askedBy: req.user._id, askedByName: req.user.name || "",
    });
    res.status(201).json({ ok: true });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getRequests = async (req, res) => {
  try {
    if (!canManage(req.user)) return res.status(403).json({ message: "You do not have permission to see the questions log" });
    const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const [entries, grouped, archive, rawForHistory, recentAsks] = await Promise.all([
      SolutionRequest.find().sort({ createdAt: -1 }).limit(300),
      SolutionRequest.aggregate([
        { $match: { type: "ask", createdAt: { $gte: since } } },
        { $group: { _id: "$scenarioSlug", title: { $last: "$scenarioTitle" }, asks: { $sum: 1 }, people: { $addToSet: "$askedBy" }, lastAskedAt: { $max: "$createdAt" } } },
        { $sort: { asks: -1, lastAskedAt: -1 } },
      ]),
      SolutionRequestArchive.find().lean(),
      SolutionRequest.find({}, "scenarioSlug scenarioTitle type askedBy createdAt").lean(),
      SolutionRequest.find({ type: "ask", createdAt: { $gte: since } }, "question askedBy scenarioTitle createdAt").lean(),
    ]);
    // Questions that keep coming up (same words, different people) in the last WINDOW_DAYS.
    const similar = similarQuestions(
      recentAsks.map((a) => ({ text: a.question, by: a.askedBy, scenarioTitle: a.scenarioTitle, at: a.createdAt })),
      { minQuestions: TRAINING_THRESHOLD, minPeople: 2 }
    );
    // Progress over time: the permanent monthly archive, plus months that still have raw entries
    // and no archive row yet (the current month). Counts only: no names or question text.
    const archived = new Set(archive.filter((r) => r.scenarioSlug === ALL).map((r) => r.month));
    const live = [...summarise(rawForHistory)].filter(([m]) => !archived.has(m)).flatMap(([m, b]) => toRows(m, b));
    const history = [...archive, ...live]
      .map((r) => ({ month: r.month, scenarioId: r.scenarioSlug, title: r.scenarioTitle, asks: r.asks, downloads: r.downloads, people: r.people }))
      .sort((a, b) => a.month.localeCompare(b.month));
    res.status(200).json({
      windowDays: WINDOW_DAYS,
      threshold: TRAINING_THRESHOLD,
      retentionMonths: RETENTION_MONTHS,
      similar,
      history,
      entries: entries.map((e) => ({
        id: e._id, scenarioId: e.scenarioSlug, scenarioTitle: e.scenarioTitle, type: e.type,
        question: e.question, askedBy: e.askedByName, at: e.createdAt, demo: !!e.demo,
      })),
      summary: grouped.map((g) => ({
        scenarioId: g._id, title: g.title, asks: g.asks, people: g.people.length,
        lastAskedAt: g.lastAskedAt, flagged: g.asks >= TRAINING_THRESHOLD,
      })),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getScenarios, createScenario, updateScenario, deleteScenario, logRequest, getRequests };
