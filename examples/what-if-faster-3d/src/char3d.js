// Chunky toy-style 3D characters: big egg head with sculpted ridged hair, white eyes with irises, eyelids, thick brows,
// a bulbous nose, ears, an open/closed mouth with teeth, soft wrinkles, a round body in a suit or hoodie, mitten hands, glossy shoes.
// Built only from three.js primitives so every frame is deterministic. Forward is +z, up is +y, ~2.1 units tall.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const M = {};
export function mat(hex, rough = .55, metal = 0, extra = {}) { const k = hex + '|' + rough + '|' + metal + JSON.stringify(extra); if (!M[k]) M[k] = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...extra }); return M[k]; }
const shadeHex = (hex, k) => { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l * (1 + k)))); return '#' + c.getHexString(); };
function mesh(geo, m, parent, pos, scl, rot) { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; if (pos) o.position.set(...pos); if (scl) o.scale.set(...scl); if (rot) o.rotation.set(...rot); parent && parent.add(o); return o; }
const SPH = new THREE.SphereGeometry(1, 32, 22), CAP = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 20);
const grp = (parent, pos) => { const g = new THREE.Group(); if (pos) g.position.set(...pos); parent && parent.add(g); return g; };
function tube(points, r, m, parent, closed = false) { const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))); const o = mesh(new THREE.TubeGeometry(c, 24, r, 8, closed), m, parent); o.castShadow = false; return o; }
// a patch of the torso's ellipsoid surface (so shirt, tie and lapels sit exactly on the round belly)
function patch(parent, m, sc, phi0, phiL, th0, thL, k = 1.012) { const g = new THREE.SphereGeometry(1, 24, 20, phi0, phiL, th0, thL); return mesh(g, m, parent, [0, 0, 0], [sc[0] * k, sc[1] * k, sc[2] * k]); }

export const SKINS = { light: '#f2c29a', tan: '#e0a46e', brown: '#b77748', dark: '#7a4a2c', pale: '#f6d5bd' };

