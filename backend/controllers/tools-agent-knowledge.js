import Agent from "../models/tools-agent.js";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import AgentChange from "../models/tools-agent-change.js";
import { hasSpecial } from "../libs/special-permissions.js";
import { allowedHosts, buildTable, cleanQa, fetchPage, hashText, LIMITS, previewOf, scanSource, sourceItems } from "../agents/09-knowledge.js";

// The knowledge base of an agent. Only Agent Creators (permission "agents:manage"; admins hold it automatically) may
// read or change it, and they are also the ones who approve: a source is Draft until one of them approves it.

const noAccess = (res) => res.status(403).json({ message: "Only people with Agent Creator access can use the knowledge base" });

const toApi = (s) => ({
  id: String(s._id), kind: s.kind, name: s.name, status: s.status, fileName: s.fileName || "", clientData: !!s.clientData, purpose: s.purpose || "knowledge",
  columns: s.columns || [], rowCount: (s.rows || []).length, qaCount: (s.qa || []).length, textChars: (s.text || "").length,
  itemCount: sourceItems(s).length,
  url: s.url || "", fetchedAt: s.fetchedAt || null, changedSinceApproved: !!s.changedSinceApproved,
  flags: s.flags || [], approvedBy: s.approvedBy || "", approvedAt: s.approvedAt || null,
  createdByName: s.createdByName || "", updatedAt: s.updatedAt, createdAt: s.createdAt,
  preview: previewOf(s),
});

// The change log gets a line whenever knowledge goes live or is taken away, so ratings before and after can be compared.
const logChange = (agentId, user, title, details = "") =>
  AgentChange.create({ agentId, kind: "knowledge", title, details, changedAt: new Date(), createdBy: user._id, createdByName: user.name || "" }).catch(() => {});

