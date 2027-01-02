import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  makeToonGradient,
  makeJacketTexture,
  makeBackpackTexture,
  makeFaceTexture,
  makePhoneLogoTexture,
} from './textures.js';

function mergeParts(specs) {
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const list = specs.map(({ geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] }) => {
    const g = geo.clone();
    pos.set(p[0], p[1], p[2]);
    euler.set(r[0], r[1], r[2]);
    quat.setFromEuler(euler);
    scale.set(s[0], s[1], s[2]);
    mat4.compose(pos, quat, scale);
    g.applyMatrix4(mat4);
    return g;
  });
  const merged = mergeGeometries(list, false);
  for (const g of list) g.dispose();
  if (!merged) throw new Error('Failed to merge courier geometries');
  return merged;
}

let sharedAssets = null;
function getShared() {
  if (sharedAssets) return sharedAssets;

  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  // Merge all 11 spiky hair tufts -> 1 draw call
  const spikeBase = new THREE.ConeGeometry(0.078, 0.28, 5);
  const tufts = [
    [0.0, 0.22, 0.14, -1.05, 0.0, 0.0, 1.15],
    [0.13, 0.17, 0.14, -1.18, 0.25, -0.3, 1.0],
    [-0.13, 0.17, 0.14, -1.18, -0.25, 0.3, 1.0],
    [0.07, 0.06, 0.23, -1.68, 0.2, -0.15, 0.95],
    [-0.07, 0.06, 0.23, -1.68, -0.2, 0.15, 0.95],
    [0.0, 0.29, 0.02, -0.6, 0.0, 0.0, 1.05],
    [0.21, 0.1, 0.03, -0.85, 0.4, -0.95, 0.85],
    [-0.21, 0.1, 0.03, -0.85, -0.4, 0.95, 0.85],
    [0.0, 0.18, -0.18, 1.25, 0.0, 0.0, 0.78],
    [0.11, 0.15, -0.16, 1.35, -0.2, -0.35, 0.72],
    [-0.11, 0.15, -0.16, 1.35, 0.2, 0.35, 0.72],
  ];
  const hairSpikesGeo = mergeParts(
    tufts.map(([x, y, z, rx, ry, rz, s]) => ({
      geo: spikeBase, p: [x, y, z], r: [rx, ry, rz], s: [s, s, s],
    })),
  );
  spikeBase.dispose();

  // Bob hair preset (Maya)
  const bobSide = new THREE.BoxGeometry(0.11, 0.28, 0.28);
  const bobBack = new THREE.BoxGeometry(0.42, 0.28, 0.16);
  const hairBobGeo = mergeParts([
    { geo: bobSide, p: [-0.19, -0.05, 0.04] },
    { geo: bobSide, p: [0.19, -0.05, 0.04] },
    { geo: bobBack, p: [0, -0.06, 0.16] },
  ]);
  bobSide.dispose();
  bobBack.dispose();

  // Bun hair preset (Chloé)
  const hairBunGeo = new THREE.SphereGeometry(0.125, 14, 10);

  // Merge dark torso trims (shoulders + collar) into 1 draw call
  const collarBase = new THREE.CylinderGeometry(0.16, 0.21, 0.14, 12);
  const darkTrimGeo = mergeParts([
    { geo: unitBox, p: [0, 0.56, 0], s: [0.66, 0.16, 0.36] },
    { geo: collarBase, p: [0, 0.67, 0] },
  ]);
  collarBase.dispose();

  // Merge 4 backpack shoulder straps into 1 draw call
  const strapsGeo = mergeParts([
    { geo: unitBox, p: [-0.19, 0.65, 0.02], s: [0.07, 0.05, 0.4] },
    { geo: unitBox, p: [-0.19, 0.43, -0.185], s: [0.07, 0.42, 0.04] },
    { geo: unitBox, p: [0.19, 0.65, 0.02], s: [0.07, 0.05, 0.4] },
    { geo: unitBox, p: [0.19, 0.43, -0.185], s: [0.07, 0.42, 0.04] },
  ]);

  // Merge backpack lid + 2 side pockets into 1 draw call
  const bagAccentGeo = mergeParts([
    { geo: unitBox, p: [0, 0.26, 0], s: [0.56, 0.08, 0.32] },
    { geo: unitBox, p: [-0.28, -0.05, 0], s: [0.06, 0.28, 0.22] },
    { geo: unitBox, p: [0.28, -0.05, 0], s: [0.06, 0.28, 0.22] },
  ]);

  // Shared accessory geometries
  const beretGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.08, 16);
  const beretTipGeo = new THREE.SphereGeometry(0.035, 8, 6);
  const visorGeo = new THREE.BoxGeometry(0.36, 0.1, 0.18);
  const shieldGeo = new THREE.PlaneGeometry(2.38, 2.38);
  const phoneBadgeGeo = new THREE.PlaneGeometry(0.34, 0.34);
  // Champ's 3D cardboard serrated crown (7 peaks + stitched band)
  const crownPeak = new THREE.ConeGeometry(0.068, 0.18, 4);
  const crownBand = new THREE.CylinderGeometry(0.235, 0.22, 0.12, 16);
  const crownSpecs = [{ geo: crownBand, p: [0, 0.19, 0] }];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    crownSpecs.push({
      geo: crownPeak,
      p: [Math.cos(a) * 0.19, 0.30, Math.sin(a) * 0.19],
      r: [0, -a, 0],
    });
  }
  const crownGeo = mergeParts(crownSpecs);
  crownPeak.dispose();
  crownBand.dispose();
  // Dash's 3D pullover hood + red-white trucker cap
  const hoodGeo = new THREE.SphereGeometry(0.268, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.72);
  const capDomeGeo = new THREE.SphereGeometry(0.235, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const capBrimGeo = new THREE.BoxGeometry(0.32, 0.04, 0.22);
  unitBox.dispose();

  sharedAssets = {
    gradient: makeToonGradient(),
    hairSpikesGeo,
    hairBobGeo,
    hairBunGeo,
    darkTrimGeo,
    strapsGeo,
    bagAccentGeo,
    beretGeo,
    beretTipGeo,
    visorGeo,
    shieldGeo,
    phoneBadgeGeo,
    crownGeo,
    hoodGeo,
    capDomeGeo,
    capBrimGeo,
    phoneBadgeTex: null,
    shieldAuraTex: null,
    faceTex: new Map(),
    jacketTex: new Map(),
    backpackTex: new Map(),
  };
  return sharedAssets;
}