// o: {skin, hair, hairStyle: 'side'|'swoop'|'curly'|'ring'|'none', outfit: 'suit'|'hoodie'|'track', suit, tie, pants, shoe, cap, capCol, eye, belly, glasses}
export function makeChar(o = {}) {
  const skin = o.skin || SKINS.light, hair = o.hair || '#3a2414';
  const mSkin = mat(skin, .62), mSkinD = mat(shadeHex(skin, -.35), .7), mHair = mat(hair, .5), mWhite = mat('#ffffff', .35), mInk = mat('#2a1a12', .6);
  const root = grp(), body = grp(root, [0, 0, 0]);
  const J = {};
  const LEG = .62, belly = o.belly ?? 1;
  J.hips = grp(body, [0, LEG, 0]);
  // ---- legs ----
  const mPants = mat(o.pants || '#1f3f8f', .6), mShoe = mat(o.shoe || '#141414', .25, .1);
  for (const side of [-1, 1]) {
    const hip = grp(J.hips, [side * .17, 0, 0]); mesh(CAP(.135, .2), mPants, hip, [0, -.15, 0]);
    const knee = grp(hip, [0, -.3, 0]); mesh(CAP(.125, .2), mPants, knee, [0, -.15, 0]);
    const ank = grp(knee, [0, -.3, 0]);
    mesh(new RoundedBoxGeometry(.24, .14, .36, 4, .07), mShoe, ank, [0, -.02, .07]);
    if (o.sole) mesh(new RoundedBoxGeometry(.25, .04, .37, 3, .02), mat(o.sole, .5), ank, [0, -.085, .07]);
    J[side < 0 ? 'hipL' : 'hipR'] = hip; J[side < 0 ? 'kneeL' : 'kneeR'] = knee; J[side < 0 ? 'ankL' : 'ankR'] = ank;
  }
  // ---- torso ----
  J.spine = grp(J.hips, [0, 0, 0]);
  const outfit = o.outfit || 'suit', mSuit = mat(o.suit || '#23408f', .62), sc = [.44 * belly, .56, .38 * belly];
  mesh(SPH, mSuit, J.spine, [0, .42, 0], sc);
  const tor = grp(J.spine, [0, .42, 0]);
  if (outfit === 'suit') {
    patch(tor, mWhite, sc, Math.PI / 2 - .36, .72, .05, .85);                                   // shirt front
    patch(tor, mat(o.tie || '#d8262c', .45), sc, Math.PI / 2 - .075, .15, .14, 1.55, 1.024);   // tie
    mesh(SPH, mat(o.tie || '#d8262c', .45), tor, [0, .49, .2], [.06, .05, .05]);                // knot
    patch(tor, mat(shadeHex(o.suit || '#23408f', -.25), .6), sc, Math.PI / 2 + .3, .14, .12, .85, 1.018); // lapel edges
    patch(tor, mat(shadeHex(o.suit || '#23408f', -.25), .6), sc, Math.PI / 2 - .44, .14, .12, .85, 1.018);
    if (o.pin) mesh(new THREE.BoxGeometry(.06, .04, .01), mat(o.pin, .4), tor, [-.2, .22, .32], null, [0, -.5, 0]);
    mesh(new THREE.CylinderGeometry(.16, .18, .1, 24), mWhite, J.spine, [0, .95, 0]);         // collar
  } else if (outfit === 'hoodie') {
    mesh(new THREE.TorusGeometry(.2, .075, 12, 24), mat(shadeHex(o.suit || '#f07f2a', -.15), .7), J.spine, [0, .93, -.06], [1, 1, 1], [Math.PI / 2 + .25, 0, 0]);
    tube([[-.06, .5, .3], [-.07, .35, .335], [-.075, .25, .33]], .012, mWhite, tor); tube([[.06, .5, .3], [.07, .35, .335], [.075, .25, .33]], .012, mWhite, tor);
    patch(tor, mat(shadeHex(o.suit || '#f07f2a', -.12), .75), sc, Math.PI / 2 - .5, 1.0, 1.75, .55, 1.02);   // front pocket
    mesh(new THREE.CylinderGeometry(.15, .17, .1, 24), mat(shadeHex(o.suit || '#f07f2a', -.1), .7), J.spine, [0, .95, 0]);
    if (o.logo) patch(tor, mat(o.logo, .4, 0, { emissive: o.logo, emissiveIntensity: .15 }), sc, Math.PI / 2 - .5, .3, .95, .35, 1.02);
  } else { // track top: vest + stripe
    patch(tor, mWhite, sc, Math.PI / 2 - .6, .16, .2, 1.9, 1.02); patch(tor, mWhite, sc, Math.PI / 2 + .44, .16, .2, 1.9, 1.02);
    mesh(new THREE.CylinderGeometry(.15, .17, .08, 24), mat(shadeHex(o.suit, -.15), .6), J.spine, [0, .95, 0]);
  }
  if (o.bib) { mesh(new RoundedBoxGeometry(.3, .22, .02, 2, .01), mWhite, tor, [0, .02, .38], null, [-.1, 0, 0]);
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#111'; g.font = '900 64px Montserrat'; g.textAlign = 'center'; g.fillText(o.bib, 64, 72);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; mesh(new THREE.PlaneGeometry(.29, .21), new THREE.MeshStandardMaterial({ map: t, roughness: .7 }), tor, [0, .02, .392], null, [-.1, 0, 0]); }
  // ---- arms ----
  for (const side of [-1, 1]) {
    const sh = grp(J.spine, [side * .42 * belly, .78, 0]); mesh(SPH, mSuit, sh, [0, 0, 0], [.15, .15, .15]);
    mesh(CAP(.12, .2), mSuit, sh, [0, -.14, 0]);
    const el = grp(sh, [0, -.3, 0]); mesh(CAP(.11, .2), mSuit, el, [0, -.13, 0]);
    const wr = grp(el, [0, -.28, 0]);
    if (outfit === 'suit') mesh(new THREE.CylinderGeometry(.1, .1, .07, 20), mWhite, wr, [0, .02, 0]);
    else mesh(new THREE.CylinderGeometry(.115, .1, .07, 20), mat(shadeHex(o.suit || '#f07f2a', -.2), .7), wr, [0, .02, 0]);
    const hand = grp(wr, [0, -.1, 0]); mesh(new RoundedBoxGeometry(.17, .2, .14, 4, .06), mSkin, hand, [0, 0, 0]);
    mesh(CAP(.04, .07), mSkin, hand, [-side * .08, .02, .05], null, [0, 0, side * .6]);
    J[side < 0 ? 'shL' : 'shR'] = sh; J[side < 0 ? 'elL' : 'elR'] = el; J[side < 0 ? 'handL' : 'handR'] = hand;
  }
  // ---- head ----
  J.neck = grp(J.spine, [0, .98, 0]); mesh(new THREE.CylinderGeometry(.13, .14, .14, 20), mSkin, J.neck, [0, .05, 0]);
  J.head = grp(J.neck, [0, .5, .02]); const H = J.head;
  const prof = [[0, -.44], [.14, -.43], [.27, -.38], [.36, -.28], [.405, -.14], [.42, 0], [.415, .12], [.39, .25], [.33, .36], [.24, .44], [.12, .48], [0, .495]].map(p => new THREE.Vector2(p[0], p[1]));
  mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(40), 48), mSkin, H, [0, 0, 0], [1, 1, .98]);   // one smooth egg head with full jowls
  for (const s of [-1, 1]) { mesh(SPH, mSkin, H, [s * .41, -.02, -.02], [.06, .12, .09]); mesh(SPH, mSkinD, H, [s * .44, -.02, 0], [.025, .07, .05]); }
  mesh(SPH, mSkin, H, [0, -.05, .43], [.09, .09, .1]); mesh(SPH, mSkin, H, [0, .04, .42], [.05, .08, .06]);   // nose ball + bridge
  for (const s of [-1, 1]) mesh(SPH, mSkinD, H, [s * .035, -.1, .45], [.022, .015, .015]);
  // eyes
  const F = { eyes: [], lids: [], lidsLo: [], brows: [], irisMat: mat(o.eye || '#4f86c6', .2) };
  for (const s of [-1, 1]) { const e = grp(H, [s * .145, .07, .355]);
    mesh(SPH, mWhite, e, [0, 0, 0], [.075, .065, .045]);
    const iris = grp(e, [0, 0, .03]); mesh(SPH, F.irisMat, iris, [0, 0, 0], [.032, .034, .02]); mesh(SPH, mat('#0e0e12', .2), iris, [0, 0, .012], [.016, .017, .012]);
    mesh(SPH, mat('#ffffff', .1, 0, { emissive: '#ffffff', emissiveIntensity: .6 }), iris, [-.01, .012, .022], [.007, .007, .005]);
    // eyelids: skin domes that rotate down over the eye
    const lid = grp(e, [0, 0, 0]); mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mSkin, lid, [0, 0, 0], [.082, .072, .055]);
    const lidLo = grp(e, [0, 0, 0]); mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mSkin, lidLo, [0, 0, 0], [.08, .07, .052]);
    const brow = grp(H, [s * .15, .19, .37]); const bm = mesh(CAP(.03, .13), mat(o.brow || hair, .6), brow, [0, 0, 0], [1, 1, .7], [0, 0, Math.PI / 2]);
    F.eyes.push(iris); F.lids.push(lid); F.lidsLo.push(lidLo); F.brows.push(brow); }
  // crow's feet + nasolabial folds + forehead lines (thin darker tubes, the "wrinkled" look)
  const mLine = mat(shadeHex(skin, -.5), .9);
  for (const s of [-1, 1]) { tube([[s * .07, -.08, .41], [s * .13, -.15, .38], [s * .14, -.23, .35]], .0055, mLine, H);
    for (let k = 0; k < 3; k++) tube([[s * .235, .09 + (k - 1) * .025, .3], [s * .265, .09 + (k - 1) * .035, .27]], .004, mLine, H); }
  if (o.wrinkles !== false) for (let k = 0; k < 2; k++) tube([[-.13, .28 + k * .045, .33], [0, .3 + k * .045, .36], [.13, .28 + k * .045, .33]], .004, mLine, H);
  // mouth
  const mouth = grp(H, [0, -.2, .37]); F.mouth = mouth;
  F.mOpen = mesh(SPH, mat('#5a1416', .7), mouth, [0, 0, 0], [.09, .05, .04]);
  F.teeth = mesh(new RoundedBoxGeometry(.13, .03, .02, 2, .01), mWhite, mouth, [0, .025, .025]);
  F.tongue = mesh(SPH, mat('#e0605c', .6), mouth, [0, -.03, .018], [.05, .022, .02]);
  F.lip = mesh(CAP(.012, .1), mLine, mouth, [0, 0, .03], null, [0, 0, Math.PI / 2]);
  F.smile = tube([[-.09, .03, .02], [-.05, -.01, .035], [0, -.025, .04], [.05, -.01, .035], [.09, .03, .02]], .013, mLine, mouth);
  for (const s of [-1, 1]) { const b = mesh(SPH, mat('#ff8a80', .9, 0, { transparent: true, opacity: .35 }), H, [s * .24, -.08, .3], [.07, .045, .03]); b.castShadow = false; }
  if (o.glasses) for (const s of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(.085, .012, 8, 28), mat('#1a1a1a', .3), H, [s * .145, .07, .4]); }
  // ---- hair ----
  const style = o.hairStyle || 'side', mH2 = mat(shadeHex(hair, -.12), .55);
  const onHead = (th, ph, lift = 1.04) => [Math.sin(th) * Math.sin(ph) * .42 * lift, Math.cos(th) * .47 * lift, Math.sin(th) * Math.cos(ph) * .41 * lift];
  if (style === 'side' || style === 'swoop') { // ridged strands from a side part over the crown to the back
    const N = style === 'swoop' ? 26 : 22;
    for (let i = 0; i < N; i++) { const u = i / (N - 1), ph = lerp(-1.75, 1.75, u), pts = [];
      const front = style === 'swoop' ? 1.16 + .06 * Math.sin(u * Math.PI) : 1.07;
      for (let k = 0; k <= 8; k++) { const v = k / 8, th = lerp(.95 - Math.abs(u - .5) * .3, 2.15, v) * (Math.abs(ph) > 1.2 ? .95 : 1);
        const p = onHead(th * .62 + .02, ph * (1 - v * .15) + (style === 'swoop' ? .35 * (1 - v) : 0), lerp(front, 1.03, v)); pts.push(p); }
      tube(pts.map(p => [p[0], p[1] + .02, p[2] - .02]), .042, i % 2 ? mHair : mH2, H); }
    mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, .95), mHair, H, [0, .0, -.01], [.43, .49, .42]);   // crown under the strands
    mesh(new THREE.SphereGeometry(1, 32, 20, Math.PI / 2 + 1.2, Math.PI * 2 - 2.4, 0, 1.8), mHair, H, [0, 0, -.005], [.435, .485, .425]);
    for (const s of [-1, 1]) mesh(SPH, mHair, H, [s * .38, .02, -.06], [.08, .2, .2]);   // sides above the ears
  } else if (style === 'curly') { mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, 1.2), mHair, H, [0, 0, 0], [.43, .49, .42]); for (let ring = 0; ring < 5; ring++) { const th = .15 + ring * .28, n = 4 + ring * 4; for (let i = 0; i < n; i++) { const ph = i / n * Math.PI * 2 + ring * .4; if (ring > 2 && Math.cos(ph) > .55) continue; mesh(SPH, (i + ring) % 3 ? mHair : mH2, H, onHead(th, ph, 1.03), [.085, .085, .085]); } } }
  else if (style === 'ring') { for (let i = 0; i < 16; i++) { const ph = lerp(-2.2, 2.2, i / 15) + Math.PI; const p = onHead(1.55, ph, 1.0); mesh(SPH, mHair, H, [p[0], p[1] + .02, p[2]], [.08, .1, .08]); } }
  else if (style === 'buzz' || style === 'short') mesh(new THREE.SphereGeometry(1, 32, 20, Math.PI / 2 + 1.6, Math.PI * 2 - 3.2, 0, 1.55), mHair, H, [0, .01, -.005], [.435, .485, .425]);
  // cap with a brim
  if (o.cap) { const mc = mat(o.capCol || '#2f62b8', .55);
    mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * .37), mc, H, [0, .07, -.01], [.455, .48, .45]);
    mesh(new THREE.CylinderGeometry(.66, .66, .035, 40, 1, false, -1.05, 2.1), mat(shadeHex(o.capCol || '#2f62b8', -.2), .5), H, [0, .26, 0], [.95, 1, 1], [.12, 0, 0]);
    mesh(SPH, mat(shadeHex(o.capCol || '#2f62b8', .2), .5), H, [0, .55, 0], [.04, .025, .04]);
    if (o.capLogo) { const l = mesh(new THREE.CircleGeometry(.09, 24), mat(o.capLogo, .4), H, [0, .38, .33], null, [-.85, 0, 0]); l.castShadow = false; } }
  return { root, J, F, opt: o, H };
}
const lerp = (a, b, k) => a + (b - a) * k;

