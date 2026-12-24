// Vercel serverless function: POST /api/customer
// Uses Gemini to write a funny customer order (before a run) or a review (after).
// The API key stays on the server. Set GEMINI_API_KEY in Vercel's project
// settings. Optionally set GEMINI_MODEL (defaults to the latest Flash alias).

const CITIES = {
  tokyo: {
    name: 'Tokyo',
    theme: 'an anime-style rooftop courier game',
    districts: ['Shibuya', 'Akihabara', 'Shinjuku', 'Ikebukuro', 'Roppongi'],
  },
  mumbai: {
    name: 'Mumbai',
    theme: 'a vibrant rooftop vada-pav delivery runner game',
    districts: ['Dadar', 'Bandra', 'Lower Parel', 'Marine Drive', 'Colaba'],
  },
  sf: {
    name: 'San Francisco',
    theme: 'a foggy rooftop AI-gadget & smartphone delivery runner game',
    districts: ['Alamo Square', 'Chinatown', 'Nob Hill', 'SoMa', "Fisherman's Wharf"],
  },
  paris: {
    name: 'Paris',
    theme: 'a sunset rooftop bakery & croissant delivery runner game',
    districts: ['Montmartre', 'Le Marais', 'Champs-Élysées', 'Saint-Germain', 'Trocadéro'],
  },
};
const OUTCOMES = {
  delivered: 'The courier delivered the package on time.',
  late: 'The courier did not arrive before dark. The delivery failed.',
  crashed: 'The courier crashed into a rooftop obstacle. The delivery failed.',
  fell: 'The courier fell into a gap between buildings. The delivery failed.',
};

const MAX_BODY_BYTES = 2048;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 20;
// Defense-in-depth per-instance limiter. Pair with a Vercel Firewall rate-limit rule
// across all instances before enabling GEMINI_API_KEY in production.
const ipBuckets = new Map();

function isRateLimited(req) {
  const rawIp = req.headers?.['x-vercel-forwarded-for'] || req.headers?.['x-real-ip'] || 'unknown';
  const ip = String(rawIp).split(',')[0].trim().slice(0, 64) || 'unknown';
  const now = Date.now();
  const list = ipBuckets.get(ip) || [];
  const recent = list.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQ) {
    ipBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipBuckets.set(ip, recent);
  if (ipBuckets.size > 1000) {
    for (const [k, v] of ipBuckets) {
      if (!v.some((ts) => now - ts < RATE_WINDOW_MS)) ipBuckets.delete(k);
    }
  }
  return false;
}

const clean = (s, n) => String(s ?? '').replace(/[^\p{L}\p{N}\s.,'!?()-]/gu, '').trim().slice(0, n);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: 'AI is not configured on this deployment.' });

  if (isRateLimited(req)) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ error: 'Too many requests. Please slow down.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    if (body.length > MAX_BODY_BYTES) return res.status(413).json({ error: 'Payload too large.' });
    try { body = JSON.parse(body); } catch { return res.status(400).json({ error: 'Invalid JSON body.' }); }
  } else if (body && typeof body === 'object') {
    if (JSON.stringify(body).length > MAX_BODY_BYTES) return res.status(413).json({ error: 'Payload too large.' });
  } else if (body !== undefined && body !== null) {
    return res.status(400).json({ error: 'Invalid request body.' });
  }
  body = body || {};

  const cityKey = Object.prototype.hasOwnProperty.call(CITIES, body.city) ? body.city : 'tokyo';
  const city = CITIES[cityKey];
  const district = city.districts.includes(body.district) ? body.district : city.districts[0];
  const kind = body.kind === 'review' ? 'review' : 'order';
  let prompt;

  if (kind === 'order') {
    prompt = `You write short, funny delivery orders for ${city.theme} set in ${district}, ${city.name}, at sunset.
Invent one quirky, family-friendly customer and what they ordered. Vary the style: people, pets, robots, ghosts, chefs, idols, kids.
Return only JSON with exactly these keys:
{"customer": "name, at most 4 words", "item": "what is being delivered, at most 8 words", "note": "the customer's dramatic one-sentence request, at most 22 words", "address": "a rooftop location in ${district}, at most 7 words"}`;
  } else {
    const outcome = OUTCOMES[body.outcome] ? body.outcome : 'crashed';
    const stars = Math.max(1, Math.min(5, parseInt(body.stars, 10) || 1));
    const customer = clean(body.customer, 40) || 'A customer';
    const item = clean(body.item, 60) || 'a package';
    const timeLeft = Math.max(0, Math.min(300, parseInt(body.timeLeft, 10) || 0));
    prompt = `You are ${customer}, a customer in ${district}, ${city.name}, who ordered "${item}" from a rooftop courier in ${city.theme}.
${OUTCOMES[outcome]} ${outcome === 'delivered' ? `They arrived with ${timeLeft} seconds of daylight left. Your rating: ${stars} out of 5 stars.` : 'Your rating: 1 out of 5 stars.'}
Write your review in your own voice: funny, family-friendly, at most 30 words, matching the rating.
Return only JSON: {"review": "..."}`;
  }

  const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 1.05, maxOutputTokens: 256 },
      }),
      signal: ctl.signal,
    });
    if (!r.ok) {
      const detail = await r.text();
      console.error('Gemini error', r.status, detail.slice(0, 300));
      return res.status(502).json({ error: 'AI request failed.' });
    }
    const data = await r.json();
    const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    const parsed = JSON.parse(text.replace(/^```(?:json)?|```$/g, '').trim());
    if (kind === 'order') {
      return res.status(200).json({
        customer: clean(parsed.customer, 40),
        item: clean(parsed.item, 60),
        note: clean(parsed.note, 180),
        address: clean(parsed.address, 60),
      });
    }
    return res.status(200).json({ review: clean(parsed.review, 220) });
  } catch (err) {
    console.error('Customer API failed', err?.message);
    return res.status(502).json({ error: 'AI request failed.' });
  } finally {
    clearTimeout(timer);
  }
}