function cached(map, key, makeFn) {
  if (!map.has(key)) map.set(key, makeFn());
  return map.get(key);
}

// High-detail cel-shaded modular anime courier. Faces -Z; backpack faces +Z.
export function makeCourier(colors = {}, opts = {}) {
  const c = {
    jacket: '#ff5a36',
    pants: '#1c2033',
    skin: '#ffd9bd',
    hair: '#221433',
    bag: '#ffd23a',
    band: '#3ff0ff',
    shoes: '#f4f6fb',
    ...colors,
  };
  const hex = (v) => `#${new THREE.Color(v).getHexString()}`;
  const jHex = hex(c.jacket);
  const bHex = hex(c.bag);
  const bandHex = hex(c.band);
  const skinHex = hex(c.skin);
  const badgeTop = opts.badgeTop || '配達';
  const badgeBottom = opts.badgeBottom || 'RUSH';
  const hairStyle = opts.hairStyle || 'spiky';
  const accessory = opts.accessory || 'headband';

  const shared = getShared();
  const faceTex = cached(shared.faceTex, skinHex, () => makeFaceTexture(skinHex));
  const jTex = cached(shared.jacketTex, `${jHex}|${bandHex}`, () => makeJacketTexture(jHex, bandHex));
  const bTex = cached(shared.backpackTex, `${bHex}|${badgeTop}|${badgeBottom}|${bandHex}`, () =>
    makeBackpackTexture(bHex, { badgeTop, badgeBottom, accentHex: bandHex }));

  const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: shared.gradient, ...extra });

  const m = {
    jacket: toon(0xffffff, { map: jTex }),
    jacketSolid: toon(jHex),
    pants: toon(hex(c.pants)),
    pocket: toon(0x282d46),
    skin: toon(skinHex),
    face: toon(0xffffff, { map: faceTex }),
    hair: toon(hex(c.hair)),
    bag: toon(bHex),
    bagBack: toon(0xffffff, { map: bTex }),
    bagLid: toon(new THREE.Color(bHex).multiplyScalar(0.84)),
    strap: toon(0x181526),
    trim: toon(0x161322),
    white: toon(0xf1f5f9),
    shoes: toon(hex(c.shoes)),
    shoeUpper: toon(0x232136),
    band: new THREE.MeshBasicMaterial({ color: bandHex, toneMapped: false, side: THREE.DoubleSide }),
    visor: new THREE.MeshBasicMaterial({ color: bandHex, transparent: true, opacity: 0.65, toneMapped: false }),
    beret: toon(0x9f1239),
    beretPin: new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false }),
  };

  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);

  const hipY = 0.86;
  const body = new THREE.Group();
  body.position.y = hipY;
  inner.add(body);

  // ---------------- torso & streetwear jacket ----------------
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.34), m.jacket);
  torso.position.y = 0.34;
  body.add(torso);

  // Merged shoulders + high collar (1 draw call)
  body.add(new THREE.Mesh(shared.darkTrimGeo, m.trim));

  const hem = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.32), m.white);
  hem.position.y = 0.05;
  body.add(hem);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.35), m.strap);
  belt.position.y = -0.02;
  body.add(belt);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 10), m.skin);
  neck.position.y = 0.74;
  body.add(neck);

  // ---------------- head, face, hair style & accessory ----------------
  const head = new THREE.Group();
  head.position.y = 0.94;
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.225, 18, 14), m.face);
  skull.rotation.y = Math.PI / 2;
  head.add(skull);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.242, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    m.hair,
  );
  hairCap.position.y = 0.03;
  head.add(hairCap);

  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.236, 14, 10, 0, Math.PI, Math.PI * 0.35, Math.PI * 0.48),
    m.hair,
  );
  hairBack.position.set(0, 0.01, 0.02);
  head.add(hairBack);

  if (hairStyle === 'bob') {
    head.add(new THREE.Mesh(shared.hairBobGeo, m.hair));
  } else if (hairStyle === 'bun') {
    const bun = new THREE.Mesh(shared.hairBunGeo, m.hair);
    bun.position.set(0, 0.06, 0.25);
    head.add(bun);
  } else if (hairStyle === 'hood') {
    // Crisp off-white pullover hoodie shell framing Dash's head
    const hoodMat = toon(0xf1f5f9);
    const hood = new THREE.Mesh(shared.hoodGeo, hoodMat);
    hood.position.set(0, 0.03, 0.04);
    hood.rotation.x = 0.22;
    head.add(hood);
  } else {
    head.add(new THREE.Mesh(shared.hairSpikesGeo, m.hair));
  }

  // Optional headband / bandana / visor / beret / crown / cap
  const showBand = accessory === 'headband' || accessory === 'bandana';
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.242, accessory === 'bandana' ? 0.095 : 0.06, 18, 1, true), m.band);
  band.position.y = accessory === 'bandana' ? 0.08 : 0.06;
  band.visible = showBand;
  head.add(band);

  if (showBand) {
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.06), m.band);
    knot.position.set(0, 0.05, 0.24);
    head.add(knot);
  } else if (accessory === 'visor') {
    const visor = new THREE.Mesh(shared.visorGeo, m.visor);
    visor.position.set(0, 0.06, -0.17);
    head.add(visor);
  } else if (accessory === 'beret') {
    const beret = new THREE.Mesh(shared.beretGeo, m.beret);
    beret.position.set(0.02, 0.22, 0.03);
    beret.rotation.set(-0.18, 0, -0.22);
    head.add(beret);
    const tip = new THREE.Mesh(shared.beretTipGeo, m.beretPin);
    tip.position.set(0.04, 0.27, 0.04);
    head.add(tip);
  } else if (accessory === 'crown') {
    // Champ's iconic 3D cardboard serrated crown
    const crownMat = toon(0xc8ad82);
    const crown = new THREE.Mesh(shared.crownGeo, crownMat);
    head.add(crown);
    // Red checkered bandana knot around collar
    const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.17, 0.09, 12), toon(0xdc2626));
    bandana.position.set(0, 0.72, 0);
    body.add(bandana);
  } else if (accessory === 'cap') {
    // Dash's iconic red-and-white trucker cap peeking from under the hoodie
    const capRed = toon(0xdc2626);
    const capWhite = toon(0xf8fafc);
    const dome = new THREE.Mesh(shared.capDomeGeo, capWhite);
    dome.position.set(0, 0.055, -0.02);
    head.add(dome);
    const brim = new THREE.Mesh(shared.capBrimGeo, capRed);
    brim.position.set(0, 0.075, -0.26);
    brim.rotation.x = 0.08;
    head.add(brim);
  }

  // Chained fluttering ribbon tails (shown for headband/bandana)
  const makeRibbon = (offsetX) => {
    const segs = [];
    let parent = head;
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Group();
      if (i === 0) seg.position.set(offsetX, 0.05, 0.25);
      else seg.position.set(0, 0, 0.21);
      const width = 0.062 - i * 0.012;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(width, 0.018, 0.22), m.band);
      strip.position.set(0, 0, 0.11);
      strip.visible = showBand;
      seg.add(strip);
      parent.add(seg);
      segs.push(seg);
      parent = seg;
    }
    return segs;
  };
  const ribbonL = makeRibbon(-0.04);
  const ribbonR = makeRibbon(0.04);

  // ---------------- articulated delivery backpack ----------------
  if (!opts.isNpc) {
    const bagGroup = new THREE.Group();
    bagGroup.position.set(0, 0.36, 0.31);
    body.add(bagGroup);

    const bagMats = [m.bag, m.bag, m.bagLid, m.bag, m.bagBack, m.strap];
    bagGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.3), bagMats));
    bagGroup.add(new THREE.Mesh(shared.bagAccentGeo, m.bagLid));

    const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), m.band);
    led.position.set(0.2, 0.19, 0.155);
    bagGroup.add(led);

    body.add(new THREE.Mesh(shared.strapsGeo, m.strap));
  }

  // ---------------- articulated arms (shoulder + elbow pivots) ----------------
  const upperArmGeo = new THREE.CapsuleGeometry(0.075, 0.19, 4, 8);
  const foreArmGeo = new THREE.CapsuleGeometry(0.062, 0.18, 4, 8);
  const cuffGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.07, 10);
  const handGeo = new THREE.SphereGeometry(0.068, 10, 8);

  const makeArm = (x) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(x, 0.56, 0);
    const upper = new THREE.Mesh(upperArmGeo, m.jacketSolid);
    upper.position.y = -0.14;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    const lower = new THREE.Mesh(foreArmGeo, m.jacketSolid);
    lower.position.y = -0.13;
    elbow.add(lower);
    const cuff = new THREE.Mesh(cuffGeo, m.trim);
    cuff.position.y = -0.23;
    elbow.add(cuff);
    const hand = new THREE.Mesh(handGeo, m.skin);
    hand.position.y = -0.29;
    elbow.add(hand);

    shoulder.add(elbow);
    body.add(shoulder);
    return { shoulder, elbow };
  };

  const aL = makeArm(-0.37);
  const aR = makeArm(0.37);

  // ---------------- articulated legs (hip + knee pivots) & sneakers ----------------
  const thighGeo = new THREE.CapsuleGeometry(0.1, 0.24, 4, 8);
  const pocketGeo = new THREE.BoxGeometry(0.06, 0.16, 0.14);
  const shinGeo = new THREE.CapsuleGeometry(0.088, 0.26, 4, 8);
  const ankleGeo = new THREE.CylinderGeometry(0.095, 0.09, 0.08, 10);
  const shoeUpperGeo = new THREE.BoxGeometry(0.17, 0.1, 0.28);
  const shoeSoleGeo = new THREE.BoxGeometry(0.185, 0.045, 0.3);
  const shoeStripeGeo = new THREE.BoxGeometry(0.19, 0.028, 0.13);

  const makeLeg = (x, side) => {
    const hip = new THREE.Group();
    hip.position.set(x, hipY, 0);
    const thigh = new THREE.Mesh(thighGeo, m.pants);
    thigh.position.y = -0.2;
    hip.add(thigh);

    const pocket = new THREE.Mesh(pocketGeo, m.pocket);
    pocket.position.set(side * 0.095, -0.22, 0.01);
    hip.add(pocket);

    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    const shin = new THREE.Mesh(shinGeo, m.pants);
    shin.position.y = -0.2;
    knee.add(shin);

    const cuff = new THREE.Mesh(ankleGeo, m.trim);
    cuff.position.y = -0.35;
    knee.add(cuff);

    const upper = new THREE.Mesh(shoeUpperGeo, m.shoeUpper);
    upper.position.set(0, -0.41, -0.04);
    knee.add(upper);

    const sole = new THREE.Mesh(shoeSoleGeo, m.shoes);
    sole.position.set(0, -0.465, -0.04);
    knee.add(sole);

    const heelStripe = new THREE.Mesh(shoeStripeGeo, m.band);
    heelStripe.position.set(0, -0.44, 0.045);
    knee.add(heelStripe);

    inner.add(hip);
    return { hip, knee };
  };

  const lL = makeLeg(-0.15, -1);
  const lR = makeLeg(0.15, 1);

  // Pre-allocated Nano Banana holographic energy shield aura (AdditiveBlending, zero runtime alloc)
  if (!shared.shieldAuraTex) {
    const sl = new THREE.TextureLoader();
    const st = sl.load('/pickups/shield-aura.webp');
    st.colorSpace = THREE.SRGBColorSpace;
    shared.shieldAuraTex = st;
  }
  const shield = new THREE.Mesh(
    shared.shieldGeo,
    new THREE.MeshBasicMaterial({
      map: shared.shieldAuraTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  shield.position.set(0, 1.05, 0.25);
  shield.visible = false;
  if (!opts.isNpc) group.add(shield);

  if (opts.isNpc) inner.traverse((o) => { o.castShadow = o.isMesh; });

  return {
    group,
    inner,
    body,
    head,
    armL: aL.shoulder,
    foreL: aL.elbow,
    armR: aR.shoulder,
    foreR: aR.elbow,
    legL: lL.hip,
    shinL: lL.knee,
    legR: lR.hip,
    shinR: lR.knee,
    ribbonL,
    ribbonR,
    shield,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const spriteTexCache = new Map();
let sharedSpritePlane = null;

const ATLAS_PAD_X = 0.002;
const ATLAS_PAD_Y = 0.002;

function loadAtlasTexture(url) {
  if (spriteTexCache.has(url)) return spriteTexCache.get(url);
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1 / 4 - ATLAS_PAD_X * 2, 1 / 3 - ATLAS_PAD_Y * 2);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  spriteTexCache.set(url, tex);
  return tex;
}

// 1-draw-call animated 4x3 sprite-atlas runner (for Champ & Dash!).
// Atlas slots: 0..3 run, 4 zip, 5 jump-up, 6 jump-apex, 7 slide, 8 dodge-L, 9 dodge-R, 10 crash, 11 win.
export function makeSpriteCourier(atlasUrl, tintHex = '#ffffff') {
  const shared = getShared();
  if (!sharedSpritePlane) {
    sharedSpritePlane = new THREE.PlaneGeometry(1.68, 1.98);
    sharedSpritePlane.translate(0, 0.99, 0);
  }
  const baseTex = loadAtlasTexture(atlasUrl);

  const mat = new THREE.MeshBasicMaterial({
    map: baseTex,
    color: new THREE.Color(tintHex),
    transparent: true,
    alphaTest: 0.14,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const group = new THREE.Group();
  const card = new THREE.Mesh(sharedSpritePlane, mat);
  card.castShadow = true;
  group.add(card);

  // Crisp mobile-phone logo badge mounted over the backpack for San Francisco deliveries
  if (!shared.phoneBadgeTex) shared.phoneBadgeTex = makePhoneLogoTexture();
  const phoneBadge = new THREE.Mesh(
    shared.phoneBadgeGeo,
    new THREE.MeshBasicMaterial({
      map: shared.phoneBadgeTex,
      transparent: true,
      toneMapped: false,
      depthWrite: true,
    }),
  );
  phoneBadge.position.set(0, 1.13, 0.03);
  phoneBadge.visible = false;
  card.add(phoneBadge);

  if (!shared.shieldAuraTex) {
    const sl = new THREE.TextureLoader();
    const st = sl.load('/pickups/shield-aura.webp');
    st.colorSpace = THREE.SRGBColorSpace;
    shared.shieldAuraTex = st;
  }
  const shield = new THREE.Mesh(
    shared.shieldGeo,
    new THREE.MeshBasicMaterial({
      map: shared.shieldAuraTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  shield.position.set(0, 1.05, 0.22);
  shield.visible = false;
  group.add(shield);

  return {
    isSprite: true,
    group,
    card,
    tint: mat.color.clone(),
    phoneBadge,
    tex: baseTex,
    shield,
    lastSlot: -1,
  };
}

function setAtlasSlot(c, slot) {
  if (c.lastSlot === slot) return;
  c.lastSlot = slot;
  const col = slot % 4;
  const row = Math.floor(slot / 4);
  c.tex.offset.set(col * 0.25 + ATLAS_PAD_X, 1 - (row + 1) / 3 + ATLAS_PAD_Y);
}

// Blend limbs, knees, elbows, torso twist and fluttering headband ribbons toward a pose
// (or select the exact sprite-atlas frame + squash/lean when c.isSprite is true!).
export function poseCourier(c, pose, t, dt, speed = 12, extra = {}) {
  if (c.isSprite) {
    const laneDelta = extra.laneDelta || 0;
    const vy = extra.vy || 0;
    let slot = 1;
    let bob = 0;
    let tiltX = 0;
    let tiltZ = clamp(-laneDelta * 0.08, -0.15, 0.15);
    let sx = 1;
    let sy = 1;

    switch (pose) {
      case 'run': {
        if (Math.abs(laneDelta) > 0.55) {
          slot = laneDelta < 0 ? 8 : 9;
        } else {
          // Stride-locked, natural sprint cadence (zero double-speed hand pumping)
          const fps = 3.8 + Math.min(2.2, speed * 0.08);
          slot = Math.floor(t * fps) % 4;
          tiltZ = 0;
        }
        // Subtle vertical contact bounce synced to stride phase
        bob = Math.abs(Math.sin(t * (3.8 + Math.min(2.2, speed * 0.08)) * Math.PI * 0.5)) * 0.024;
        break;
      }
      case 'air':
        slot = vy > 2.2 ? 5 : 6;
        sx = 0.97; sy = 1.03;
        tiltZ = clamp(-laneDelta * 0.05, -0.1, 0.1);
        break;
      case 'zip':
        slot = 4;
        tiltZ = Math.sin(t * 4.5) * 0.04;
        break;
      case 'slide':
        slot = 7;
        sx = 1.04; sy = 0.86;
        tiltZ = 0;
        break;
      case 'win':
        slot = 11;
        bob = Math.abs(Math.sin(t * 5.5)) * 0.12;
        tiltZ = 0;
        break;
      case 'crash':
        // Real 3D backward tumble onto back behind the obstacle (no flat paper wiggle!)
        slot = 10;
        tiltX = -1.32;
        tiltZ = 0.08;
        bob = 0.22;
        break;
      case 'fall':
        slot = 10;
        tiltX = -0.35;
        tiltZ = Math.sin(t * 12) * 0.1;
        break;
      case 'idle':
      case 'wave':
      default:
        slot = 1;
        sy = 1 + Math.sin(t * 2.2) * 0.012;
        tiltZ = 0;
        break;
    }

    setAtlasSlot(c, slot);
    const k = Math.min(1, dt * 14);
    c.card.position.y += (bob - c.card.position.y) * k;
    c.card.rotation.x += (tiltX - c.card.rotation.x) * k;
    c.card.rotation.z += (tiltZ - c.card.rotation.z) * k;
    c.card.scale.x += (sx - c.card.scale.x) * k;
    c.card.scale.y += (sy - c.card.scale.y) * k;
    if (c.shield && c.shield.visible) {
      c.shield.rotation.z = t * 0.9;
      const pulse = 1 + Math.sin(t * 7.5) * 0.035;
      c.shield.scale.set(pulse, pulse, 1);
    }
    return;
  }
  let lx = 0, rx = 0, kl = 0, kr = 0;
  let la = 0, ra = 0, fl = 0, fr = 0;
  let lean = 0, twist = 0, tilt = 0, bob = 0;

  switch (pose) {
    case 'run': {
      const rate = 6.2 + Math.min(3.2, speed * 0.10);
      const phase = t * rate;
      const s = Math.sin(phase);
      lx = s * 0.92;
      rx = -s * 0.92;
      kl = -Math.max(0.12, -Math.cos(phase + 0.4) * 1.15);
      kr = -Math.max(0.12, Math.cos(phase + 0.4) * 1.15);
      la = -s * 0.8;
      ra = s * 0.8;
      fl = 0.7 + Math.max(0, -s) * 0.45;
      fr = 0.7 + Math.max(0, s) * 0.45;
      lean = -0.22;
      twist = -s * 0.14;
      bob = Math.abs(Math.cos(phase)) * 0.085;
      break;
    }
    case 'air':
      lx = 1.05; kl = -0.9;
      rx = -0.45; kr = -0.75;
      la = 2.15; fl = 0.55;
      ra = -0.65; fr = 0.8;
      lean = -0.14;
      break;
    case 'slide':
      lx = 0.25; kl = -0.2;
      rx = 0.15; kr = -0.95;
      la = 0.6; fl = 0.6;
      ra = 0.35; fr = 0.5;
      tilt = 1.15;
      bob = 0.28;
      break;
    case 'zip': {
      const s = Math.sin(t * 5) * 0.18;
      la = 2.95; fl = 0.25;
      ra = 2.95; fr = 0.25;
      lx = 0.35 + s; kl = -0.65;
      rx = -0.1 - s; kr = -0.5;
      lean = -0.1;
      break;
    }
    case 'idle':
      la = 0.08; fl = 0.2;
      ra = -0.08; fr = 0.2;
      kl = -0.05; kr = -0.05;
      bob = Math.sin(t * 2) * 0.015;
      break;
    case 'wave':
      la = 0.1; fl = 0.2;
      ra = 2.6 + Math.sin(t * 9) * 0.4; fr = 0.45;
      bob = Math.sin(t * 2) * 0.015;
      break;
    case 'win':
      la = 2.8; fl = 0.2;
      ra = 2.8; fr = 0.2;
      kl = -0.25; kr = -0.25;
      bob = Math.abs(Math.sin(t * 6)) * 0.28;
      break;
    case 'crash':
      // Real 3D backward knockback & tumble flat onto back (NOT a flat paper tilt!)
      la = 2.45; fl = 0.55;
      ra = 2.05; fr = 0.65;
      lx = 0.72; kl = -0.85;
      rx = 0.42; kr = -0.55;
      tilt = -1.48;
      bob = 0.26;
      break;
    case 'fall':
      la = 2.75 + Math.sin(t * 20) * 0.3; fl = 0.35;
      ra = 2.75 - Math.sin(t * 20) * 0.3; fr = 0.35;
      lx = Math.sin(t * 18) * 0.7; kl = -0.45;
      rx = -lx; kr = -0.45;
      break;
    default:
      break;
  }

  const k = pose === 'run' ? 1 : Math.min(1, dt * 14);
  const lerpX = (obj, v) => { obj.rotation.x += (v - obj.rotation.x) * k; };
  lerpX(c.legL, lx);
  lerpX(c.legR, rx);
  lerpX(c.shinL, kl);
  lerpX(c.shinR, kr);
  lerpX(c.armL, la);
  lerpX(c.armR, ra);
  lerpX(c.foreL, fl);
  lerpX(c.foreR, fr);
  lerpX(c.body, lean);
  c.body.rotation.y += (twist - c.body.rotation.y) * k;
  c.inner.rotation.x += (tilt - c.inner.rotation.x) * Math.min(1, dt * 14);
  c.inner.position.y += (bob - c.inner.position.y) * (pose === 'run' ? 1 : Math.min(1, dt * 14));

  const moving = pose === 'run' || pose === 'air' || pose === 'slide' || pose === 'zip' || pose === 'fall';
  const spdFactor = moving ? Math.max(0.5, Math.min(1.8, speed / 12)) : 0.2;
  const freq = moving ? 10 + speed * 0.45 : 3.2;
  const amp = pose === 'air' ? 0.38 : moving ? 0.24 : 0.1;
  const basePitch = pose === 'air' ? 0.4 : pose === 'fall' ? 0.85 : moving ? 0.14 : -0.65;

  const animateRibbon = (segs, phaseOffset, yawSign) => {
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const waveY = Math.sin(t * freq - i * 1.1 + phaseOffset) * amp * (0.7 + i * 0.45);
      const waveX = Math.cos(t * (freq * 0.85) - i * 0.9 + phaseOffset) * amp * (0.55 + i * 0.35);
      seg.rotation.x = (i === 0 ? basePitch : 0.04) + waveY / (spdFactor * 0.65 + 0.5);
      seg.rotation.y = (i === 0 ? yawSign * 0.26 : 0) + waveX;
    }
  };
  animateRibbon(c.ribbonL, 0.0, -1);
  animateRibbon(c.ribbonR, 1.3, 1);

  if (c.shield && c.shield.visible) {
    c.shield.rotation.z = t * 0.9;
    const pulse = 1 + Math.sin(t * 7.5) * 0.035;
    c.shield.scale.set(pulse, pulse, 1);
  }
}
