// Vercel serverless function: POST a plant photo (image/jpeg or image/png body) → Pl@ntNet → trimmed results.
// The Pl@ntNet key travels in the URL, so it must stay here on the server (env PLANTNET_API_KEY), never in the app.
// Pl@ntNet does not store photos; it keeps a query history. Free tier: 500 identifications/day (UTC).

const MAX_BYTES = 4 * 1024 * 1024; // Vercel's request limit is 4.5 MB; app photos are ~0.2–0.5 MB.
const PLANTNET = 'https://my-api.plantnet.org/v2/identify/all';

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  const key = process.env.PLANTNET_API_KEY;
  if (!key) return res.status(503).json({ error: 'not_configured' });

  // Only our own pages may use this (keeps strangers from spending the daily quota).
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'forbidden' });

  const type = String(req.headers['content-type'] || '').split(';')[0].trim();
  if (type !== 'image/jpeg' && type !== 'image/png') return res.status(415).json({ error: 'unsupported_type' });

  const body = await readBody(req);
  if (!body) return res.status(413).json({ error: 'too_large' });
  if (body.length === 0) return res.status(400).json({ error: 'empty' });

  const form = new FormData();
  form.append('organs', 'auto');
  form.append('images', new Blob([body], { type }), type === 'image/png' ? 'plant.png' : 'plant.jpg');

  let upstream;
  try {
    upstream = await fetch(`${PLANTNET}?api-key=${encodeURIComponent(key)}&nb-results=8&lang=en&include-related-images=false`, {
      method: 'POST',
      body: form,
    });
  } catch {
    return res.status(502).json({ error: 'unreachable' });
  }

  // 404 = "Species not found": no plant recognised (e.g. not a plant at all).
  if (upstream.status === 404) return res.status(200).json({ results: [] });
  if (upstream.status === 429) return res.status(429).json({ error: 'quota' });
  if (!upstream.ok) return res.status(502).json({ error: 'upstream', status: upstream.status });

  const data = await upstream.json();
  return res.status(200).json({
    remaining: data.remainingIdentificationRequests ?? null,
    results: (data.results || []).map((r) => ({
      score: r.score,
      scientificName: r.species?.scientificNameWithoutAuthor ?? '',
      genus: r.species?.genus?.scientificNameWithoutAuthor ?? '',
      family: r.species?.family?.scientificNameWithoutAuthor ?? '',
      commonNames: (r.species?.commonNames || []).slice(0, 3),
    })),
  });
};
