// Finds questions that keep coming up, so the team that looks after the Solutions Architect
// can see where training or a clearer knowledge base is needed. Plain keyword matching (no AI):
// a topic is a word, or a few words that travel together, found in several different people's
// questions. Deliberately simple and explainable: the log shows the words and the questions.

const STOP = new Set((
  "a about above after again against all also am an and any are aren't as at be because been before being below between both but by " +
  "can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had has have haven't having he her here hers him his how " +
  "i if in into is isn't it its itself just let me more most my myself no nor not now of off on once only or other our ours out over own same she should shouldn't so some such " +
  "than that the their theirs them then there these they this those through to too under until up very was wasn't we were weren't what when where which while who whom why will with won't would you your yours " +
  // words that appear in almost every question here and say nothing about the topic
  "customer customers client clients staff need needs needed want wants work works working use used using help please question questions scenario ask asked asking " +
  "get got give make sure still fit fits right good best option options solution solutions product products service services business company office people person team " +
  "know tell thanks thank think look looking like also any one two three four five six seven eight nine ten many much new old"
).split(/\s+/));

const stem = (w) => {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
};

export function tokens(text) {
  const out = new Set();
  for (const raw of String(text || "").toLowerCase().split(/[^a-z0-9]+/)) {
    if (raw.length < 3 || STOP.has(raw)) continue;
    const t = stem(raw);
    if (t.length >= 3 && !STOP.has(t) && !/^\d+$/.test(t)) out.add(t);
  }
  return out;
}

const jaccard = (a, b) => {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter || 1);
};

/**
 * asks: [{ text, by, scenarioTitle, at }] (recent questions only).
 * Returns up to maxGroups topics: { terms, count, people, scenarios, examples, lastAt }.
 */
export function similarQuestions(asks, { minQuestions = 3, minPeople = 2, maxGroups = 5 } = {}) {
  const N = asks.length;
  if (N < minQuestions) return [];
  const toks = asks.map((a) => tokens(a.text));
  const df = new Map();
  toks.forEach((set, i) => set.forEach((t) => { if (!df.has(t)) df.set(t, new Set()); df.get(t).add(i); }));

  const candidates = [...df]
    .filter(([, idx]) => idx.size >= minQuestions
      && new Set([...idx].map((i) => String(asks[i].by))).size >= minPeople
      && (N < 6 || idx.size <= 0.6 * N)) // a word in nearly every question is not a topic
    .sort((a, b) => b[1].size - a[1].size);

  const groups = [];
  for (const [term, idx] of candidates) {
    const g = groups.find((x) => jaccard(x.idx, idx) >= 0.6);
    if (g) g.terms.push(term); else groups.push({ terms: [term], idx });
  }

  return groups.slice(0, maxGroups).map((g) => {
    const rows = [...g.idx].map((i) => asks[i]).sort((a, b) => new Date(b.at) - new Date(a.at));
    return {
      terms: g.terms.slice(0, 3),
      count: rows.length,
      people: new Set(rows.map((r) => String(r.by))).size,
      scenarios: [...new Set(rows.map((r) => r.scenarioTitle).filter(Boolean))].slice(0, 3),
      examples: rows.slice(0, 3).map((r) => (r.text.length > 160 ? r.text.slice(0, 157) + "..." : r.text)),
      lastAt: rows[0].at,
    };
  });
}
