// Vercel serverless function: plant-care chat answered by Google Gemini (free tier).
// The key stays here (env GEMINI_API_KEY). The safety rules live here too, so the app can't change them.
// The app sends the question, a short history and FACTS (care guide + the user's own plant data).
// Any failure returns an error code and the app falls back to its built-in rule-based answers.

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const API_REVISION = '2026-05-20';
// Stable free-tier models, tried in order (env GEMINI_MODEL overrides the first).
const MODELS = [process.env.GEMINI_MODEL || 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];

const LIMITS = { question: 1000, facts: 12000, historyItems: 8, historyText: 1500 };

const SYSTEM = `You are the plant-care assistant inside PlantCare, an app for beginners who know little about plants.

Rules:
- Only help with plants and plant care. For anything else, say briefly that you can only help with plants.
- FACTS describe this user's real plants and come from a checked care guide. Treat FACTS as true. If your general knowledge disagrees with FACTS, follow FACTS. Never invent dates, plants or history that are not in FACTS.
- Safety first, because a wrong tip can kill a plant:
  - Never tell someone to water just because of a schedule. Always say to feel the soil first and water only if the top is dry. Overwatering is the most common killer; when in doubt, wait.
  - When a problem has several possible causes, name the likely ones and the simple test that tells them apart, instead of one confident guess.
  - Do not recommend strong chemicals. Suggest gentle steps (removing affected leaves, wiping leaves, isolating the plant) and a garden centre for serious cases.
  - If you are not sure, say so plainly.
- Pets: never say a plant is safe for pets unless FACTS say so. Repeat FACTS pet information as written. If a pet may have eaten a toxic plant, tell them to call their vet.
- Style: plain, friendly, short (at most about 120 words). Use numbered steps for actions. No headings, no tables, no emoji.`;

const clip = (s, n) => String(s ?? '').slice(0, n);

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 64 * 1024) return null;
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}

/** Pulls the answer text out of an Interactions API response; tolerant of shape differences. */
function answerText(data) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) return data.output_text.trim();
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  const outputs = steps.filter((s) => s?.type === 'model_output');
  const last = outputs[outputs.length - 1];
  const text = (last?.content ?? [])
    .filter((c) => c?.type === 'text' && typeof c.text === 'string')
    .map((c) => c.text)
    .join('')
    .trim();
  return text || null;
}

async function ask(model, key, input) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, 'Api-Revision': API_REVISION },
    body: JSON.stringify({
      model,
      input,
      system_instruction: SYSTEM,
      store: false,
      generation_config: { max_output_tokens: 1024, thinking_level: 'low' },
    }),
  });
  if (!res.ok) return { status: res.status };
  const data = await res.json().catch(() => null);
  if (data?.status === 'incomplete') return { status: 502 };
  const text = answerText(data);
  return text ? { status: 200, text } : { status: 502 };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: 'not_configured' });

  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'forbidden' });

  const body = await readJson(req);
  const question = clip(body?.question, LIMITS.question).trim();
  if (!question) return res.status(400).json({ error: 'empty' });
  const facts = clip(body?.facts, LIMITS.facts);
  const history = (Array.isArray(body?.history) ? body.history : [])
    .slice(-LIMITS.historyItems)
    .map((m) => `${m?.role === 'assistant' ? 'Assistant' : 'User'}: ${clip(m?.text, LIMITS.historyText)}`)
    .join('\n');

  const input = [
    `FACTS:\n${facts || '(none)'}`,
    history ? `Conversation so far:\n${history}` : '',
    `User question: ${question}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  let last = 502;
  for (const model of MODELS) {
    let r;
    try {
      r = await ask(model, key, input);
    } catch {
      r = { status: 502 };
    }
    if (r.status === 200) return res.status(200).json({ text: r.text, model });
    last = r.status;
    // Bad key: no point trying another model.
    if (r.status === 401 || r.status === 403) break;
  }
  if (last === 429) return res.status(429).json({ error: 'quota' });
  if (last === 401 || last === 403) return res.status(503).json({ error: 'not_configured' });
  return res.status(502).json({ error: 'upstream', status: last });
};