// face(c, {expr, talk 0..1, blink, look:[x,y]})
export function face(c, f = {}) {
  const F = c.F, e = f.expr || 'neutral', talk = f.talk ?? null;
  const lidOpen = { neutral: -1.0, happy: -.75, shout: -1.15, angry: -.5, sad: -.65, surprised: -1.45, smug: -.35 }[e] ?? -1.0;
  F.lids.forEach((l, i) => { l.rotation.x = f.blink ? 1.35 : lidOpen; l.rotation.z = e === 'angry' || e === 'shout' ? (i ? -.25 : .25) : e === 'sad' ? (i ? .25 : -.25) : 0; });
  F.lidsLo.forEach(l => { l.rotation.x = f.blink ? .1 : e === 'happy' ? .55 : e === 'smug' ? .8 : 1.25; });
  const lk = f.look || [0, 0]; F.eyes.forEach(ir => { ir.position.x = lk[0] * .022; ir.position.y = lk[1] * .018; });
  F.brows.forEach((b, i) => { const s = i ? -1 : 1; b.position.y = .19 + ({ surprised: .05, happy: .02, angry: -.03, shout: -.02, sad: .01 }[e] || 0);
    b.rotation.z = ({ angry: -.35, shout: -.3, sad: .35, surprised: .05, smug: -.1 }[e] || 0) * s; });
  let open = { shout: 1, surprised: .8, happy: 0, neutral: 0, angry: .15, sad: 0 }[e] ?? 0; if (talk != null) open = Math.max(open * .5, .2 + .8 * talk);
  const big = open > .05; F.mOpen.visible = big; F.teeth.visible = big; F.tongue.visible = big && open > .4;
  F.mOpen.scale.set(e === 'happy' ? .12 : .1, .02 + .09 * open, .045); F.teeth.position.y = .012 + .05 * open;
  F.lip.visible = !big && e !== 'happy' && e !== 'sad'; F.smile.visible = !big && (e === 'happy' || e === 'sad'); F.smile.rotation.z = e === 'sad' ? Math.PI : 0; F.smile.position.y = e === 'sad' ? -.03 : 0;
  if (e === 'happy' && big) { F.mOpen.scale.set(.11, .02 + .06 * open, .04); }
}

