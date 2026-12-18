// "What if the British had won the American Revolution?" — cartoon history explainer style:
// big round heads with simple faces, stick limbs, uniforms and tricornes, outlined flat backgrounds,
// a cream date banner, word-by-word captions with a yellow active word, comic action words and musket flashes.
// Canvas 2D, 1080x1920. Contract: window.renderFrame(t), window.READY. Every frame depends only on t.
const W = 1080, H = 1920;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');

// ---------- utils ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const backOut = k => { const c = 2.2; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const q12 = t => Math.floor(t * 12) / 12;      // characters animate "on twos"

const INK = '#2b2118', YEL = '#ffd23f';
const COAT = { red: ['#d83a34', '#a52520'], blue: ['#2f62b8', '#1f4585'], brown: ['#8d5d2e', '#6a431f'], black: ['#34343c', '#202026'],
  green: ['#4b8a4f', '#356a39'], gold: ['#2f62b8', '#1f4585'], grey: ['#7d7f86', '#5d5f66'], cream: ['#e8dcc0', '#c9b995'] };
const SKIN = ['#f3c99a', '#e0ac69', '#c68642', '#8d5524', '#f6d5b5', '#b87a48'];

let EV = null, TL = null;

// ---------- 3D-look helpers: every round thing is lit from the top-left ----------
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function shade(h, k) { const [r, g, b] = hex2rgb(h); const f = c => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)); return `rgb(${f(r)},${f(g)},${f(b)})`; }
function ballGrad(x, y, r, base, hi = .45, lo = -.38) { const g = ctx.createRadialGradient(x - r * .38, y - r * .42, r * .05, x - r * .1, y - r * .1, r * 1.18);
  g.addColorStop(0, shade(base, hi)); g.addColorStop(.42, base); g.addColorStop(1, shade(base, lo)); return g; }
function ball(x, y, r, base, lw = 5, hi, lo) { ctx.beginPath(); ctx.arc(x, y, Math.max(.1, r), 0, Math.PI * 2); path(ballGrad(x, y, r, base, hi, lo), INK, lw); }
function sideGrad(x0, x1, base, lit = .28, dark = -.34) { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, shade(base, lit)); g.addColorStop(.45, base); g.addColorStop(1, shade(base, dark)); return g; }
function vertGrad(y0, y1, base, lit = .25, dark = -.3) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, shade(base, lit)); g.addColorStop(1, shade(base, dark)); return g; }
function spec(x, y, rx, ry, a = .55) { ctx.save(); ctx.globalAlpha *= a; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, -.6, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore(); }
let GRASS = null;
function buildGrass() { // baked ground texture: soft value noise + grass blades, used with soft-light
  GRASS = document.createElement('canvas'); GRASS.width = 1080; GRASS.height = 1200; const g = GRASS.getContext('2d'); const r = rng(5150);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 1080, 1200);
  for (let i = 0; i < 900; i++) { const x = r() * 1080, y = r() * 1200, rr = 20 + r() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    const v = r() < .5 ? '255,255,255' : '0,0,0'; gr.addColorStop(0, `rgba(${v},${.05 + r() * .07})`); gr.addColorStop(1, `rgba(${v},0)`); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  for (let i = 0; i < 5200; i++) { const y = Math.pow(r(), .7) * 1200, x = r() * 1080, sc = .35 + y / 1200 * 1.3, h = (6 + r() * 10) * sc;
    g.strokeStyle = r() < .55 ? `rgba(0,0,0,${.16 + r() * .14})` : `rgba(255,255,255,${.16 + r() * .16})`; g.lineWidth = 1.2 * sc; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - .5) * 4 * sc, y - h * .6, x + (r() - .5) * 8 * sc, y - h); g.stroke(); }
}

// ---------- drawing primitives ----------
function path(fill, stroke = INK, lw = 5) { if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke && lw) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); } }
function circ(x, y, r, fill, stroke = INK, lw = 5) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); path(fill, stroke, lw); }
function seg(x1, y1, x2, y2, c, lw) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke(); }
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function ell(x, y, rx, ry, fill, stroke = INK, lw = 4) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, Math.PI * 2); path(fill, stroke, lw); }

// two-bone IK: shoulder → hand, returns elbow (bends "down/back")
function ik(sx, sy, hx, hy, a, b, bend = 1) {
  const dx = hx - sx, dy = hy - sy; let d = Math.hypot(dx, dy); d = Math.min(d, a + b - 0.01);
  const ang = Math.atan2(dy, dx), cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), A = Math.acos(cosA) * bend;
  return [sx + a * Math.cos(ang + A), sy + a * Math.sin(ang + A)];
}

