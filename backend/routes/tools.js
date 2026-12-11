import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { requireRole } from "../middleware/role-middleware.js";
import {
  getProductWheel,
  updateProductCategory,
  updateProductSettings,
} from "../controllers/tools-product-wheel.js";
import { postFeedback, getFeedback, getChanges, addChange, deleteChange, exportCsv, getAgents, suggestAgent, getModels, createAgent, updateAgent } from "../controllers/tools-agents.js";
import { AGENT_COLORS, AGENT_ICONS } from "../libs/agent-palette.js";
import { STATUS_KEYS } from "../agents/07-agent-config.js";
import { askAgent, getRuns } from "../controllers/tools-agent-chat.js";
import { getSwot, addSwotNote, deleteSwotNote } from "../controllers/tools-agent-swot.js";
import { getKnowledge, getKnowledgeOne, addKnowledge, updateKnowledge, refreshKnowledge, deleteKnowledge } from "../controllers/tools-agent-knowledge.js";
import { getScenarios, createScenario, updateScenario, deleteScenario, logRequest, getRequests } from "../controllers/tools-solutions-architect.js";

const router = express.Router();

// Tools are for staff. Clients are refused here; whether someone may EDIT a
// tool is decided inside the controller (admin tier or the tool's editor grant).
const staff = [authMiddleware, requireRole("superadmin", "admin", "user")];

const text = (max) => z.string().max(max);
const list = (itemMax, maxItems) => z.array(text(itemMax)).max(maxItems);
// Anything that becomes a link must be a normal web address (blocks javascript: links).
const webUrl = z.string().max(300).refine((v) => v === "" || /^https?:\/\//i.test(v), "Must start with http:// or https://");
const emailish = z.string().max(200).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Not a valid email address");
const slug = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,39}$/, "Use lower-case letters, numbers, - or _");

const productBody = z
  .object({
    id: slug,
    name: text(120).min(1),
    what: text(300),
    offer: text(2500),
    ideal: list(160, 30),
    benefits: list(300, 30),
    opp: text(1500),
    tech: list(300, 40).optional(),
    help: text(600),
    related: z.array(z.union([slug, z.object({ segment: slug, label: text(120) }).strict()])).max(20).optional(),
    promo: text(60).optional(),
    reseller: z.boolean().optional(),
    verify: z.boolean().optional(),
    ask: list(300, 6).optional(),
    say: text(400).optional(),
    label: list(40, 3).optional(),
  })
  .strict();

router.get("/product-wheel", ...staff, getProductWheel);

router.put(
  "/product-wheel/categories/:slug",
  ...staff,
  validateRequest({
    params: z.object({ slug }),
    body: z
      .object({
        name: text(80).min(1),
        tagline: text(200),
        wheel: list(30, 3).min(1),
        products: z.array(productBody).min(1).max(30),
      })
      .strict(),
  }),
  updateProductCategory
);

router.put(
  "/product-wheel/settings",
  ...staff,
  validateRequest({
    body: z
      .object({
        needs: z.array(z.object({ label: text(120).min(1), ids: z.array(slug).max(10) }).strict()).max(20),
        contact: z
          .object({
            phoneLocal: text(40),
            phoneIntl: text(40),
            email: emailish,
            ticket: webUrl,
            site: webUrl,
            crm: z
              .object({
                first: text(60),
                name: text(100),
                role: text(80),
                initials: text(4),
                office: text(40),
                mobile: text(40),
                email: emailish,
                sendTo: emailish.optional(),
                web: webUrl,
                webLabel: text(80),
              })
              .strict(),
          })
          .strict(),
      })
      .strict(),
  }),
  updateProductSettings
);

/* ---------------- Solutions Architect ---------------- */
const productRef = z.object({ productId: slug, why: text(500) }).strict();
const scenarioBody = z
  .object({
    title: text(120).min(1),
    customerType: text(160),
    situation: text(600),
    profile: text(500),
    needChips: list(120, 6),
    questionsToAsk: list(300, 12),
    core: z.array(productRef).max(8),
    optional: z.array(productRef).max(10),
    checkBeforeQuoting: list(400, 12),
    talkingPoints: list(400, 8),
    watchOuts: list(400, 8),
    confirmWithProfessionalServices: list(400, 8),
    status: z.enum(["under_review", "approved"]),
    expertAdvice: text(2000),
  })
  .strict();