// poses: a plain object of joint rotations (radians). pose(c, name, ph) mixes procedural cycles.
const P = {
  stand: { hipL: [0, 0, .03], hipR: [0, 0, -.03], shL: [0, 0, -.15], shR: [0, 0, .15], elL: [-.2, 0, 0], elR: [-.2, 0, 0] },
  shrug: { shL: [0, 0, -1.0], shR: [0, 0, 1.0], elL: [-1.4, 0, 0], elR: [-1.4, 0, 0] },
  cheer: { shL: [-.4, 0, -2.5], shR: [-.4, 0, 2.5], elL: [-.3, 0, 0], elR: [-.3, 0, 0] },
  cross: { shL: [-.9, 0, -.25], shR: [-.9, 0, .25], elL: [-1.6, .9, 0], elR: [-1.6, -.9, 0] },
  point: { shR: [-1.45, 0, .1], elR: [-.1, 0, 0], shL: [0, 0, -.15], elL: [-.3, 0, 0] },
  thumb: { shR: [-1.0, -.4, .5], elR: [-1.2, 0, 0], shL: [0, 0, -.2], elL: [-.3, 0, 0] },
  fly: { shL: [-2.9, 0, -.3], shR: [-2.9, 0, .3], elL: [0, 0, 0], elR: [0, 0, 0], hipL: [.2, 0, 0], hipR: [.45, 0, 0], kneeL: [.5, 0, 0], kneeR: [.9, 0, 0] },
  wave: { shR: [0, 0, 2.6], elR: [0, 0, -.4], shL: [0, 0, -.15], elL: [-.3, 0, 0] },
  argue: { shR: [-1.2, 0, .3], elR: [-1.0, 0, 0], shL: [-.7, 0, -.4], elL: [-1.2, 0, 0] },
};
const JOINTS = ['hipL', 'hipR', 'kneeL', 'kneeR', 'ankL', 'ankR', 'shL', 'shR', 'elL', 'elR', 'spine', 'neck', 'head'];
export function pose(c, name, ph = 0, o = {}) {
  const J = c.J; for (const j of JOINTS) J[j].rotation.set(0, 0, 0);
  J.hips.position.y = .62; J.hips.rotation.set(0, 0, 0); J.spine.rotation.set(0, 0, 0);
  const s = Math.sin(ph), cph = Math.cos(ph);
  if (name === 'run' || name === 'walk' || name === 'jog') {
    const A = name === 'walk' ? .45 : name === 'jog' ? .75 : 1.05;
    J.hipL.rotation.x = -s * A; J.hipR.rotation.x = s * A;
    J.kneeL.rotation.x = Math.max(0, Math.sin(ph + 1.4)) * A * 1.5 + .1; J.kneeR.rotation.x = Math.max(0, Math.sin(ph + 1.4 + Math.PI)) * A * 1.5 + .1;
    J.ankL.rotation.x = -.2 * s; J.ankR.rotation.x = .2 * s;
    J.shL.rotation.set(s * A * .9, 0, -.12); J.shR.rotation.set(-s * A * .9, 0, .12);
    J.elL.rotation.x = -(name === 'walk' ? .4 : 1.5); J.elR.rotation.x = -(name === 'walk' ? .4 : 1.5);
    J.hips.position.y = .62 + Math.abs(cph) * (name === 'walk' ? .03 : .09) - (name === 'walk' ? 0 : .04);
    J.spine.rotation.x = (o.lean ?? (name === 'run' ? .28 : name === 'jog' ? .14 : .04)); J.spine.rotation.y = s * .12; J.head.rotation.x = -J.spine.rotation.x * .6;
  } else {
    const p = P[name] || P.stand; for (const k in p) J[k].rotation.set(...p[k]);
    J.spine.rotation.z = Math.sin(ph * .5) * .02; J.hips.position.y = .62 + Math.sin(ph) * .006;
    if (name === 'wave') J.elR.rotation.z = -.4 + Math.sin(ph * 3) * .4;
    if (name === 'argue') { J.shR.rotation.x = -1.2 + Math.sin(ph * 1.7) * .35; J.elR.rotation.x = -1.0 + Math.cos(ph * 1.3) * .3; }
    if (name === 'cheer') { J.shR.rotation.z = 2.5 + Math.sin(ph * 2) * .15; J.hips.position.y = .62 + Math.abs(Math.sin(ph)) * (o.jump ? .25 : 0); }
  }
  if (o.lean != null && !(name === 'run' || name === 'walk' || name === 'jog')) J.spine.rotation.x = o.lean;
  if (o.tilt) J.head.rotation.z = o.tilt;
  if (o.lookUp) J.head.rotation.x = -o.lookUp;
}

const GH = new Map();
export function ghostify(c, a) { c.root.traverse(m => { if (!m.isMesh) return; const k = m.material.uuid + a; if (!GH.has(k)) { const g = m.material.clone(); g.transparent = true; g.opacity = a; g.depthWrite = false; GH.set(k, g); } m.material = GH.get(k); m.castShadow = false; }); return c; }
export function copyPose(from, to) { for (const k in from.J) { to.J[k].rotation.copy(from.J[k].rotation); to.J[k].position.copy(from.J[k].position); } }