// ---------- the character ----------
const fxH = s => 10 * s;
let NOW = 0;
// o: {x, y(feet), s, coat, hat, skin, face, pose, phase, flip, rot, gun, wig, bald, glasses, alpha, jit, mouth}
function guy(o) {
  const s = o.s || 1; ctx.save(); ctx.translate(o.x, o.y); if (o.flip) ctx.scale(-1, 1);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  if (o.rot) { ctx.translate(0, -60 * s); ctx.rotate(o.rot); ctx.translate(0, 60 * s); }
  const ph = o.phase || 0, pose = o.pose || 'stand', lw = Math.max(2.2, 4.4 * s), limb = Math.max(2.5, 6.5 * s);
  const [c1, c2] = COAT[o.coat || 'red'];
  let lean = 0, bob = 0, jx = 0;
  if (pose === 'charge' || pose === 'walk' || pose === 'run') bob = -Math.abs(Math.sin(ph)) * 8 * s;
  if (pose === 'charge') lean = 0.18; if (pose === 'run') lean = 0.12;
  if (pose === 'shiver') jx = (o.jit || 0) * 3 * s;
  const seed = o.seed ?? (o.x * .37 + o.y * .11);
  if (['stand', 'aim', 'ready', 'cross', 'point', 'shrug', 'flag', 'surrender', 'argue', 'give', 'wave', 'stamp', 'slump'].includes(pose)) bob += Math.sin(NOW * 3.2 + seed) * 2.2 * s;
  if (pose === 'lunge') { lean = 0.2 + (o.thrust || 0) * .15; bob = -Math.abs(Math.sin(ph)) * 4 * s; }
  if (pose === 'bow') lean = 0.5; if (pose === 'slump') lean = 0.22;
  const rc = o.recoil || 0; lean -= rc * .08;
  ctx.translate(jx - rc * 6 * s, bob);
  const res = { muzzle: null, head: null };
  // contact shadow (soft) + a long cast shadow away from the light
  ctx.save(); { const g = ctx.createRadialGradient(0, -bob, 0, 0, -bob, 60 * s); g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -bob, 60 * s, 13 * s, 0, 0, 7); ctx.fill(); }
  ctx.globalAlpha *= .13; ctx.beginPath(); ctx.ellipse((o.flip ? -1 : 1) * 70 * s, -bob + 4 * s, 80 * s, 12 * s, 0, 0, 7); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
  // legs
  const hipY = -92 * s; let la = 0, lb = 0;
  if (pose === 'walk' || pose === 'charge' || pose === 'run' || pose === 'lunge') { const amp = pose === 'walk' ? 0.38 : 0.6; la = Math.sin(ph) * amp; lb = -la; }
  if (pose === 'cheer' && o.jump) { la = 0.25; lb = -0.25; }
  for (const [ang, dx] of [[la, -11], [lb, 11]]) {
    const fx = dx * s + Math.sin(ang) * 92 * s, fy = hipY + Math.cos(ang) * 92 * s - bob * 0;
    seg(dx * s * .6, hipY, fx, fy, INK, limb * 1.25); seg(dx * s * .6 - 1.2 * s, hipY, fx - 1.2 * s, fy, '#5b5b66', limb * .45); seg(fx, fy, fx + 13 * s, fy, INK, limb * 1.3);
  }
  ctx.rotate(lean);
  // torso (coat)
  const tw = 58 * s, th = 86 * s, ty = hipY - th + 6 * s;
  rrect(-tw / 2, ty, tw, th, 16 * s); path(sideGrad(-tw / 2, tw / 2, c1), INK, lw);
  if (['red', 'blue', 'gold'].includes(o.coat || 'red')) { // white cross belts
    ctx.save(); rrect(-tw / 2, ty, tw, th, 16 * s); ctx.clip();
    seg(-tw / 2, ty + 6 * s, tw / 2, ty + th - 8 * s, '#f4f1e8', 9 * s); seg(tw / 2, ty + 6 * s, -tw / 2, ty + th - 8 * s, '#f4f1e8', 9 * s); ctx.restore();
        { const g = ctx.createLinearGradient(-tw / 2, 0, tw / 2, 0); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); rrect(-tw / 2, ty, tw, th, 16 * s); ctx.fillStyle = g; ctx.fill(); }
    rrect(-tw / 2, ty, tw, th, 16 * s); path(null, INK, lw);
  } else { seg(-tw / 2 + 4 * s, hipY - 22 * s, tw / 2 - 4 * s, hipY - 22 * s, c2, 7 * s); seg(0, ty + 10 * s, 0, hipY - 4 * s, c2, 3 * s); }
  if (o.coat === 'gold') { seg(-tw / 2 + 3 * s, ty + 6 * s, -tw / 2 + 3 * s, ty + 20 * s, '#e8c040', 6 * s); seg(tw / 2 - 3 * s, ty + 6 * s, tw / 2 - 3 * s, ty + 20 * s, '#e8c040', 6 * s); }
  // arms (hand targets per pose, facing +x)
  const shY = ty + 14 * s, shL = [-tw / 2 + 6 * s, shY], shR = [tw / 2 - 6 * s, shY];
  let hL = [-30 * s, hipY + 4 * s], hR = [30 * s, hipY + 4 * s], gun = null; const sw = Math.sin(ph);
  switch (pose) {
    case 'walk': hL = [-20 * s - sw * 26 * s, hipY + 2 * s]; hR = [20 * s + sw * 26 * s, hipY + 2 * s]; break;
    case 'aim': hL = [44 * s, shY + 8 * s]; hR = [12 * s, shY + 14 * s]; gun = [-26 * s, shY + 16 * s, 150 * s, shY - 2 * s]; break;
    case 'charge': hL = [56 * s, shY + 26 * s]; hR = [16 * s, shY + 30 * s]; gun = [-30 * s, shY + 34 * s, 160 * s, shY + 10 * s]; break;
    case 'ready': hL = [26 * s, shY + 40 * s]; hR = [8 * s, hipY + 4 * s]; gun = [14 * s, hipY + 20 * s, 34 * s, shY - 90 * s]; break;
    case 'cheer': hL = [-46 * s, ty - 70 * s]; hR = [46 * s, ty - 74 * s + Math.sin(ph * 2) * 8 * s]; if (o.gun) gun = [46 * s, ty + 20 * s, 52 * s, ty - 160 * s]; break;
    case 'surrender': hL = [-50 * s, ty - 66 * s]; hR = [50 * s, ty - 66 * s]; break;
    case 'shiver': hL = [14 * s, shY + 22 * s]; hR = [-14 * s, shY + 26 * s]; break;
    case 'cross': hL = [16 * s, shY + 24 * s]; hR = [-16 * s, shY + 28 * s]; break;
    case 'shrug': hL = [-74 * s, shY - 4 * s]; hR = [74 * s, shY - 4 * s]; break;
    case 'point': hR = [96 * s, shY - 10 * s]; hL = [-24 * s, hipY]; break;
    case 'tied': hL = [6 * s, hipY - 6 * s]; hR = [-6 * s, hipY - 6 * s]; break;
    case 'fall': hL = [-60 * s, ty - 30 * s]; hR = [60 * s, ty - 40 * s]; break;
    case 'flag': hL = [-28 * s, hipY]; hR = [34 * s, shY - 40 * s]; break;
    case 'run': hL = [-30 * s - sw * 30 * s, shY + 20 * s]; hR = [30 * s + sw * 30 * s, shY + 20 * s]; break;
    case 'lunge': { const th_ = (o.thrust || 0) * 46 * s; hL = [56 * s + th_, shY + 24 * s]; hR = [16 * s + th_, shY + 30 * s]; gun = [-30 * s + th_, shY + 32 * s, 160 * s + th_, shY + 12 * s]; break; }
    case 'bow': hL = [-10 * s, hipY + 10 * s]; hR = [16 * s, hipY + 12 * s]; break;
    case 'slump': hL = [-14 * s, hipY + 22 * s]; hR = [20 * s, hipY + 22 * s]; break;
    case 'argue': hR = [70 * s, shY - 30 * s + Math.sin(ph * 1.7) * 26 * s]; hL = [-40 * s, shY + 10 * s + Math.cos(ph * 1.3) * 16 * s]; break;
    case 'wave': hR = [50 * s, ty - 60 * s]; hR[0] += Math.sin(ph * 2) * 16 * s; break;
    case 'give': hR = [86 * s, shY + 10 * s]; hL = [-24 * s, hipY]; break;
    case 'stamp': hR = [40 * s, shY - 70 * s + (o.k || 0) * 110 * s]; hL = [-24 * s, hipY]; break;
  }
  if (gun && rc) { gun = [gun[0] - 16 * s * rc, gun[1] + 4 * s * rc, gun[2] - 16 * s * rc, gun[3] - 26 * s * rc]; hL = [hL[0] - 14 * s * rc, hL[1] - 12 * s * rc]; hR = [hR[0] - 16 * s * rc, hR[1]]; }
  if (o.gun === false) gun = null;
  if (o.gun && !gun && (pose === 'stand' || pose === 'walk')) { hR = [26 * s, hipY - 6 * s]; gun = [22 * s, hipY + 14 * s, 30 * s, shY - 96 * s]; }
  const drawGun = () => { if (!gun) return; const [x1, y1, x2, y2] = gun; const k = .62, mx = lerp(x1, x2, k), my = lerp(y1, y2, k);
    seg(x1, y1, mx, my, INK, 11 * s); seg(x1, y1, mx, my, '#7a4c24', 8 * s); seg(x1, y1 - 1.5 * s, mx, my - 1.5 * s, '#a8723e', 2.5 * s); seg(mx, my, x2, y2, INK, 7 * s); seg(mx, my, x2, y2, '#8d9099', 4 * s);
    const ex = x2 + (x2 - x1) * .12, ey = y2 + (y2 - y1) * .12; seg(x2, y2, ex, ey, '#c9ccd2', 3 * s); const P = ctx.getTransform().transformPoint(new DOMPoint(x2, y2)); res.muzzle = [P.x, P.y]; };
  const back = pose === 'aim' || pose === 'charge';
  if (!back) drawGun();
  for (const [S, Hd] of [[shL, hL], [shR, hR]]) {
    const e = ik(S[0], S[1], Hd[0], Hd[1], 40 * s, 40 * s, Hd[0] < S[0] ? -1 : 1);
    ctx.beginPath(); ctx.moveTo(S[0], S[1]); ctx.lineTo(e[0], e[1]); ctx.lineTo(Hd[0], Hd[1]); ctx.strokeStyle = INK; ctx.lineWidth = limb * 1.25; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.strokeStyle = shade(c1, .05); ctx.lineWidth = limb * .5; ctx.stroke();
    ball(Hd[0], Hd[1], 7.5 * s, o.skin || SKIN[0], lw * .7);
  }
  if (back) drawGun();
  if (pose === 'give') { seg(hR[0], hR[1], hR[0] + 90 * s, hR[1] - 8 * s, INK, 9 * s); seg(hR[0], hR[1], hR[0] + 90 * s, hR[1] - 8 * s, '#d9dde4', 5 * s); seg(hR[0] + 4 * s, hR[1] - 14 * s, hR[0] - 2 * s, hR[1] + 14 * s, '#c9a030', 6 * s); }
  if (pose === 'stamp') { rrect(hR[0] - 16 * s, hR[1], 32 * s, 40 * s, 6 * s); path('#7a4c24', INK, 3 * s); rrect(hR[0] - 24 * s, hR[1] + 36 * s, 48 * s, 14 * s, 4 * s); path('#c8282e', INK, 3 * s); }
  if (pose === 'tied') { for (let i = 0; i < 3; i++) seg(-12 * s, hipY - 12 * s + i * 6 * s, 12 * s, hipY - 2 * s + i * 6 * s, '#b88a4a', 4 * s); if (o.rope) seg(0, hipY - 4 * s, o.rope * s, hipY + 10 * s, '#b88a4a', 3.5 * s); }
  // head
  const hr = 52 * s, hy = ty - hr + 6 * s;
  ctx.save(); if (o.tilt) { ctx.translate(0, ty); ctx.rotate(o.tilt); ctx.translate(0, -ty); }
  if (o.wig) { circ(-hr * .82, hy + 6 * s, 18 * s, '#f2f0ea', INK, lw * .8); circ(hr * .82, hy + 6 * s, 18 * s, '#f2f0ea', INK, lw * .8); }
  ball(0, hy, hr, o.skin || SKIN[0], lw, .32, -.3); spec(-hr * .38, hy - hr * .45, hr * .2, hr * .11, .35);
  { ctx.save(); ctx.globalAlpha *= .22; ell(fxH(s) - 27 * s, hy + 12 * s, 9 * s, 5 * s, '#ff6b6b', null, 0); ell(fxH(s) + 27 * s, hy + 12 * s, 9 * s, 5 * s, '#ff6b6b', null, 0); ctx.restore(); }
  if (o.wig) { ctx.beginPath(); ctx.arc(0, hy, hr, Math.PI * 1.05, Math.PI * 1.95); ctx.quadraticCurveTo(0, hy - hr * .55, -hr * .99, hy - hr * .2); path('#f2f0ea', INK, lw * .8); }
  if (o.bald) { ctx.beginPath(); ctx.arc(0, hy, hr, Math.PI * .85, Math.PI * 1.12); path(null, '#cfcac0', 9 * s); ctx.beginPath(); ctx.arc(0, hy, hr, Math.PI * 1.88, Math.PI * 2.15); path(null, '#cfcac0', 9 * s); }
  // face (looks toward +x)
  const fx = 10 * s, face = o.face || 'neutral';
  const ex1 = fx - 15 * s, ex2 = fx + 15 * s, ey = hy - 4 * s;
  if (face === 'happy' || face === 'cheer') { for (const ex of [ex1, ex2]) { ctx.beginPath(); ctx.arc(ex, ey + 3 * s, 6 * s, Math.PI * 1.1, Math.PI * 1.9); path(null, INK, 3.4 * s); } }
  else if (((NOW + seed * 1.7) % 3.3 + 3.3) % 3.3 < .13 || o.eyes === 'closed') { seg(ex1 - 5 * s, ey, ex1 + 5 * s, ey, INK, 3 * s); seg(ex2 - 5 * s, ey, ex2 + 5 * s, ey, INK, 3 * s); }
  else { ell(ex1 + (o.look || 0) * 3 * s, ey, 4.6 * s, 6.4 * s, INK, null, 0); ell(ex2 + (o.look || 0) * 3 * s, ey, 4.6 * s, 6.4 * s, INK, null, 0); }
  if (face === 'angry' || face === 'shout') { seg(ex1 - 7 * s, ey - 15 * s, ex1 + 6 * s, ey - 9 * s, INK, 3.6 * s); seg(ex2 + 7 * s, ey - 15 * s, ex2 - 6 * s, ey - 9 * s, INK, 3.6 * s); }
  if (face === 'sad' || face === 'cold') { seg(ex1 - 7 * s, ey - 10 * s, ex1 + 6 * s, ey - 15 * s, INK, 3.4 * s); seg(ex2 + 7 * s, ey - 10 * s, ex2 - 6 * s, ey - 15 * s, INK, 3.4 * s); }
  if (o.glasses) { circ(ex1, ey, 10 * s, null, INK, 2.6 * s); circ(ex2, ey, 10 * s, null, INK, 2.6 * s); seg(ex1 + 10 * s, ey, ex2 - 10 * s, ey, INK, 2.6 * s); }
  const my = hy + 22 * s;
  if (o.talk != null) { const k = clamp(o.talk); ell(fx, my + 2 * s, 9 * s, (2.5 + 11 * k) * s, '#5a1a14', INK, 3 * s); if (k > .3) ell(fx, my + 2 * s + (6 * k) * s, 5 * s, 3 * s * k, '#d0534a', null, 0); }
  else if (face === 'shout' || face === 'cheer' || o.mouth === 'open') { ell(fx, my, 9 * s, 12 * s, '#5a1a14', INK, 3 * s); ell(fx, my + 6 * s, 5 * s, 3.5 * s, '#d0534a', null, 0); }
  else if (face === 'happy') { ctx.beginPath(); ctx.arc(fx, my - 6 * s, 12 * s, Math.PI * .15, Math.PI * .85); path(null, INK, 3.6 * s); }
  else if (face === 'sad') { ctx.beginPath(); ctx.arc(fx, my + 8 * s, 10 * s, Math.PI * 1.2, Math.PI * 1.8); path(null, INK, 3.6 * s); }
  else if (face === 'cold') { ctx.beginPath(); for (let i = 0; i <= 6; i++) { const xx = fx - 12 * s + i * 4 * s, yy = my + ((i % 2) ? -3 : 3) * s; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } path(null, INK, 3 * s); }
  else seg(fx - 8 * s, my, fx + 8 * s, my, INK, 3.6 * s);
  // hats
  const top = hy - hr;
  if (o.hat === 'tricorne' || o.hat === 'bicorne') {
    const big = o.hat === 'bicorne' ? 1.25 : 1, wv = 66 * s * big;
    ctx.beginPath(); ctx.moveTo(-wv, top + 26 * s); ctx.quadraticCurveTo(-wv * .7, top - 40 * s * big, 0, top - 30 * s * big);
    ctx.quadraticCurveTo(wv * .7, top - 40 * s * big, wv, top + 26 * s); ctx.quadraticCurveTo(0, top + 2 * s, -wv, top + 26 * s); path(ballGrad(-10 * s, top - 6 * s, wv, '#2c2c34', .3, -.4), INK, lw);
    ctx.beginPath(); ctx.moveTo(-wv * .92, top + 22 * s); ctx.quadraticCurveTo(0, top - 1 * s, wv * .92, top + 22 * s); path(null, o.trim || '#e9e3d0', 3 * s);
    if (o.hat === 'bicorne') circ(10 * s, top - 6 * s, 9 * s, o.cockade || '#f4f1e8', INK, 2.5 * s);
  } else if (o.hat === 'cap') { ctx.beginPath(); ctx.arc(0, top + 30 * s, hr * .98, Math.PI * 1.08, Math.PI * 1.92); ctx.closePath(); path(ballGrad(0, top + 10 * s, hr, '#5a4632'), INK, lw); }
  else if (o.hat === 'top') { rrect(-34 * s, top - 62 * s, 68 * s, 74 * s, 4 * s); path(sideGrad(-34 * s, 34 * s, '#2a2a30', .35, -.4), INK, lw); rrect(-52 * s, top + 4 * s, 104 * s, 14 * s, 7 * s); path('#232327', INK, lw); }
  else if (o.hat === 'crown') { ctx.beginPath(); ctx.moveTo(-36 * s, top + 16 * s); ctx.lineTo(-40 * s, top - 30 * s); ctx.lineTo(-18 * s, top - 8 * s); ctx.lineTo(0, top - 40 * s); ctx.lineTo(18 * s, top - 8 * s); ctx.lineTo(40 * s, top - 30 * s); ctx.lineTo(36 * s, top + 16 * s); ctx.closePath(); path(sideGrad(-40 * s, 40 * s, '#f2c23a', .4, -.35), INK, lw); }
  { const P = ctx.getTransform().transformPoint(new DOMPoint(0, top - 30 * s)); res.head = [P.x, P.y]; }
  ctx.restore();
  ctx.restore();
  return res;
}

