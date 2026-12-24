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
  paris: [
    { customer: 'Madame Laurent', item: '6 warm butter croissants', note: 'My guests arrive before the Eiffel lights sparkle. Keep them flaky!' },
    { customer: 'Chef Henri', item: '2 golden baguettes & salted butter', note: 'Never fold a baguette. Never! I will know immediately.' },
    { customer: 'Painter Camille', item: 'Box of pastel macarons', note: 'My rooftop studio needs sweetness before the sky turns indigo.' },
    { customer: 'Monsieur Dupont', item: 'Double espresso & pain au chocolat', note: 'No coffee means no poetry. Run across those zinc roofs!' },
    { customer: 'Violinist Claire', item: 'Warm Nutella & banana crêpes', note: 'My twilight concert starts in five minutes above Montmartre.' },
    { customer: 'Bistro Jean-Luc', item: 'Emergency brioche tray', note: 'The dinner rush just wiped out our bread basket. Vite, vite!' },
    { customer: 'Student Lucas', item: '4 pistachio croissants & hot cocoa', note: 'Architecture deadline tonight. Send butter and courage.' },
    { customer: 'Boutique Colette', item: 'Signature almond croissant box', note: 'Deliver before twilight for five gleaming stars and a huge smile.' },
  ],
  sf: [
    { customer: 'Founder Maya', item: 'Titanium prototype smartphone', note: 'Our keynote demo goes live in five minutes. Do not crack the screen!' },
    { customer: 'Engineer Raj', item: 'Foldable 5G test phone + cable', note: 'Battery is at 3% on the roof server deck. Run like fiber optic!' },
    { customer: 'Designer Chloe', item: 'Coral flagship phone + case', note: 'Golden Gate shoot starts at sunset. I need that pro camera lens now.' },
    { customer: 'Barista Leo', item: 'Replacement POS mobile scanner', note: 'Morning espresso line out the door—save our café!' },
    { customer: 'Vlogger Kai', item: 'Cinema smartphone rig', note: 'Streaming live from Alamo Square! Make the rooftop jump look epic.' },
    { customer: 'AI Researcher Sam', item: 'Neural-chip dev phone', note: 'Handle gently—that prototype is worth more than my bicycle.' },
    { customer: 'Skate Crew SoMa', item: 'Refurbished rugged action phone', note: 'Meet us by the water tower before the bay fog rolls in!' },
    { customer: 'Captain Elena', item: 'Waterproof bayfront smartphone', note: 'Pier 39 ferry departs soon. Sprint past those cable-car wires!' },
  ],
};

const PLACES = {
  tokyo: ['rooftop garden', 'helipad', 'water tower deck', 'neon billboard ledge', 'karaoke bar roof', 'sky lounge'],
  mumbai: ['chawl terrace', 'sea-facing parapet', 'Sintex tank deck', 'gully-cricket terrace', 'fairy-light balcony', 'dish-antenna roof'],
  paris: ['mansard terrace', 'Montmartre balcony', 'bistro rooftop', 'zinc dormer ledge', 'Seine-view attic', 'boulangerie deck'],
  sf: ['Victorian bay terrace', 'Painted Ladies ledge', 'redwood tower deck', 'cable-car loft roof', 'SoMa startup rooftop', 'Golden Gate overlook'],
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
  paris: {
    delivered: {
      5: ['Magnifique! Still warm and flaky as twilight hits the Eiffel Tower. Five stars!', 'Faster than the Métro at rush hour! Unbelievable rooftop delivery!'],
      4: ['Crisp crust, warm butter, lovely timing. Merci beaucoup!', 'Arrived just before the lanterns lit up the street. Bravo!'],
      3: ['Just before dark! The croissants survived intact—merci!'],
    },
    late: ['Sacré bleu! Night fell and the espresso went cold. One star.', 'The Eiffel Tower sparkled before you arrived!'],
    crashed: ['Oh là là! Did you tumble into a chimney stack?! My macarons!', 'Heard the bistro chairs scatter from my balcony! Give it another try.'],
    fell: ['My baguette is floating somewhere near the Seine! Mind the rooftop gap.', 'A pigeon just adopted my croissant down in the alley!'],
  },
  sf: {
    delivered: {
      5: ['Zero scratches, 100% battery, arrived before Karl the Fog! Five stars!', 'Faster than a 5G download! Best courier in the Bay Area!'],
      4: ['Phone intact and screen spotless. Solid rooftop sprint!', 'Beat the sunset over the Golden Gate. Great job!'],
      3: ['Arrived just as the bay fog rolled in—phone survived!'],
    },
    late: ['Keynote already started! Had to borrow a flip phone. One star.', 'Fog swallowed the whole bridge before you arrived!'],
    crashed: ['Whoa! Did you clip a redwood water tower?! Hope AppleCare covers that!', 'Saw the charging crates fly from Nob Hill! Run it back!'],
    fell: ['My prototype phone is swimming with the sea lions at Pier 39!', 'Missed the cable-car zipline gap! Try jumping higher!'],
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
