// Talks to our own /api/customer serverless function, which calls Gemini.
// If the API is not available (local dev, no key, offline), we fall back to
// built-in customers so the game always works.

const FALLBACK_ORDERS = [
  { customer: 'Grandma Sachiko', item: 'Extra-spicy ramen kit', note: 'If the noodles go soggy I will tell the entire building, and they will believe me.' },
  { customer: 'DJ Kitsune', item: 'Glowing vinyl record', note: 'My set starts at sundown. No record, no party, no mercy.' },
  { customer: 'Mr. Tanaka (Age 9)', item: 'Limited edition robot figure', note: 'Please hurry. I told my whole class it arrives today.' },
  { customer: 'Captain Mochi', item: 'Birthday cake for a cat', note: 'The cat is waiting. The cat does not forgive.' },
  { customer: 'Idol Hoshi Rin', item: 'Lucky concert headband', note: 'Without it I forget every dance move. Every single one.' },
  { customer: 'Professor Ito', item: 'Very important umbrella', note: 'It is not raining yet, but I can feel it in my knees.' },
  { customer: 'Sumo Champ Daichi', item: 'Forty-two rice balls', note: 'This is a light snack. Do not judge me.' },
  { customer: 'Ghost of Room 404', item: 'Warm milk tea', note: 'I have waited 200 years for good boba. Do not let it get cold.' },
  { customer: 'Chef Yuzu', item: 'One perfect lemon', note: 'The whole menu depends on this lemon. Handle it like a newborn.' },
  { customer: 'Streamer NekoByte', item: 'Replacement keyboard', note: 'I am live right now. Chat is watching you run.' },
];

const PLACES = ['rooftop garden', 'helipad', 'water tower deck', 'neon billboard ledge', 'karaoke bar roof', 'sky lounge'];

const FALLBACK_REVIEWS = {
  delivered: {
    5: ['Arrived before the streetlights even turned on. Absolute legend. Five stars and my eternal respect.', 'I blinked and it was here. Are you a courier or a ninja? Either way, perfect.'],
    4: ['Fast, friendly and only slightly sweaty. Would order again.', 'Great delivery. The package survived, the sunset was pretty, I am happy.'],
    3: ['It got here! Cutting it close, but it got here.', 'Delivered right as the sky turned purple. Dramatic, but fine.'],
  },
  late: ['It is completely dark now. I ate cereal instead. One star.', 'The sun set. My hopes set with it.'],
  crashed: ['My tracking app says you hit a water tank. Are you okay? Is my package okay?', 'I watched you wipe out from my window. Respect for trying.'],
  fell: ['The package is now somewhere in the alley. A pigeon is enjoying it.', 'You were supposed to jump the gap, not explore it.'],
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

async function callApi(body) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const res = await fetch('/api/customer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function getOrder(level) {
  try {
    const d = await callApi({ kind: 'order', level: level.id, district: level.district });
    if (d && d.customer && d.item && d.note) {
      return {
        customer: clip(d.customer, 40),
        item: clip(d.item, 60),
        note: clip(d.note, 180),
        address: clip(d.address || `${pick(PLACES)}, ${level.district}`, 60),
        source: 'ai',
      };
    }
  } catch { /* fall through to offline order */ }
  const o = pick(FALLBACK_ORDERS);
  return { ...o, address: `${cap(pick(PLACES))}, ${level.district}`, source: 'offline' };
}

export async function getReview(order, level, result) {
  try {
    const d = await callApi({
      kind: 'review',
      district: level.district,
      customer: order.customer,
      item: order.item,
      outcome: result.outcome,
      stars: result.stars,
      timeLeft: Math.round(result.timeLeft),
    });
    if (d && d.review) return { text: clip(d.review, 220), source: 'ai' };
  } catch { /* fall through */ }
  const text = result.outcome === 'delivered'
    ? pick(FALLBACK_REVIEWS.delivered[Math.max(3, Math.min(5, result.stars))])
    : pick(FALLBACK_REVIEWS[result.outcome] || FALLBACK_REVIEWS.crashed);
  return { text, source: 'offline' };
}

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