// ---------- effects ----------
function burst(x, y, age, size = 1) {
  if (age < 0 || age > 1.3) return;
  // smoke
  const r = rng(Math.floor(x * 7 + y)); ctx.save();
  for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = (20 + r() * 40) * (0.4 + age) * size; const k = clamp(age / 1.3);
    ctx.globalAlpha = (1 - k) * 0.55; circ(x + Math.cos(a) * d, y + Math.sin(a) * d * .6 - age * 30, (18 + r() * 16) * (0.6 + age) * size, '#e9e6df', null, 0); }
  ctx.restore();
  if (age > 0.38) return;
  const k = age / 0.38, R = (60 + 120 * Math.sqrt(k)) * size; ctx.save(); ctx.globalAlpha = 1 - k * k;
  const g = ctx.createRadialGradient(x, y, 0, x, y, R * 1.1); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(.35, 'rgba(255,230,120,.75)'); g.addColorStop(1, 'rgba(255,200,60,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 1.1, 0, 7); ctx.fill();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + r() * .3, r1 = R * .25, r2 = R * (i % 2 ? .75 : 1.15);
    seg(x + Math.cos(a) * r1, y + Math.sin(a) * r1, x + Math.cos(a) * r2, y + Math.sin(a) * r2, i % 3 ? '#fff6d0' : '#ffb020', (i % 2 ? 5 : 9) * size); }
  circ(x, y, 26 * size * (1 - k * .5), '#ffffff', null, 0); ctx.restore();
}
function cloud(x, y, sc) { ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.beginPath();
  ctx.moveTo(-90, 20); ctx.arc(-60, 0, 32, Math.PI * .7, Math.PI * 1.6); ctx.arc(-10, -22, 42, Math.PI * 1.1, Math.PI * 1.9); ctx.arc(45, -6, 34, Math.PI * 1.3, Math.PI * 2.1); ctx.arc(80, 10, 18, Math.PI * 1.4, Math.PI * .5); ctx.closePath();
  { const g = ctx.createLinearGradient(0, -64, 0, 22); g.addColorStop(0, '#ffffff'); g.addColorStop(.6, '#f4f7fb'); g.addColorStop(1, '#dbe3ee'); path(g, INK, 4.5); } ctx.restore(); }
function bird(x, y, s) { ctx.beginPath(); ctx.moveTo(x - 10 * s, y); ctx.quadraticCurveTo(x - 4 * s, y - 6 * s, x, y); ctx.quadraticCurveTo(x + 4 * s, y - 6 * s, x + 10 * s, y); path(null, INK, 2.2); }
function sky(c0, c1, hz = 780) { const g = ctx.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(-200, -200, W + 400, hz + 210); }
function ground(c0, c1, hz = 780) { const g = ctx.createLinearGradient(0, hz, 0, H); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(-200, hz, W + 400, H - hz + 200);
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = .9; ctx.drawImage(GRASS, 0, hz, W, H - hz + 60); ctx.drawImage(GRASS, -1080, hz, W, H - hz + 60); ctx.drawImage(GRASS, 1080, hz, W, H - hz + 60); ctx.restore();
  { const h = ctx.createLinearGradient(0, hz - 140, 0, hz + 120); h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(.55, 'rgba(255,250,240,.22)'); h.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = h; ctx.fillRect(-200, hz - 140, W + 400, 260); }
  seg(-200, hz, W + 200, hz, 'rgba(43,33,24,.35)', 3); }
function bottomShade() { const g = ctx.createLinearGradient(0, 1150, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); ctx.fillStyle = g; ctx.fillRect(0, 1150, W, H - 1150); }
function treeRow(y, seed, cols, r0 = 34) { const r = rng(seed); for (let x = -60; x < W + 80;) { const rr = r0 * (0.7 + r() * .6); ball(x, y - rr * .5, rr, cols[Math.floor(r() * cols.length)], 4, .35, -.4); x += rr * 1.35; } }
function mountains(y, seed, col = '#8d9bb0', snow = '#ffffff') { const r = rng(seed); let x = -100;
  while (x < W + 100) { const w = 260 + r() * 220, h = 150 + r() * 140; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y - h); ctx.lineTo(x + w, y); ctx.closePath(); path(vertGrad(y - h, y, col, .12, -.05), INK, 4);
    ctx.beginPath(); ctx.moveTo(x + w / 2, y - h); ctx.lineTo(x + w, y); ctx.lineTo(x + w * .58, y); ctx.closePath(); ctx.fillStyle = 'rgba(20,30,60,.22)'; ctx.fill();
    if (snow) { ctx.beginPath(); ctx.moveTo(x + w / 2, y - h); ctx.lineTo(x + w / 2 - w * .16, y - h * .68); ctx.lineTo(x + w / 2 - w * .04, y - h * .74); ctx.lineTo(x + w / 2 + w * .05, y - h * .64); ctx.lineTo(x + w / 2 + w * .16, y - h * .68); ctx.closePath(); path(snow, INK, 3.5); }
    x += w * .62; } }
