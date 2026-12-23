// Talks to /api/customer (Gemini) with rich city-specific offline fallbacks
// for both Tokyo and Mumbai (Vada Pav rooftop delivery!).

const FALLBACK_ORDERS = {
  tokyo: [
    { customer: 'Grandma Sachiko', item: 'Extra-spicy ramen kit', note: 'If the noodles go soggy I will tell the entire building, and they will believe me.' },
    { customer: 'DJ Kitsune', item: 'Glowing vinyl record', note: 'My set starts at sundown. No record, no party, no mercy.' },
    { customer: 'Mr. Tanaka (Age 9)', item: 'Limited edition robot figure', note: 'Please hurry. I told my whole class it arrives today.' },
    { customer: 'Captain Mochi', item: 'Birthday cake for a cat', note: 'The cat is waiting. The cat does not forgive.' },
    { customer: 'Idol Hoshi Rin', item: 'Lucky concert headband', note: 'Without it I forget every dance move. Every single one.' },
    { customer: 'Ghost of Room 404', item: 'Warm milk tea', note: 'I have waited 200 years for good boba. Do not let it get cold.' },
    { customer: 'Chef Yuzu', item: 'One perfect lemon', note: 'The whole menu depends on this lemon. Handle it like a newborn.' },
    { customer: 'Streamer NekoByte', item: 'Replacement keyboard', note: 'I am live right now. Chat is watching you run.' },
  ],
  mumbai: [
    { customer: 'Aunty Meera', item: '6 extra-butter vada pav + red chutney', note: 'If you forget the fried green chilli I am calling your mother directly.' },
    { customer: 'Bantai Raju', item: '10 cutting chai & crispy vada pav', note: 'Fast local leaves in four minutes boss, run like a leopard!' },
    { customer: 'Coach Pawar', item: 'Jumbo gully-cricket vada pav box', note: 'My whole batting order is starving on the terrace. Extra dry garlic!' },
    { customer: 'Dabbawala Dinesh', item: 'Emergency spice tiffin & hot pav', note: 'Zero late deliveries since 1998. Do not ruin my record today!' },
    { customer: 'Spotboy Vicky', item: 'VIP Bollywood vanity-roof vada pav', note: 'Hero refuses to shoot the sunset scene until he gets hot pav.' },
    { customer: 'DJ Dholki', item: 'Festive terrace vada pav platter', note: 'Sangeet beats drop at sundown! Cold pav kills the whole vibe.' },
    { customer: 'Watchman Tiwari', item: '2 masala chai & Schezwan vada pav', note: 'Gate duty starts at dark. Bring it piping hot, beta!' },
    { customer: 'Hostel Room 302', item: '12 midnight-exam vada pavs', note: 'Engineering finals tomorrow. Only butter and potato can save us now.' },
  ],
};

const PLACES = {
  tokyo: ['rooftop garden', 'helipad', 'water tower deck', 'neon billboard ledge', 'karaoke bar roof', 'sky lounge'],
  mumbai: ['chawl terrace', 'sea-facing parapet', 'Sintex tank deck', 'gully-cricket terrace', 'fairy-light balcony', 'dish-antenna roof'],
};

const FALLBACK_REVIEWS = {
  tokyo: {
    delivered: {
      5: ['Arrived before the streetlights turned on. Absolute legend. Five stars!', 'I blinked and it was here. Are you a courier or a ninja?'],
      4: ['Fast, friendly and only slightly out of breath. Would order again.', 'Package survived, sunset was pretty, I am happy.'],
      3: ['Cutting it close right as the sky turned purple, but it got here!'],
    },
    late: ['It is completely dark now. I ate cereal instead. One star.', 'The sun set. My hopes set with it.'],
    crashed: ['My tracking app says you hit a water tank. Is my package okay?', 'Watched you wipe out from my window. Respect for trying.'],
    fell: ['The package is somewhere in the alley now. A pigeon is enjoying it.', 'You were supposed to jump the gap, not explore it.'],
  },
  mumbai: {
    delivered: {
      5: ['Garma-garam vada pav! Butter still melting, chilli still crunchy. Full 5 stars boss!', 'Faster than a Churchgate fast local! Best rooftop courier in Mumbai.'],
      4: ['Vada pav arrived hot and chutney intact. Ekdum kadak delivery!', 'Reached right before sunset aarti. Great speed!'],
      3: ['Reached just in time before dark! Pav is warm enough, saved my evening.'],
    },
    late: ['Full dark outside boss! Vada pav went cold, had to drink plain water. 1 star.', 'Sun went down into the Arabian Sea before you arrived!'],
    crashed: ['Arre! Did you crash into a Sintex tank?! My poor vada pav is squashed!', 'Saw you hit a signboard from our terrace! Try again boss.'],
    fell: ['My vada pav fell into the gully! Stray dog Tommy is having a party now.', 'Mind the building gap boss!'],
  },
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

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
  const city = level.world || 'tokyo';
  const places = PLACES[city] || PLACES.tokyo;
  try {
    const d = await callApi({ kind: 'order', city, level: level.id, district: level.district });
    if (d && d.customer && d.item && d.note) {
      return {
        customer: clip(d.customer, 40),
        item: clip(d.item, 60),
        note: clip(d.note, 180),
        address: clip(d.address || `${cap(pick(places))}, ${level.district}`, 60),
        source: 'ai',
      };
    }
  } catch { /* fall through to offline order */ }
  const o = pick(FALLBACK_ORDERS[city] || FALLBACK_ORDERS.tokyo);
  return { ...o, address: `${cap(pick(places))}, ${level.district}`, source: 'offline' };
}

export async function getReview(order, level, result) {
  const city = level.world || 'tokyo';
  try {
    const d = await callApi({
      kind: 'review',
      city,
      district: level.district,
      customer: order.customer,
      item: order.item,
      outcome: result.outcome,
      stars: result.stars,
      timeLeft: Math.round(result.timeLeft),
    });
    if (d && d.review) return { text: clip(d.review, 220), source: 'ai' };
  } catch { /* fall through */ }
  const bank = FALLBACK_REVIEWS[city] || FALLBACK_REVIEWS.tokyo;
  const starKey = Math.max(3, Math.min(5, result.stars));
  const text = result.outcome === 'delivered'
    ? pick(bank.delivered[starKey] || bank.delivered[3])
    : pick(bank[result.outcome] || bank.crashed);
  return { text, source: 'offline' };
}