router.get("/solutions-architect/scenarios", ...staff, getScenarios);
router.post("/solutions-architect/scenarios", ...staff, validateRequest({ body: scenarioBody }), createScenario);
router.put("/solutions-architect/scenarios/:slug", ...staff, validateRequest({ params: z.object({ slug }), body: scenarioBody }), updateScenario);
router.post(
  "/solutions-architect/requests",
  ...staff,
  validateRequest({ body: z.object({ scenarioId: slug, type: z.enum(["ask", "download"]), question: text(1500).optional() }).strict() }),
  logRequest
);
router.get("/solutions-architect/requests", ...staff, getRequests);
const agentBody = z.object({
  name: text(40).trim().min(1),
  role: text(60),
  colorId: z.enum(AGENT_COLORS),
  tiles: z.array(z.enum(AGENT_ICONS)).length(4),
  trained: text(300),
  knowledge: list(60, 6),
  limitation: text(300),
  useWhen: text(200),
  buttonLabel: text(40).optional(),
  greeting: text(200).optional(),
  checkLine: text(300).optional(),
  hidden: z.boolean().optional(),
  // the agent builder (all optional, so older screens keep working)
  prompt: z.object({
    role: text(1500),
    knows: text(1500),
    neverDo: list(300, 12),
    howTo: list(300, 12),
    examples: z.array(z.object({ question: text(300), answer: text(800), sources: text(200), handoff: z.boolean() }).strict()).max(6),
  }).strict().optional(),
  model: text(80).regex(/^(|[a-z]+:[A-Za-z0-9._:/-]+)$/).optional(),
  tier: z.enum(["fast", "smart"]).optional(),
  sensitive: z.boolean().optional(),
  webReview: z.boolean().optional(),
  published: z.boolean().optional(),
  status: z.enum(STATUS_KEYS).optional(),
  statusNote: text(120).optional(),
  retiredReason: text(300).optional(),
}).strict();
router.get("/agents/models", ...staff, getModels);
/* The knowledge base of one agent: Q&A, uploaded sheets and web pages. Draft until an Agent Creator approves. */
const knowledgeBody = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("qa"), name: text(80).trim().min(1), qa: z.array(z.object({ question: text(400), answer: text(1200), sources: text(200).optional() }).strict()).max(500) }).strict(),
  z.object({
    kind: z.literal("table"), name: text(80).trim().min(1), fileName: text(120).optional(), clientData: z.boolean().optional(), purpose: z.enum(["knowledge", "pairs", "names"]).optional(),
    headers: z.array(z.unknown()).max(60), rows: z.array(z.array(z.unknown()).max(60)).max(6000),
    mapping: z.record(z.string().max(120), z.enum(["use", "key", "title", "skip", "has", "missing", "suggest", "why", "code", "name"])),
  }).strict(),
  z.object({ kind: z.literal("link"), name: text(80).trim().min(1), url: text(400) }).strict(),
]);
const knowledgeParams = z.object({ slug });
const knowledgeId = z.object({ slug, id: z.string().regex(/^[a-f0-9]{24}$/) });
router.get("/agents/:slug/knowledge", ...staff, validateRequest({ params: knowledgeParams }), getKnowledge);
router.get("/agents/:slug/knowledge/:id", ...staff, validateRequest({ params: knowledgeId }), getKnowledgeOne);
router.post("/agents/:slug/knowledge", ...staff, validateRequest({ params: knowledgeParams, body: knowledgeBody }), addKnowledge);
router.put("/agents/:slug/knowledge/:id", ...staff, validateRequest({ params: knowledgeId, body: z.object({
  name: text(80).trim().min(1).optional(), status: z.enum(["draft", "approved"]).optional(),
  rows: z.array(z.array(z.string().max(1000)).max(30)).max(5000).optional(), text: text(200000).optional(),
  qa: z.array(z.object({ question: text(400), answer: text(1200), sources: text(200).optional() }).strict()).max(500).optional(),
}).strict() }), updateKnowledge);
router.post("/agents/:slug/knowledge/:id/refresh", ...staff, validateRequest({ params: knowledgeId }), refreshKnowledge);
router.delete("/agents/:slug/knowledge/:id", ...staff, validateRequest({ params: knowledgeId }), deleteKnowledge);
router.get("/agents", ...staff, getAgents);
router.post("/agents/suggest", ...staff, validateRequest({ body: z.object({ need: text(600) }).strict() }), suggestAgent);
router.post("/agents", ...staff, validateRequest({ body: agentBody }), createAgent);
router.put("/agents/:slug", ...staff, validateRequest({ params: z.object({ slug }), body: agentBody }), updateAgent);
/* ---------------- Globe Intelligent Agents: ratings ---------------- */
router.post(
  "/agents/feedback",
  ...staff,
  validateRequest({ body: z.object({ agentId: slug, path: z.string().regex(/^[a-z0-9-]{0,40}$/).optional(), rating: z.number().int().min(1).max(5), comment: text(500).optional(), source: z.enum(["sample", "live"]).optional() }).strict() }),
  postFeedback
);
/* Asking a live agent a question, and the audit log of those questions. */
router.post("/agents/:slug/ask", ...staff, validateRequest({ params: z.object({ slug }), body: z.object({ question: text(2000) }).strict() }), askAgent);
router.get("/agents/runs", ...staff, getRuns);
/* The Agent SWOT: facts from the data plus notes people add. agentId is an agent's slug, or "all". */
router.get("/agents/swot", ...staff, getSwot);
router.post("/agents/swot/:agentId", ...staff, validateRequest({ params: z.object({ agentId: slug }), body: z.object({ quadrant: z.enum(["S", "W", "O", "T"]), text: text(300).trim().min(1) }).strict() }), addSwotNote);
router.delete("/agents/swot/:agentId/:id", ...staff, validateRequest({ params: z.object({ agentId: slug, id: z.string().regex(/^[a-f0-9]{24}$/) }) }), deleteSwotNote);
router.get("/agents/feedback", ...staff, getFeedback);

router.get("/agents/export", ...staff, validateRequest({ query: z.object({ type: z.enum(["ratings", "summary", "changes"]) }) }), exportCsv);
router.get("/agents/changes", ...staff, getChanges);
router.post(
  "/agents/changes",
  ...staff,
  validateRequest({
    body: z.object({
      agentId: slug,
      path: z.string().regex(/^[a-z0-9-]{0,40}$/).optional(),
      kind: z.enum(["wording", "flow", "products", "look", "knowledge", "other"]).optional(),
      title: text(120).min(1),
      details: text(1000).optional(),
      changedAt: z.string().max(40).optional(),
    }).strict(),
  }),
  addChange
);
router.delete("/agents/changes/:id", ...staff, validateRequest({ params: z.object({ id: z.string().regex(/^[a-f0-9]{24}$/) }) }), deleteChange);

router.delete("/solutions-architect/scenarios/:slug", ...staff, validateRequest({ params: z.object({ slug }) }), deleteScenario);

export default router;