function house(x, y, s, wall = '#f6f3ea', roof = '#c2463a') { ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  rrect(-70, -90, 140, 90, 3); path(sideGrad(-70, 70, wall, .1, -.22), INK, 5); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(-68, -88, 136, 12); ctx.beginPath(); ctx.moveTo(-86, -86); ctx.lineTo(0, -150); ctx.lineTo(86, -86); ctx.closePath(); path(sideGrad(-86, 86, roof, .2, -.3), INK, 5);
  rrect(-18, -50, 36, 50, 3); path('#7a5230', INK, 4); rrect(-56, -66, 26, 24, 2); path('#9fc6dd', INK, 4); rrect(30, -66, 26, 24, 2); path('#9fc6dd', INK, 4); ctx.restore(); }
function church(x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); rrect(-24, -170, 48, 170, 2); path('#f6f3ea', INK, 5);
  ctx.beginPath(); ctx.moveTo(-30, -166); ctx.lineTo(0, -240); ctx.lineTo(30, -166); ctx.closePath(); path('#c2463a', INK, 5); rrect(-10, -140, 20, 28, 10); path('#3b3b40', INK, 3); ctx.restore(); }
function flagUnion(x, y, w, h, wave, modern) { // pole at x, flag top-left at (x, y)
  ctx.save(); ctx.translate(x, y); const pts = 10; const wv = i => Math.sin(wave + i * .9) * h * .06 * (i / pts);
  ctx.beginPath(); ctx.moveTo(0, 0); for (let i = 0; i <= pts; i++) ctx.lineTo(w * i / pts, wv(i)); for (let i = pts; i >= 0; i--) ctx.lineTo(w * i / pts, h + wv(i)); ctx.closePath();
  ctx.save(); ctx.clip(); ctx.fillStyle = '#1f3d8a'; ctx.fillRect(-5, -20, w + 10, h + 40);
  seg(0, 0, w, h, '#fff', h * .2); seg(w, 0, 0, h, '#fff', h * .2); if (modern) { seg(0, 0, w, h, '#c8282e', h * .07); seg(w, 0, 0, h, '#c8282e', h * .07); }
  seg(w / 2, -20, w / 2, h + 20, '#fff', h * .32); seg(0, h / 2, w, h / 2, '#fff', h * .32); seg(w / 2, -20, w / 2, h + 20, '#c8282e', h * .19); seg(0, h / 2, w, h / 2, '#c8282e', h * .19);
  ctx.restore(); path(null, INK, 4); ctx.restore(); }
function pole(x, y0, y1) { seg(x, y0, x, y1, INK, 11); seg(x, y0, x, y1, '#8a6a44', 6); circ(x, y1, 8, '#e5c04a', INK, 3); }
function ship(x, y, s, tint = '#7a5230') { ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(-120, -20); ctx.lineTo(120, -20); ctx.lineTo(90, 30); ctx.lineTo(-95, 30); ctx.closePath(); path(tint, INK, 5);
  seg(-100, 0, 100, 0, '#e8c040', 5); for (const mx of [-50, 10, 60]) { seg(mx, -20, mx, -190, INK, 6);
    ctx.beginPath(); ctx.moveTo(mx - 45, -170); ctx.quadraticCurveTo(mx - 8, -140, mx - 40, -90); ctx.lineTo(mx + 42, -90); ctx.quadraticCurveTo(mx + 10, -140, mx + 45, -170); ctx.closePath(); path('#f4efe2', INK, 4); }
  ctx.beginPath(); ctx.moveTo(60, -190); ctx.lineTo(95, -180); ctx.lineTo(60, -170); path('#2f62b8', INK, 3); ctx.restore(); }
function cannon(x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-.2); rrect(-80, -24, 160, 44, 20); path('#3f4046', INK, 5); circ(80, -2, 14, '#222', INK, 4); ctx.rotate(.2);
  circ(-10, 20, 36, '#8a5a2e', INK, 5); circ(-10, 20, 8, '#5a3a1e', INK, 3); ctx.restore(); }
function bigX(x, y, r, k) { if (k <= 0) return; ctx.save(); ctx.globalAlpha = clamp(k * 3); const e = backOut(clamp(k * 2.5)); ctx.translate(x, y); ctx.scale(e, e);
  seg(-r, -r, r, r, INK, 46); seg(r, -r, -r, r, INK, 46); seg(-r, -r, r, r, '#e53a2f', 30); seg(r, -r, -r, r, '#e53a2f', 30); ctx.restore(); }
function snowfall(t, seed, n) { const r = rng(seed); ctx.save(); for (let i = 0; i < n; i++) { const x0 = r() * W, sp = 60 + r() * 80, ph = r() * 1000, sz = 3 + r() * 6;
  const y = ((ph + t * sp) % (H + 40)) - 20, x = x0 + Math.sin(t * 1.3 + i) * 18; ctx.globalAlpha = .85; circ(x, y, sz, '#ffffff', null, 0); } ctx.restore(); }