const getKnowledge = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return noAccess(res);
    const agent = await Agent.findOne({ slug: req.params.slug }).lean();
    if (!agent) return res.status(404).json({ message: "Agent not found" });
    const sources = await AgentKnowledge.find({ agent: agent.slug }).sort({ createdAt: -1 }).lean();
    res.status(200).json({
      agent: { id: agent.slug, name: agent.name, sensitive: !!agent.sensitive },
      allowedHosts: allowedHosts(), limits: LIMITS,
      sources: sources.map(toApi),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// One source in full (every row, the whole page text, every question) so an Agent Creator can read and edit it.
const getKnowledgeOne = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return noAccess(res);
    const s = await AgentKnowledge.findOne({ _id: req.params.id, agent: req.params.slug }).lean();
    if (!s) return res.status(404).json({ message: "Knowledge source not found" });
    res.status(200).json({ ...toApi(s), columns: s.columns || [], rows: s.rows || [], qa: s.qa || [], text: s.text || "" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const addKnowledge = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return noAccess(res);
    const agent = await Agent.findOne({ slug: req.params.slug }).lean();
    if (!agent) return res.status(404).json({ message: "Agent not found" });
    const b = req.body;
    const base = { agent: agent.slug, kind: b.kind, name: b.name.trim(), status: "draft", createdBy: req.user._id, createdByName: req.user.name || "", updatedByName: req.user.name || "" };
    let doc;
    if (b.kind === "qa") {
      const qa = cleanQa(b.qa);
      if (!qa.length) return res.status(400).json({ message: "Add at least one question with its answer." });
      if (qa.length > LIMITS.qa) return res.status(400).json({ message: `At most ${LIMITS.qa} questions in one set.` });
      doc = { ...base, qa };
    } else if (b.kind === "table") {
      if (b.clientData && !agent.sensitive) {
        return res.status(400).json({ message: "Client data can only be given to an agent that is marked as reading client data. Tick that on the Model & data tab first, so it is limited to a local model." });
      }
      if (b.clientData && b.purpose && b.purpose !== "knowledge") return res.status(400).json({ message: "A sheet is either client data, add-on rules or product names, not more than one." });
      const t = buildTable({ headers: b.headers, rows: b.rows, mapping: b.mapping, clientData: !!b.clientData, purpose: b.purpose || "knowledge" });
      if (t.error) return res.status(400).json({ message: t.error });
      doc = { ...base, fileName: (b.fileName || "").slice(0, 120), columns: t.columns, rows: t.rows, clientData: !!b.clientData, purpose: b.purpose || "knowledge" };
    } else {
      let page;
      try { page = await fetchPage(b.url); } catch (e) { return res.status(400).json({ message: String(e.message || e) }); }
      doc = { ...base, url: page.url, text: page.text, textHash: hashText(page.text), fetchedAt: new Date() };
    }
    doc.flags = scanSource(doc);
    const saved = await AgentKnowledge.create(doc);
    res.status(201).json(toApi(saved.toObject()));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateKnowledge = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return noAccess(res);
    const s = await AgentKnowledge.findOne({ _id: req.params.id, agent: req.params.slug });
    if (!s) return res.status(404).json({ message: "Knowledge source not found" });
    const b = req.body;
    const wasApproved = s.status === "approved";
    if (b.name !== undefined) s.name = b.name.trim();
    if (b.qa !== undefined) {
      if (s.kind !== "qa") return res.status(400).json({ message: "Only question sets can be edited here" });
      const qa = cleanQa(b.qa);
      if (!qa.length) return res.status(400).json({ message: "Add at least one question with its answer." });
      s.qa = qa;
      s.status = "draft"; // changed wording needs approving again
      s.flags = scanSource(s.toObject());
    }
    // Edited rows of a sheet (same columns). Cleaned and size-checked exactly like an upload; changed content needs approving again.
    if (b.rows !== undefined) {
      if (s.kind !== "table") return res.status(400).json({ message: "Only sheets have rows" });
      const mapping = Object.fromEntries((s.columns || []).map((c) => [c.name, c.role]));
      const t = buildTable({ headers: (s.columns || []).map((c) => c.name), rows: b.rows, mapping, clientData: !!s.clientData, purpose: s.purpose || "knowledge" });
      if (t.error) return res.status(400).json({ message: t.error });
      s.rows = t.rows; s.markModified("rows");
      s.status = "draft"; s.flags = scanSource(s.toObject());
    }
    if (b.text !== undefined) {
      if (s.kind !== "link") return res.status(400).json({ message: "Only web pages have page text" });
      const text = String(b.text).replace(/\r/g, "").trim().slice(0, LIMITS.textChars);
      if (!text) return res.status(400).json({ message: "The page text cannot be empty." });
      s.text = text; s.textHash = hashText(text);
      s.status = "draft"; s.flags = scanSource(s.toObject());
    }
    if (b.status === "approved" && s.status !== "approved") {
      const flags = scanSource(s.toObject());
      s.flags = flags;
      if (flags.length) return res.status(400).json({ message: `This source contains text that looks like instructions to the agent (${flags[0].where}). Remove it and add the source again before approving.` });
      if (s.clientData) {
        const agent = await Agent.findOne({ slug: s.agent }).lean();
        if (!agent?.sensitive) return res.status(400).json({ message: "Client data can only be approved for an agent that is marked as reading client data." });
      }
      s.status = "approved"; s.approvedBy = req.user.name || ""; s.approvedAt = new Date(); s.changedSinceApproved = false;
    } else if (b.status === "draft") {
      s.status = "draft";
    }
    s.updatedByName = req.user.name || "";
    await s.save();
    if (s.status === "approved" && !wasApproved) await logChange(s.agent, req.user, `Knowledge approved: ${s.name}`, `${s.kind === "qa" ? "Questions and answers" : s.kind === "table" ? "Sheet" : "Web page"}, ${sourceItems(s.toObject()).length || s.rows.length} items.`);
    if (s.status === "draft" && wasApproved) await logChange(s.agent, req.user, `Knowledge taken out of use: ${s.name}`, b.rows !== undefined || b.text !== undefined || b.qa !== undefined ? "Edited, so it is back to Draft and needs approving again." : "Back to Draft.");
    res.status(200).json(toApi(s.toObject()));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Copy a web page again. If it changed, the source goes back to Draft and is marked, so nobody is surprised.
const refreshKnowledge = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return noAccess(res);
    const s = await AgentKnowledge.findOne({ _id: req.params.id, agent: req.params.slug });
    if (!s || s.kind !== "link") return res.status(404).json({ message: "Web page source not found" });
    let page;
    try { page = await fetchPage(s.url); } catch (e) { return res.status(400).json({ message: String(e.message || e) }); }
    const hash = hashText(page.text);
    const changed = hash !== s.textHash;
    s.fetchedAt = new Date();
    if (changed) {
      const wasApproved = s.status === "approved";
      s.text = page.text; s.textHash = hash; s.flags = scanSource(s.toObject());
      if (wasApproved) { s.status = "draft"; s.changedSinceApproved = true; }
    }
    s.updatedByName = req.user.name || "";
    await s.save();
    res.status(200).json({ ...toApi(s.toObject()), changed });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteKnowledge = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return noAccess(res);
    const s = await AgentKnowledge.findOneAndDelete({ _id: req.params.id, agent: req.params.slug });
    if (!s) return res.status(404).json({ message: "Knowledge source not found" });
    if (s.status === "approved") await logChange(s.agent, req.user, `Knowledge removed: ${s.name}`, "A source that was in use was deleted.");
    res.status(200).json({ id: String(s._id) });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getKnowledge, getKnowledgeOne, addKnowledge, updateKnowledge, refreshKnowledge, deleteKnowledge };