// ---------- overlay: banner, captions, action words, progress ----------
function stroked(txt, x, y, size, font, fill, outline, olw, align = 'center') {
  ctx.font = `${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.strokeStyle = outline; ctx.lineWidth = olw; ctx.strokeText(txt, x, y); ctx.fillStyle = fill; ctx.fillText(txt, x, y);
}
function banner(t) {
  let cur = EV.banners[0], since = 0; for (const b of EV.banners) if (t >= b[0]) { cur = b; since = t - b[0]; }
  const txt = cur[1]; ctx.save(); ctx.font = '78px Bangers'; const tw = ctx.measureText(txt).width + 70, bh = 104, x = W / 2, y = 190;
  const k = cur[0] === 0 ? 1 : backOut(clamp(since / 0.32)); ctx.translate(x, y); ctx.scale(k, k);
  rrect(-tw / 2 + 9, -bh / 2 + 10, tw, bh, 18); ctx.fillStyle = 'rgba(30,20,10,.55)'; ctx.fill();
  rrect(-tw / 2, -bh / 2, tw, bh, 18); path('#f5e8c8', INK, 7);
  rrect(-tw / 2 + 9, -bh / 2 + 9, tw - 18, bh - 18, 12); path(null, 'rgba(43,33,24,.25)', 2.5);
  ctx.font = '78px Bangers'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText(txt, 0, 6);
  ctx.restore();
}
let CHUNKS = [];
function buildChunks() { // 1–3 words per caption chunk, break on punctuation
  for (const l of TL.lines) { let cur = [];
    const flush = () => { if (cur.length) CHUNKS.push(cur); cur = []; };
    for (const w of l.words) { cur.push(w); const len = cur.map(x => x.w).join(' ').length;
      if (/[.,?!]$/.test(w.w) || cur.length >= 3 || len > 14) flush(); }
    flush(); }
  for (let i = 0; i < CHUNKS.length; i++) { const c = CHUNKS[i]; c.t0 = c[0].start - 0.05; const nx = CHUNKS[i + 1]; if (i === 0) c.t0 = -1; c.t1 = nx ? Math.min(nx[0].start - 0.05, c[c.length - 1].end + 0.9) : c[c.length - 1].end + 1.2; }
}
function captions(t) {
  const c = CHUNKS.find(c => t >= c.t0 && t < c.t1); if (!c) return;
  const k = c === CHUNKS[0] ? 1 : backOut(clamp((t - c.t0) / 0.18)); const size = 96, y = 1450; ctx.save(); ctx.font = `${size}px LilitaOne`;
  const words = c.map(w => w.w.toUpperCase()); const sp = 24, widths = words.map(w => ctx.measureText(w).width), tot = widths.reduce((a, b) => a + b, 0) + sp * (words.length - 1);
  let lines = [[0, words.length]]; if (tot > W - 120 && words.length > 1) { const m = Math.ceil(words.length / 2); lines = [[0, m], [m, words.length]]; }
  ctx.translate(W / 2, y); ctx.scale(k, k);
  lines.forEach(([a, b], li) => { const ws = widths.slice(a, b), lw = ws.reduce((p, q) => p + q, 0) + sp * (b - a - 1); let x = -lw / 2; const yy = (li - (lines.length - 1) / 2) * size * 1.05;
    for (let i = a; i < b; i++) { const active = t >= c[i].start - 0.04 && (i === c.length - 1 || t < c[i + 1].start - 0.04);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowOffsetY = 6; ctx.shadowBlur = 6; stroked(words[i], x, yy, size, 'LilitaOne', active ? YEL : '#ffffff', '#111', 16, 'left'); ctx.restore();
      stroked(words[i], x, yy, size, 'LilitaOne', active ? YEL : '#ffffff', '#111', 16, 'left'); x += widths[i] + sp; } });
  ctx.restore();
}
function actionWords(t) {
  for (const [t0, t1, txt, x, y, rot] of EV.actions) { if (t < t0 || t > t1 + 0.15) continue;
    const k = backOut(clamp((t - t0) / 0.22)), out = 1 - clamp((t - t1) / 0.15); const wob = Math.sin((t - t0) * 9) * .025;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180 + wob); ctx.scale(k * out, k * out); const size = txt.length > 12 ? 96 : 130;
    ctx.save(); ctx.translate(8, 10); stroked(txt, 0, 0, size, 'Bangers', 'rgba(0,0,0,.5)', 'rgba(0,0,0,.5)', 22); ctx.restore();
    stroked(txt, 0, 0, size, 'Bangers', YEL, INK, 18); ctx.lineWidth = 0; ctx.restore(); }
}
function progress(t) { const k = clamp(t / EV.duration); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, H - 12, W, 12); ctx.fillStyle = YEL; ctx.fillRect(0, H - 12, W * k, 12); }


// ---------- cast system: ids, talking, recoil, hits ----------
let POS = {}, FX = [], SHOTS = [], SCENE_T0 = 0;
const hashId = id => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 97; };
function talkAmt(id, t) { for (const b of EV.bubbles) if (b[3] === id && t >= b[0] && t < b[1]) return .2 + .8 * rng(Math.floor(t * 12) * 7 + hashId(id) * 13)(); return null; }
function assignShots(t0, t1, sides) { SHOTS = []; for (const s of EV.shots) if (s.t >= t0 - .01 && s.t < t1) { const L = sides[s.side] || sides.L; if (L && L.length) SHOTS.push({ t: s.t, who: L[s.idx % L.length] }); } }
function G(id, o, t) {
  o = { ...o, seed: o.seed ?? hashId(id) };
  const tk = talkAmt(id, t); if (tk != null) o.talk = tk;
  let last = null; for (const sh of SHOTS) if (sh.who === id && t >= sh.t && t - sh.t < 1.3) last = sh;
  if (last && t - last.t < .3) { o.recoil = 1 - (t - last.t) / .3; if (!['aim', 'charge', 'lunge'].includes(o.pose)) o.pose = 'aim'; o.gun = true; }
  const h = EV.hits.find(h => h.who === id && t >= h.t && h.t >= SCENE_T0);
  if (h) { const a = t - h.t, f = clamp(a / .45), fwd = o.flip ? -1 : 1;
    o = { ...o, pose: 'fall', face: 'sad', gun: false, talk: null, x: o.x - fwd * 110 * f, y: o.y - Math.sin(f * Math.PI) * 70 * (o.s || 1), rot: -fwd * 1.5 * Math.min(1, f * 1.15), eyes: a > .5 ? 'closed' : undefined };
    if (a < .3) FX.push({ kind: 'hit', x: o.x + fwd * 40, y: o.y - 150 * (o.s || 1), age: a }); }
  const r = guy(o); POS[id] = r;
  if (last && r.muzzle) FX.push({ kind: 'shot', x: r.muzzle[0], y: r.muzzle[1], age: t - last.t });
  return r;
}
function cast(t, list) { list.slice().sort((a, b) => a.y - b.y).forEach(c => G(c.id, c, t)); }
function bubble(x, y, text, age) {
  const k = backOut(clamp(age / .2)); if (k <= 0) return; ctx.save(); ctx.font = '58px Bangers'; const tw = ctx.measureText(text).width + 56, bh = 86;
  const bx = clamp(x, tw / 2 + 24, W - tw / 2 - 24), by = Math.max(bh / 2 + 280, y - 70);
  ctx.translate(bx, by); ctx.scale(k, k);
  ctx.beginPath(); ctx.roundRect(-tw / 2, -bh / 2, tw, bh, 30); const tx = clamp(x - bx, -tw / 2 + 30, tw / 2 - 30);
  ctx.moveTo(tx - 16, bh / 2 - 2); ctx.lineTo(tx + (x - bx) * .1, bh / 2 + 34); ctx.lineTo(tx + 18, bh / 2 - 2);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.save(); ctx.translate(6, 8); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-tw / 2 + 3, -bh / 2 + 3, tw - 6, bh - 6, 27); ctx.fillStyle = '#fffaf0'; ctx.fill();
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 4); ctx.restore();
}
function drawBubbles(t) { for (const [t0, t1, txt, who] of EV.bubbles) if (t >= t0 && t < t1 + .1 && POS[who] && POS[who].head) { const out = 1 - clamp((t - t1) / .1); ctx.save(); ctx.globalAlpha = out; bubble(POS[who].head[0], POS[who].head[1], txt, t - t0); ctx.restore(); } }
function drawFX() { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const f of FX) { if (f.kind === 'shot') burst(f.x, f.y, f.age, .7); else { const k = f.age / .3; ctx.globalAlpha = 1 - k; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + f.age * 6; ctx.save(); ctx.translate(f.x + Math.cos(a) * 50 * (.5 + k), f.y + Math.sin(a) * 30 * (.5 + k)); ctx.rotate(a); stroked('★', 0, 0, 40, 'LilitaOne', YEL, INK, 6); ctx.restore(); } ctx.globalAlpha = 1; } }
  ctx.restore(); }
const M = n => EV.marks[n];
function row(pre, n, x0, x1, y, s, opts, seed) { const r = rng(seed), out = []; for (let i = 0; i < n; i++) out.push({ id: pre + i, x: lerp(x0, x1, n > 1 ? i / (n - 1) : .5) + (r() - .5) * 20, y: y + (r() - .5) * 16, s, skin: SKIN[Math.floor(r() * SKIN.length)], phase: r() * 6, ...opts }); return out; }
const walkTo = (x0, x1, t, a, b) => lerp(x0, x1, ss(a, b, t));

// ---------- scenes ----------
function sceneLexington(t, t0, t1) {
  sky('#f49a5e', '#fcd9a4'); circ(800, 700, 150, '#ffd86b', null, 0); ctx.save(); ctx.globalAlpha = .35; circ(800, 700, 210, '#fff1b0', null, 0); ctx.restore();
  cloud(230, 360 + Math.sin(t) * 4, .9); cloud(880 - t * 8, 300, .7);
  house(330, 790, 1.1); church(560, 790, 1.05); treeRow(790, 3, ['#4f9a45', '#3f8a3a', '#5aa64b']);
  ground('#8fd05a', '#2f7d2a');
  const lt = q12(t), adv = 30 * ss(0, 2.9, t);
  const back = [...row('mb', 7, 120, 420, 880, .36, { coat: 'brown', hat: 'tricorne', pose: 'aim', gun: true }, 13), ...row('rb', 7, 640, 980, 880, .36, { coat: 'red', hat: 'tricorne', pose: 'aim', flip: true, gun: true }, 14)];
  const mil = row('m', 5, 100, 330, 1000, .62, { coat: 'brown', hat: 'tricorne', pose: 'aim', face: 'angry', gun: true }, 11).map(g => ({ ...g, x: g.x + adv }));
  const red = row('r', 5, 720, 990, 1010, .62, { coat: 'red', hat: 'tricorne', pose: 'aim', face: 'angry', flip: true, gun: true }, 12).map(g => ({ ...g, x: g.x - adv }));
  assignShots(t0, t1, { L: ['M', 'm0', 'm1', 'm2', 'm4', 'mb1', 'mb4'], R: ['R', 'r0', 'r1', 'r3', 'r4', 'rb2', 'rb5'] });
  cast(lt, [...back, ...mil, ...red, { id: 'M', x: 250 + adv, y: 1250, s: 1.2, coat: 'brown', hat: 'tricorne', pose: 'aim', face: 'shout', gun: true, skin: SKIN[1] },
    { id: 'R', x: 850 - adv, y: 1260, s: 1.2, coat: 'red', hat: 'tricorne', pose: 'aim', face: 'angry', gun: true, flip: true, skin: SKIN[0] }]);
}
function saratogaBG(t) {
  sky('#8fc6ea', '#e6f1f3'); cloud(190 + t * 6, 330, .8); cloud(860 - t * 5, 420, .65); bird(640 + t * 30, 380 + Math.sin(t * 5) * 6, 1.4); bird(700 + t * 30, 350 + Math.sin(t * 5 + 1) * 6, 1.1);
  mountains(780, 21, '#8fa0b8'); treeRow(790, 22, ['#e9a347', '#d9772b', '#c9a33a', '#7aa346']); ground('#8bd05c', '#2f7d2a');
}
function sceneSaratoga(t, t0, t1) {
  saratogaBG(t); const lt = q12(t), bt = M('s2:battle') ?? (t0 + 1.1);
  const go = EV.hits.find(h => h.melee).t - .95, meet = go + .8;
  const back = [...row('bb', 8, 80, 480, 880, .36, { coat: 'brown', hat: 'tricorne', pose: 'aim', gun: true }, 33), ...row('rb', 8, 600, 1000, 880, .36, { coat: 'red', hat: 'tricorne', pose: 'aim', flip: true, gun: true }, 34)];
  const front = (side) => row(side, 5, side === 'b' ? 90 : 640, side === 'b' ? 440 : 990, 1110, .82, { coat: side === 'b' ? 'blue' : 'red', hat: 'tricorne', face: 'shout', gun: true, flip: side === 'r' }, side === 'b' ? 32 : 31)
    .map((g, i) => { const dir = side === 'b' ? 1 : -1, tx = 540 - dir * (40 + (4 - (side === 'b' ? i : 4 - i)) * 0) ; const run = ss(go, meet, t);
      const pairX = side === 'b' ? 200 + i * 175 : 320 + i * 175; const x = lerp(g.x, pairX, run);
      const fighting = t > meet; return { ...g, x, pose: t < go ? 'aim' : fighting ? 'lunge' : 'charge', thrust: fighting ? Math.max(0, Math.sin((t - meet) * 9 + i * 1.3 + (side === 'b' ? 0 : Math.PI))) : 0, phase: t * 12 + i }; });
  assignShots(t0, go, { L: ['b0', 'b1', 'b2', 'b3', 'b4', 'bb2', 'bb5'], R: ['r0', 'r1', 'r2', 'r3', 'r4', 'rb1', 'rb6'] });
  cast(lt, back); cast(lt, [...front('b'), ...front('r')]);
  G('G', { x: 115, y: 1340, s: 1.25, coat: 'gold', hat: 'bicorne', pose: t < go + .2 ? 'point' : 'cheer', face: 'shout', skin: SKIN[0], cockade: '#e53a2f', trim: '#e8c040', phase: lt * 6 }, lt);
}
function ringOf(t, r0, r1, a, b, sepia) { const ring = []; const rad = lerp(r0, r1, ss(a, b, t));
  for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2, x = 540 + Math.cos(an) * rad, y = 1020 + Math.sin(an) * rad * .4;
    ring.push({ id: 'k' + i, x, y, s: .5 + (y - 850) / 900, coat: i % 3 ? 'blue' : 'brown', hat: 'tricorne', pose: t < b ? 'walk' : 'aim', gun: true, face: 'angry', flip: x > 540, skin: SKIN[i % 6], phase: t * 9 + i }); }
  return ring; }
function sceneSurrender(t, t0, t1) {
  saratogaBG(t); const lt = q12(t), sur = M('s3:surrendered') - .1, tr = M('s3:trapped');
  const mid = row('c', 5, 380, 700, 1010, .62, { coat: 'red', hat: 'tricorne' }, 41).map((g, i) => ({ ...g, pose: t > sur ? 'surrender' : 'aim', gun: t <= sur, face: t > tr ? 'sad' : 'angry', look: Math.sin(t * 4 + i), tilt: t > tr && t < sur ? Math.sin(t * 6 + i) * .12 : 0 }));
  cast(lt, [...ringOf(t, 560, 420, t0, t0 + 1.4), ...mid]);
  if (t > sur) { const fk = ss(sur, sur + .4, t); for (let i = 0; i < 4; i++) seg(380 + i * 90, 1040, 450 + i * 90, 1030, '#7a4c24', 8);
    pole(574, 1150, 1150 - 380 * fk); ctx.save(); ctx.translate(574, 1150 - 380 * fk); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(60, -10 + Math.sin(t * 8) * 8, 120, 6); ctx.lineTo(120, 76); ctx.quadraticCurveTo(60, 66 + Math.sin(t * 8) * 8, 0, 76); ctx.closePath(); path('#ffffff', INK, 4); ctx.restore(); }
  G('B', { x: walkTo(300, 420, t, sur - .6, sur), y: 1290, s: 1.15, coat: 'red', hat: 'bicorne', trim: '#e8c040', pose: t > sur - .1 ? 'give' : 'walk', face: 'sad', skin: SKIN[4], phase: lt * 9 }, lt);
  G('A', { x: 790, y: 1300, s: 1.15, coat: 'gold', hat: 'bicorne', trim: '#e8c040', cockade: '#e53a2f', pose: t > sur ? 'stand' : 'point', face: 'happy', flip: true, skin: SKIN[3] }, lt);
  ctx.save(); ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = .55 * ss(t0, t0 + .8, t); ctx.fillStyle = '#b39a70'; ctx.fillRect(-200, -200, W + 400, H + 400); ctx.restore();
}
function sceneBreakout(t, t0, t1) {
  saratogaBG(t); const lt = q12(t), go = M('s4:breaks') - .1;
  const ring = ringOf(t, 420, 420, 0, 1, false).map(g => ({ ...g, pose: 'aim' }));
  const red = row('c', 6, 300, 700, 1010, .66, { coat: 'red', hat: 'tricorne', face: 'shout', gun: true }, 51).map((g, i) => { const run = Math.max(0, t - go);
    return { ...g, x: g.x + run * (240 + i * 20), pose: run > 0 ? 'charge' : 'ready', phase: t * 12 + i }; });
  assignShots(t0, t1, { L: ['c0', 'c1', 'c2', 'c3', 'c4', 'c5'], R: ['k0', 'k1', 'k11', 'k2'] });
  cast(lt, [...ring, ...red]);
  G('B', { x: 330 + Math.max(0, t - go) * 200, y: 1290, s: 1.15, coat: 'red', hat: 'bicorne', trim: '#e8c040', pose: t < go ? 'cheer' : 'run', face: 'shout', skin: SKIN[4], phase: lt * 12 }, lt);
}
function scenePalace() {
  sky('#9cc9ea', '#eef3f0'); cloud(220, 300, .8); cloud(880, 380, .6);
  ctx.save(); ctx.translate(540, 760); rrect(-380, -170, 760, 170, 4); path(vertGrad(-420, 0, '#efe3c8', .2, -.18), INK, 5);
  ctx.beginPath(); ctx.moveTo(-400, -170); ctx.lineTo(-360, -230); ctx.lineTo(360, -230); ctx.lineTo(400, -170); ctx.closePath(); path('#4a6a9a', INK, 5);
  rrect(-90, -270, 180, 100, 4); path(vertGrad(-420, 0, '#efe3c8', .2, -.18), INK, 5); ctx.beginPath(); ctx.moveTo(-110, -270); ctx.lineTo(0, -330); ctx.lineTo(110, -270); ctx.closePath(); path('#4a6a9a', INK, 5);
  circ(0, -232, 22, '#e8c040', INK, 4);
  for (let i = -7; i <= 7; i++) { rrect(i * 48 - 14, -140, 28, 56, 12); path('#9fc6dd', INK, 3.5); rrect(i * 48 - 14, -70, 28, 56, 12); path('#9fc6dd', INK, 3.5); }
  ctx.restore(); treeRow(790, 61, ['#3f8a3a', '#4f9a45']); ground('#9bd468', '#3a8a32');
}
function sceneParis(t, t0, t1) {
  scenePalace(); const lt = q12(t), nv = M('s5:never'), sh = M('s5:ships'), gn = M('s5:guns'), no = M('s5:no');
  const ks = clamp((t - sh + .25) / .3), kg = clamp((t - gn + .25) / .3);
  if (ks > 0) { ctx.save(); ctx.globalAlpha = ks; ship(540, 990, .6 * backOut(ks)); ctx.restore(); bigX(540, 900, 110, t - sh - .05); }
  if (kg > 0) { ctx.save(); ctx.globalAlpha = kg; cannon(540, 1210, 1.0 * backOut(kg)); ctx.restore(); bigX(540, 1195, 110, t - gn - .05); }
  const arrive = ss(t0, t0 + .5, t), leave = ss(gn + .3, gn + 1.2, t);
  G('F', { x: lerp(-120, 220, arrive) - leave * 500, y: 1300, s: 1.15, coat: 'brown', bald: true, glasses: true, skin: SKIN[0], pose: arrive < 1 || leave > 0 ? 'walk' : t < nv + .2 ? 'bow' : 'slump',
    face: t > nv + .2 ? 'sad' : 'happy', flip: leave > 0, phase: lt * 9 }, lt);
  const turned = t > no;
  G('K', { x: 860, y: 1300, s: 1.2, coat: 'gold', hat: 'crown', wig: true, skin: SKIN[4], pose: 'cross', face: t > nv ? 'angry' : 'neutral', flip: !turned, tilt: t > nv + .2 && t < no ? Math.sin(t * 16) * .22 : 0 }, lt);
}
function sceneValley(t, t0, t1) {
  sky('#8fa3bd', '#dfe6ee'); mountains(780, 71, '#a7b3c4', '#ffffff');
  for (let i = 0; i < 9; i++) { const x = 40 + i * 125; seg(x, 790, x, 660, '#5a4632', 9); seg(x, 700, x - 34, 650, '#5a4632', 5); seg(x, 720, x + 30, 676, '#5a4632', 5); }
  ground('#f4f7fa', '#c4d1df');
  for (const [x, s] of [[150, .7], [900, .8]]) { ctx.save(); ctx.translate(x, 900); ctx.scale(s, s); rrect(-100, -110, 200, 110, 4); path('#8a6236', INK, 5); for (let j = 1; j < 5; j++) seg(-100, -j * 22, 100, -j * 22, '#5f4021', 3);
    ctx.beginPath(); ctx.moveTo(-115, -105); ctx.lineTo(0, -170); ctx.lineTo(115, -105); ctx.closePath(); path('#f4f7fa', INK, 5); rrect(-22, -60, 44, 60, 3); path('#3b2a18', INK, 4); ctx.restore(); }
  const lt = q12(t), fa = M('s6:falls');
  const fk = 1 - .6 * ss(t0, fa, t); for (let i = 0; i < 3; i++) { const fl = Math.sin(lt * 14 + i * 2) * 8; ctx.beginPath(); ctx.moveTo(500 + i * 20, 1110); ctx.quadraticCurveTo(480 + i * 20, 1110 - 60 * fk, 510 + i * 20 + fl, 1110 - 110 * fk); ctx.quadraticCurveTo(540 + i * 20, 1060, 520 + i * 20, 1110); path(i === 1 ? '#ffd23f' : '#ff8a2a', INK, 3); }
  seg(470, 1116, 590, 1100, '#6b4320', 14); seg(470, 1100, 590, 1116, '#6b4320', 14);
  const men = [[230, 1010, .7], [800, 1000, .7], [300, 1230, 1.15], [790, 1240, 1.15]];
  const list = men.map(([x, y, s], i) => { const leave = clamp((t - fa - i * .15) / 1.3), dir = x < 540 ? -1 : 1;
    if (leave > 0) { seg(x - 40 * s, y + 4, x + 70 * s, y - 2, '#6b4320', 9 * s); seg(x + 50 * s, y - 1, x + 90 * s, y - 3, '#56575c', 5 * s); }
    return { id: 'v' + i, x: x + dir * leave * 700, y, s, coat: 'blue', hat: 'tricorne', pose: leave > 0 ? 'walk' : 'shiver', face: 'cold', jit: Math.sin(lt * 40 + i * 3), skin: SKIN[(i + 2) % 6], flip: leave > 0 ? dir < 0 : x > 540, phase: lt * 10, gun: leave <= 0 }; });
  cast(lt, list);
  for (const id of ['v0', 'v1', 'v2', 'v3']) { const p = POS[id]; if (!p || !p.head) continue; const a = ((t + hashId(id)) % 1.4) / 1.4; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = .6 * (1 - a); circ(p.head[0] + 30 + a * 40, p.head[1] + 95 - a * 30, 10 + a * 22, '#ffffff', null, 0); ctx.restore(); }
  const sl = ss(fa + .3, fa + 1, t);
  G('W', { x: 540, y: 1320, s: 1.2, coat: 'gold', hat: 'bicorne', trim: '#e8c040', pose: sl > .5 ? 'slump' : (t < M('s6:freezes') + .3 ? 'cheer' : 'shiver'), face: sl > .5 ? 'sad' : t < M('s6:freezes') + .3 ? 'shout' : 'cold', skin: SKIN[0], jit: Math.sin(lt * 37), phase: lt * 6 }, lt);
  snowfall(t, 7, 90);
}
function sceneLondon(t, t0, t1) {
  sky('#a7b0ba', '#e3e1da'); cloud(240 + t * 5, 300, .9); cloud(820 - t * 4, 260, .8);
  ctx.save(); ctx.translate(560, 790); rrect(-230, -250, 460, 250, 3); path(vertGrad(-420, 0, '#d9d2c0', .2, -.18), INK, 5);
  for (const tx of [-230, 230]) { rrect(tx - 42, -330, 84, 330, 3); path(vertGrad(-420, 0, '#d9d2c0', .2, -.18), INK, 5); ctx.beginPath(); ctx.arc(tx, -330, 42, Math.PI, 0); path('#7d8a99', INK, 5); seg(tx, -372, tx, -410, INK, 4); }
  for (let i = -5; i <= 5; i++) { rrect(i * 40 - 12, -266, 24, 20, 2); path('#d9d2c0', INK, 3.5); }
  for (let i = -3; i <= 3; i++) { rrect(i * 60 - 10, -190, 20, 40, 10); path('#3b3b40', INK, 3); }
  rrect(-40, -100, 80, 100, 40); path('#3b2a18', INK, 4); ctx.restore();
  flagUnion(600, 400, 150, 90, t * 5); pole(600, 540, 390);
  ground('#9aa58a', '#5a6b4a'); rrect(-20, 980, W + 40, 140, 0); path('#b9b1a0', INK, 4);
  const lt = q12(t), ph = lt * 9, x0 = -260 + (t - t0) * 190;
  const march = [{ c: 'red', hat: 'tricorne', gun: true }, { c: 'black', wig: true, skin: SKIN[0] }, { c: 'brown', wig: true, skin: SKIN[4] }, { c: 'black', bald: true, glasses: true, skin: SKIN[0] }, { c: 'red', hat: 'tricorne', gun: true }];
  assignShots(t0, t1, { L: ['g4'], R: ['g4'] });
  cast(lt, march.map((m, i) => { const pr = !m.hat; return { id: 'g' + i, x: x0 + i * 190, y: 1100, s: .9, coat: m.c, hat: m.hat, gun: m.gun, wig: m.wig, bald: m.bald, glasses: m.glasses, skin: m.skin || SKIN[(i + 1) % 6],
    pose: pr ? 'tied' : (i === 4 && t - t0 < 1.2 ? 'ready' : 'walk'), rope: pr ? -150 : 0, face: pr ? 'sad' : 'angry', phase: ph + i }; }));
  cast(lt, row('c', 4, 120, 960, 1330, 1.0, { coat: 'grey', face: 'angry', pose: 'argue', hat: 'top' }, 71).map((g, i) => ({ ...g, coat: ['grey', 'cream', 'green', 'black'][i], hat: i % 2 ? 'top' : 'cap', flip: false, phase: lt * 8 + i * 2, look: -1, tilt: -.15 })));
}
function sceneFrontier(t, t0, t1) {
  sky('#ffb877', '#fde0b0'); circ(260, 640, 110, '#ffe08a', null, 0); cloud(800 - t * 4, 330, .8);
  mountains(800, 81, '#6f8f6a', null); mountains(820, 82, '#5a7d55', null); ground('#a9d36a', '#4a8a36');
  ctx.save(); ctx.setLineDash([26, 18]); seg(790, 820, 760, 1400, '#c8282e', 10); ctx.restore();
  ctx.save(); ctx.translate(840, 1010); seg(0, 0, 0, -170, INK, 12); seg(0, 0, 0, -170, '#8a6a44', 7); rrect(-120, -250, 240, 110, 8); path('#f5e8c8', INK, 5);
  ctx.font = '40px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.fillText('CROWN LAND', 0, -205); ctx.font = '30px Bangers'; ctx.fillText('NO SETTLERS BEYOND', 0, -165); ctx.restore();
  flagUnion(160, 410, 170, 100, t * 5); pole(160, 760, 400);
  const lt = q12(t), st = M('s8:stalls'), nat = M('s8:native');
  const inP = ss(t0, st - .2, t), back = ss(nat + .3, t1, t);
  const wx = lerp(-160, 330, inP) - back * 700, moving = (inP > 0 && inP < 1) || back > 0;
  ctx.save(); ctx.translate(wx, 1170); if (back > 0) { ctx.translate(0, 0); ctx.scale(-1, 1); }
  rrect(-150, -110, 300, 80, 6); path(sideGrad(-150, 150, '#9a6a3a'), INK, 5); ctx.beginPath(); ctx.moveTo(-140, -110); ctx.bezierCurveTo(-140, -250, 140, -250, 140, -110); ctx.closePath(); path(vertGrad(-240, -110, '#f4efe2', .1, -.15), INK, 5);
  for (const k of [-.5, 0, .5]) { ctx.beginPath(); ctx.moveTo(k * 260, -112); ctx.quadraticCurveTo(k * 240, -200, k * 200, -222 + Math.abs(k) * 30); path(null, 'rgba(43,33,24,.4)', 3); }
  for (const wxx of [-95, 95]) { ball(wxx, -20, 44, '#7a5230', 5); for (let a = 0; a < 6; a++) { const an = a / 6 * Math.PI + (moving ? lt * 4 : 0); seg(wxx - Math.cos(an) * 40, -20 - Math.sin(an) * 40, wxx + Math.cos(an) * 40, -20 + Math.sin(an) * 40, INK, 3); } circ(wxx, -20, 8, '#3b2a18', INK, 3); }
  ctx.restore();
  const argue = t > M('s8:crown') && t < nat;
  G('S', { x: wx + (back > 0 ? -200 : 200), y: 1200, s: 1, coat: 'brown', hat: 'cap', pose: moving ? 'walk' : argue ? 'argue' : (t > st ? 'shrug' : 'wave'), face: t > st ? 'sad' : 'happy', phase: lt * 9, skin: SKIN[0], flip: back > 0 }, lt);
  const rcIn = ss(st - 1.1, st - .2, t);
  G('RC', { x: lerp(1200, 690, rcIn), y: 1270, s: 1.2, coat: 'red', hat: 'tricorne', pose: rcIn < 1 ? 'walk' : (t > nat ? 'point' : 'point'), face: 'angry', flip: true, skin: SKIN[2], gun: false, phase: lt * 9 }, lt);
}
function sceneAbolition(t, t0, t1) {
  sky('#a9c6df', '#eaf0f2'); cloud(820 - t * 4, 300, .9); cloud(200 + t * 5, 420, .6);
  ctx.save(); ctx.translate(540, 780); rrect(-470, -200, 940, 200, 2); path(vertGrad(-420, 0, '#e3cf9e', .2, -.18), INK, 5);
  for (let i = -9; i <= 9; i++) { seg(i * 50, -200, i * 50, -230, INK, 5); rrect(i * 50 - 10, -160, 20, 60, 10); path('#7d8a99', INK, 3); rrect(i * 50 - 10, -80, 20, 60, 10); path('#7d8a99', INK, 3); }
  rrect(-60, -400, 120, 400, 2); path(vertGrad(-420, 0, '#e3cf9e', .2, -.18), INK, 5); ctx.beginPath(); ctx.moveTo(-70, -400); ctx.lineTo(0, -480); ctx.lineTo(70, -400); ctx.closePath(); path('#7d8a99', INK, 5);
  ctx.restore(); flagUnion(540, 230, 120, 72, t * 5); pole(540, 300, 222);
  ground('#93c766', '#3d7d33');
  const bans = M('s9:bans'), sl = M('s9:slavery') + .4, k = ss(t0 + .1, t0 + .7, t), lt = q12(t);
  ctx.save(); ctx.translate(540, 1030); const hh = 330 * k; rrect(-300, -hh / 2, 600, hh, 10); path('#f7ecd0', INK, 6);
  if (k > .9) { ctx.font = '62px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.fillText('SLAVERY', 0, -60); ctx.fillText('ABOLITION ACT', 0, 6); ctx.font = '40px Bangers'; ctx.fillText('1833', 0, 70); }
  for (const yy of [-hh / 2, hh / 2]) { rrect(-320, yy - 22, 640, 44, 22); path('#e9d6a8', INK, 6); }
  const sk = clamp((t - bans) / .25); if (sk > 0) { const e = lerp(2.2, 1, backOut(sk)); ctx.save(); ctx.translate(200, 110); ctx.scale(e, e); ctx.rotate(-.2); ball(0, 0, 58, '#c8282e', 5); circ(0, 0, 40, null, '#8f1a1f', 4); ctx.font = '40px Bangers'; ctx.fillStyle = '#ffe1d8'; ctx.textAlign = 'center'; ctx.fillText('GR', 0, 14); ctx.restore(); }
  ctx.restore();
  const ck = t - sl; for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const sep = clamp(ck / .5) * 160, x = 540 + d * (40 + sep + i * 58), y = 1300 + (ck > 0 ? Math.min(1, ck) * i * 6 : 0);
    ell(x, y, 30, 18, null, '#4a4c52', 12); ell(x, y, 30, 18, null, '#9a9ca3', 5); }
  FX.push({ kind: 'shot', x: 540, y: 1300, age: ck });
  const stampK = t < bans ? ss(bans - .5, bans - .1, t) * 0 : 1 - ss(bans, bans + .12, t);
  G('MP', { x: 150, y: 1330, s: 1.1, coat: 'black', hat: 'top', pose: t > bans - .6 && t < bans + .8 ? 'stamp' : 'argue', k: t < bans ? 0 : 1 - stampK, face: 'shout', skin: SKIN[0], phase: lt * 8 }, lt);
  const free = t > sl;
  cast(lt, row('p', 4, 720, 1010, 1320, .95, { hat: undefined }, 91).map((g, i) => ({ ...g, coat: ['cream', 'green', 'brown', 'grey'][i], skin: SKIN[[3, 5, 2, 3][i]], pose: free ? 'cheer' : 'stand', face: free ? 'cheer' : 'neutral', flip: true,
    y: g.y - (free ? Math.abs(Math.sin((t - sl) * 7 + i)) * 40 : 0), jump: free, phase: lt * 7 + i })));
}
function sceneToday(t, t0, t1) {
  sky('#7fc0ec', '#dff0f8'); cloud(240 + t * 4, 340, .9); cloud(860 - t * 3, 280, .7);
  const r = rng(91); for (let x = -20; x < W + 40;) { const w = 80 + r() * 90, h = 220 + r() * 360; rrect(x, 790 - h, w, h + 10, 3); path(sideGrad(x, x + w, ['#c7d3df', '#aebfd0', '#d6dde4', '#9fb0c2'][Math.floor(r() * 4)], .25, -.3), INK, 4);
    for (let wy = 790 - h + 24; wy < 770; wy += 38) for (let wx = x + 14; wx < x + w - 18; wx += 26) { ctx.fillStyle = 'rgba(70,110,160,.6)'; ctx.fillRect(wx, wy, 12, 20); }
    x += w + 6; }
  flagUnion(300, 300, 220, 130, t * 5, true); pole(300, 560, 290);
  ground('#8fcf5f', '#2f7d2a'); rrect(-20, 1000, W + 40, 160, 0); path('#8d8f96', INK, 4); for (let x = -140; x < W; x += 140) { ctx.fillStyle = '#f4f1e8'; ctx.fillRect(x + ((t * 220) % 140), 1074, 70, 12); }
  const lt = q12(t), us = M('s10:united'), mo = M('s10:money');
  // a red double-decker bus drives by
  const bx = 1300 - (t - t0) * 420; ctx.save(); ctx.translate(bx, 1110); rrect(-170, -190, 340, 180, 18); path(sideGrad(-170, 170, '#d8322e'), INK, 6); seg(-170, -100, 170, -100, INK, 4);
  for (let i = 0; i < 5; i++) { rrect(-150 + i * 62, -176, 46, 52, 6); path('#bfe0f2', INK, 3); rrect(-150 + i * 62, -88, 46, 48, 6); path('#bfe0f2', INK, 3); } ball(-100, -8, 28, '#333', 5); ball(100, -8, 28, '#333', 5); ctx.restore();
  const uk = clamp((t - us + .2) / .3); if (uk > 0 && t < mo - .3) { ctx.save(); ctx.translate(760, 560); ctx.scale(backOut(uk), backOut(uk)); rrect(-200, -70, 400, 140, 12); path('#f5e8c8', INK, 6);
    ctx.font = '58px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.fillText('UNITED STATES', 0, 20); ctx.restore(); bigX(760, 560, 120, t - us - .25); }
  const ck = clamp((t - mo + .15) / .35); if (ck > 0) { ctx.save(); ctx.translate(540, 760); const e = backOut(ck); ctx.scale(e, e); ctx.rotate(Math.sin(t * 3) * .08);
    ball(0, 0, 200, '#f0c03a', 8, .4, -.3); circ(0, 0, 165, null, '#c9971f', 6);
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 160, 0, 7); ctx.clip(); guy({ x: 0, y: 330, s: 1.5, coat: 'gold', hat: 'crown', face: 'happy', skin: '#e2b043', gun: false }); ctx.restore(); ctx.restore(); }
  cast(lt, [{ id: 'T1', x: walkTo(-100, 220, t, t0, t0 + 1.4), y: 1250, s: .95, coat: 'black', hat: 'top', face: 'happy', pose: t > mo ? 'cheer' : t < t0 + 1.4 ? 'walk' : 'wave', skin: SKIN[3], phase: lt * 9 },
    { id: 'T2', x: walkTo(1180, 860, t, t0 + .3, t0 + 1.8), y: 1260, s: .95, coat: 'red', hat: 'tricorne', face: 'happy', pose: t > mo ? 'cheer' : t < t0 + 1.8 ? 'walk' : 'stand', skin: SKIN[0], flip: true, phase: lt * 9 + 2 },
    { id: 'T3', x: 1200 - (t - t0) * 160, y: 1340, s: 1.05, coat: 'green', hat: 'cap', face: 'happy', pose: 'walk', skin: SKIN[5], flip: true, phase: lt * 9 + 1 }]);
}
function sceneOutro(t, t0, t1) {
  sky('#f49a5e', '#fcd9a4'); circ(540, 760, 160, '#ffd86b', null, 0); cloud(220 + t * 5, 340, .8); cloud(870 - t * 4, 300, .7);
  treeRow(790, 101, ['#4f9a45', '#3f8a3a']); ground('#8fd05a', '#2f7d2a');
  const lt = q12(t), wo = M('s11:worse'), tell = M('s11:tell');
  G('X1', { x: 330, y: 1250, s: 1.25, coat: 'red', hat: 'tricorne', pose: t < tell ? 'argue' : 'shrug', face: t < tell ? 'shout' : 'neutral', skin: SKIN[0], phase: lt * 7, flip: false }, lt);
  G('X2', { x: 750, y: 1250, s: 1.25, coat: 'blue', hat: 'tricorne', pose: t < tell ? (t > wo - .1 ? 'argue' : 'cross') : 'shrug', face: t < tell ? 'angry' : 'neutral', skin: SKIN[2], flip: true, phase: lt * 7 + 1 }, lt);
  const k = backOut(clamp((t - tell) / .35)); if (k > 0) { ctx.save(); ctx.translate(540, 560); ctx.scale(k, k); ctx.rotate(Math.sin(t * 3) * .06); stroked('?', 0, 0, 300, 'Bangers', YEL, INK, 20); ctx.restore(); }
}
const FN = { lexington: sceneLexington, saratoga: sceneSaratoga, surrender: sceneSurrender, breakout: sceneBreakout, paris: sceneParis, valleyforge: sceneValley,
  london: sceneLondon, frontier: sceneFrontier, abolition: sceneAbolition, today: sceneToday, outro: sceneOutro };

// ---------- frame ----------
function draw(t) {
  let i = 0; for (let j = 0; j < EV.scenes.length; j++) if (t >= EV.scenes[j][1]) i = j;
  const [name, t0] = EV.scenes[i], t1 = EV.scenes[i + 1] ? EV.scenes[i + 1][1] : EV.duration;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  // slow push-in per scene + a small punch on the cut + shake on musket fire
  const z = 1.0 + .05 * ss(t0, t1, t) + .05 * (1 - ss(t0, t0 + .25, t));
  let sx = 0, sy = 0; for (const s of EV.shots) { const a = t - s.t; if (a >= 0 && a < .15) { const r = rng(Math.floor(s.t * 1000)); sx += (r() - .5) * 14 * (1 - a / .15); sy += (r() - .5) * 14 * (1 - a / .15); } }
  ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z) + sx, 900 * (1 - z) + sy);
  POS = {}; FX = []; SHOTS = []; NOW = t; SCENE_T0 = t0;
  FN[name](t, t0, t1);
  drawFX();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  { const g = ctx.createRadialGradient(260, 200, 50, 260, 200, 1300); g.addColorStop(0, 'rgba(255,240,200,.16)'); g.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  { const g = ctx.createRadialGradient(W / 2, 900, 500, W / 2, 900, 1250); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,15,30,.38)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  bottomShade();
  drawBubbles(t); banner(t); actionWords(t); captions(t); progress(t);
  // white flash on scene cuts
  const fl = 1 - clamp((t - t0) / .12); if (i > 0 && fl > 0) { ctx.fillStyle = `rgba(255,255,255,${.7 * fl})`; ctx.fillRect(0, 0, W, H); }
}
async function init() {
  TL = await (await fetch('audio/timeline.json')).json(); EV = await (await fetch('events.json')).json();
  await Promise.all(['78px Bangers', '96px LilitaOne'].map(f => document.fonts.load(f)));
  buildChunks(); buildGrass(); window.DURATION = EV.duration;
  window.renderFrame = async t => { draw(t); };
  const q = new URLSearchParams(location.search); draw(parseFloat(q.get('t') || '0'));
  window.READY = true;
}
init();
