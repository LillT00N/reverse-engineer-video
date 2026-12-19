// "What if you got faster every second?" — cartoon explainer style (same rig as what-if-british-won):
// big round heads with simple faces, stick limbs, outlined lit backgrounds, a cream time/speed banner,
// word-by-word captions with a yellow active word, comic action words, speed lines, a sonic boom, a launch into space.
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
  green: ['#4b8a4f', '#356a39'], gold: ['#2f62b8', '#1f4585'], grey: ['#7d7f86', '#5d5f66'], cream: ['#e8dcc0', '#c9b995'],
  hoodie: ['#f07f2a', '#c85e14'], purple: ['#7b4bc4', '#5a3394'], teal: ['#23a39a', '#17786f'], white: ['#f2f2f2', '#c9c9c9'] };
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
  const rc = o.recoil || 0; lean -= rc * .08; if (o.lean) lean += o.lean;
  ctx.translate(jx - rc * 6 * s, bob);
  const res = { muzzle: null, head: null };
  // contact shadow (soft) + a long cast shadow away from the light
  ctx.save(); if (o.noShadow) ctx.globalAlpha = 0; { const g = ctx.createRadialGradient(0, -bob, 0, 0, -bob, 60 * s); g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -bob, 60 * s, 13 * s, 0, 0, 7); ctx.fill(); }
  ctx.globalAlpha *= .13; ctx.beginPath(); ctx.ellipse((o.flip ? -1 : 1) * 70 * s, -bob + 4 * s, 80 * s, 12 * s, 0, 0, 7); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
  // legs
  const hipY = -92 * s; let la = 0, lb = 0;
  if (pose === 'walk' || pose === 'charge' || pose === 'run' || pose === 'lunge') { const amp = pose === 'walk' ? 0.38 : 0.6; la = Math.sin(ph) * amp; lb = -la; }
  if (pose === 'cheer' && o.jump) { la = 0.25; lb = -0.25; }
  const pants = o.pants || '#3b4f7a', shoe = o.shoe || '#f4f4f4', sole = o.sole || '#e53a2f', moving = ['walk', 'charge', 'run', 'lunge'].includes(pose);
  [[la, -11, 0], [lb, 11, Math.PI]].forEach(([ang, dx, po], li) => {
    const lift = moving ? Math.max(0, Math.sin(ph + po + Math.PI / 2)) * (pose === 'walk' ? 14 : 34) * s : 0;
    const hx = dx * s * .6, fx = dx * s + Math.sin(ang) * 88 * s, fy = hipY + Math.cos(ang) * 92 * s - lift;
    const kn = ik(hx, hipY, fx, fy, 48 * s, 48 * s, -1);
    const col = li ? pants : shade(pants, -.18);
    ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kn[0], kn[1]); ctx.lineTo(fx, fy - 6 * s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = limb * 2.3; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = limb * 1.75; ctx.stroke();
    ctx.save(); ctx.translate(fx + 8 * s, fy - 7 * s); ctx.rotate(moving ? -lift / (60 * s) * .5 : 0);
    ctx.beginPath(); ctx.ellipse(0, 0, 21 * s, 11 * s, 0, Math.PI, 0); ctx.lineTo(21 * s, 4 * s); ctx.lineTo(-21 * s, 4 * s); ctx.closePath(); path(vertGrad(-11 * s, 4 * s, shoe, .2, -.25), INK, lw * .8);
    rrect(-22 * s, 1 * s, 44 * s, 7 * s, 3 * s); path(sole, INK, lw * .6); seg(-6 * s, -8 * s, 4 * s, -4 * s, 'rgba(43,33,24,.5)', 2 * s); ctx.restore();
  });
  ctx.rotate(lean);
  // torso (coat)
  const tw = 58 * s, th = 86 * s, ty = hipY - th + 6 * s;
  rrect(-tw / 2, ty, tw, th, 16 * s); path(sideGrad(-tw / 2, tw / 2, c1), INK, lw);
  if (['red', 'blue', 'gold'].includes(o.coat || 'red')) { // white cross belts
    ctx.save(); rrect(-tw / 2, ty, tw, th, 16 * s); ctx.clip();
    seg(-tw / 2, ty + 6 * s, tw / 2, ty + th - 8 * s, '#f4f1e8', 9 * s); seg(tw / 2, ty + 6 * s, -tw / 2, ty + th - 8 * s, '#f4f1e8', 9 * s); ctx.restore();
        { const g = ctx.createLinearGradient(-tw / 2, 0, tw / 2, 0); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); rrect(-tw / 2, ty, tw, th, 16 * s); ctx.fillStyle = g; ctx.fill(); }
    rrect(-tw / 2, ty, tw, th, 16 * s); path(null, INK, lw);
  } else { rrect(-tw / 2, hipY - 14 * s, tw, 14 * s, 6 * s); path(shade(c1, -.22), INK, lw * .6); }
  if (o.coat === 'hoodie' || o.coat === 'purple' || o.coat === 'teal') {
    if (o.coat === 'hoodie') { ctx.beginPath(); ctx.ellipse(-8 * s, ty + 4 * s, 30 * s, 14 * s, 0, Math.PI, 0); path(shade(c1, -.15), INK, lw * .8);
      seg(-6 * s, ty + 10 * s, -9 * s, ty + 36 * s, '#f4f1e8', 3 * s); seg(8 * s, ty + 10 * s, 11 * s, ty + 34 * s, '#f4f1e8', 3 * s);
      ctx.beginPath(); ctx.moveTo(-18 * s, hipY - 6 * s); ctx.lineTo(-13 * s, hipY - 30 * s); ctx.lineTo(19 * s, hipY - 30 * s); ctx.lineTo(24 * s, hipY - 6 * s); path(shade(c1, -.08), INK, lw * .6); }
    else { ctx.beginPath(); ctx.moveTo(-12 * s, ty + 2 * s); ctx.lineTo(0, ty + 18 * s); ctx.lineTo(12 * s, ty + 2 * s); path('#f4f1e8', INK, lw * .6); }
  }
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
    ctx.beginPath(); ctx.moveTo(S[0], S[1]); ctx.lineTo(e[0], e[1]); ctx.lineTo(Hd[0], Hd[1]); ctx.strokeStyle = INK; ctx.lineWidth = limb * 2.1; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.strokeStyle = shade(c1, Hd === hL ? -.12 : .04); ctx.lineWidth = limb * 1.55; ctx.stroke();
    seg(lerp(e[0], Hd[0], .78), lerp(e[1], Hd[1], .78), lerp(e[0], Hd[0], .9), lerp(e[1], Hd[1], .9), shade(c1, -.3), limb * 1.6);
    const ha = Math.atan2(Hd[1] - e[1], Hd[0] - e[0]); ball(Hd[0] + Math.cos(ha + .9) * 6 * s, Hd[1] + Math.sin(ha + .9) * 6 * s, 5 * s, o.skin || SKIN[0], lw * .6); ball(Hd[0], Hd[1], 10.5 * s, o.skin || SKIN[0], lw * .7);
  }
  if (back) drawGun();
  if (pose === 'give') { seg(hR[0], hR[1], hR[0] + 90 * s, hR[1] - 8 * s, INK, 9 * s); seg(hR[0], hR[1], hR[0] + 90 * s, hR[1] - 8 * s, '#d9dde4', 5 * s); seg(hR[0] + 4 * s, hR[1] - 14 * s, hR[0] - 2 * s, hR[1] + 14 * s, '#c9a030', 6 * s); }
  if (pose === 'stamp') { rrect(hR[0] - 16 * s, hR[1], 32 * s, 40 * s, 6 * s); path('#7a4c24', INK, 3 * s); rrect(hR[0] - 24 * s, hR[1] + 36 * s, 48 * s, 14 * s, 4 * s); path('#c8282e', INK, 3 * s); }
  if (pose === 'tied') { for (let i = 0; i < 3; i++) seg(-12 * s, hipY - 12 * s + i * 6 * s, 12 * s, hipY - 2 * s + i * 6 * s, '#b88a4a', 4 * s); if (o.rope) seg(0, hipY - 4 * s, o.rope * s, hipY + 10 * s, '#b88a4a', 3.5 * s); }
  // head
  const hr = 52 * s, hy = ty - hr + 6 * s;
  ctx.save(); if (o.tilt) { ctx.translate(0, ty); ctx.rotate(o.tilt); ctx.translate(0, -ty); }
  if (o.wig) { circ(-hr * .82, hy + 6 * s, 18 * s, '#f2f0ea', INK, lw * .8); circ(hr * .82, hy + 6 * s, 18 * s, '#f2f0ea', INK, lw * .8); }
  const sk = o.skin || SKIN[0], hair = o.hair;
  rrect(-10 * s, ty - 14 * s, 20 * s, 24 * s, 6 * s); path(shade(sk, -.25), INK, lw * .7);
  if (hair && !o.bald) { ctx.beginPath(); ctx.ellipse(-hr * .28, hy - hr * .1, hr * .86, hr * 1.0, -.2, 0, Math.PI * 2); path(ballGrad(-hr * .2, hy - hr * .4, hr, hair, .25, -.4), INK, lw); }
  ball(0, hy, hr, sk, lw, .32, -.3); spec(-hr * .38, hy - hr * .45, hr * .2, hr * .11, .35);
  if (hair && !o.bald) { ctx.save(); ctx.beginPath(); ctx.arc(0, hy, hr - lw * .5, 0, 7); ctx.clip(); ctx.beginPath(); ctx.moveTo(-hr * 1.1, hy + hr * .2); ctx.quadraticCurveTo(-hr * .9, hy - hr * 1.2, hr * .2, hy - hr * 1.05);
    ctx.quadraticCurveTo(hr * .55, hy - hr * .55, hr * .1, hy - hr * .5); ctx.quadraticCurveTo(-hr * .2, hy - hr * .45, -hr * .38, hy - hr * .1); ctx.quadraticCurveTo(-hr * .55, hy + hr * .3, -hr * 1.1, hy + hr * .2); path(ballGrad(-hr * .3, hy - hr * .6, hr, hair, .3, -.35), INK, lw * .7); ctx.restore(); }
  ball(-hr * .34, hy + 6 * s, 11 * s, sk, lw * .7, .2, -.35); ctx.beginPath(); ctx.arc(-hr * .34, hy + 6 * s, 5 * s, -1.2, 1.2); path(null, shade(sk, -.35), 2.2 * s);
  { ctx.save(); ctx.globalAlpha *= .22; ell(fxH(s) - 27 * s, hy + 12 * s, 9 * s, 5 * s, '#ff6b6b', null, 0); ell(fxH(s) + 27 * s, hy + 12 * s, 9 * s, 5 * s, '#ff6b6b', null, 0); ctx.restore(); }
  if (o.wig) { ctx.beginPath(); ctx.arc(0, hy, hr, Math.PI * 1.05, Math.PI * 1.95); ctx.quadraticCurveTo(0, hy - hr * .55, -hr * .99, hy - hr * .2); path('#f2f0ea', INK, lw * .8); }
  if (o.bald) { ctx.beginPath(); ctx.arc(0, hy, hr, Math.PI * .85, Math.PI * 1.12); path(null, '#cfcac0', 9 * s); ctx.beginPath(); ctx.arc(0, hy, hr, Math.PI * 1.88, Math.PI * 2.15); path(null, '#cfcac0', 9 * s); }
  // face (looks toward +x)
  const fx = 10 * s, face = o.face || 'neutral';
  const ex1 = fx - 15 * s, ex2 = fx + 15 * s, ey = hy - 4 * s;
  const blink = ((NOW + seed * 1.7) % 3.3 + 3.3) % 3.3 < .13 || o.eyes === 'closed', wide = face === 'shout' || o.mouth === 'open';
  if (face === 'happy' || face === 'cheer') { for (const ex of [ex1, ex2]) { ctx.beginPath(); ctx.arc(ex, ey + 4 * s, 8 * s, Math.PI * 1.1, Math.PI * 1.9); path(null, INK, 4 * s); } }
  else if (blink) { for (const ex of [ex1, ex2]) { ctx.beginPath(); ctx.arc(ex, ey - 2 * s, 8 * s, Math.PI * .15, Math.PI * .85); path(null, INK, 3.4 * s); } }
  else { const lk = (o.look || 0) * 3 * s + 2 * s, ry = (wide ? 13 : 11) * s; for (const ex of [ex1, ex2]) { ell(ex, ey, 9.5 * s, ry, '#ffffff', INK, 2.6 * s);
      ell(ex + lk, ey + 1.5 * s, 5.2 * s, 6.4 * s, '#2b2118', null, 0); circ(ex + lk - 1.8 * s, ey - 1.5 * s, 1.9 * s, '#ffffff', null, 0);
      if (face === 'angry' || face === 'shout') { ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey, 9.5 * s, ry, 0, 0, 7); ctx.clip(); ctx.fillStyle = shade(sk, -.1); ctx.fillRect(ex - 12 * s, ey - ry - 2 * s, 24 * s, ry * .7); ctx.restore(); ell(ex, ey, 9.5 * s, ry, null, INK, 2.6 * s); } } }
  const brow = (x, y0, y1) => { seg(x - 8 * s, ey - y0 * s, x + 8 * s, ey - y1 * s, hair || INK, 4.2 * s); };
  if (face === 'angry' || face === 'shout') { brow(ex1, 22, 14); brow(ex2, 14, 22); }
  else if (face === 'sad' || face === 'cold') { brow(ex1, 16, 21); brow(ex2, 21, 16); }
  else if (!(face === 'happy' || face === 'cheer') && !blink) { brow(ex1, 19, 20); brow(ex2, 20, 19); }
  else { brow(ex1, 21, 22); brow(ex2, 22, 21); }
  ball(fx + 5 * s, hy + 9 * s, 7.5 * s, shade(sk, -.06), lw * .55, .3, -.3);
  { ctx.save(); ctx.globalAlpha *= .3; ell(fx - 30 * s, hy + 16 * s, 9 * s, 5 * s, '#ff6b6b', null, 0); ell(fx + 28 * s, hy + 16 * s, 8 * s, 5 * s, '#ff6b6b', null, 0); ctx.restore(); }
  if (o.glasses) { circ(ex1, ey, 10 * s, null, INK, 2.6 * s); circ(ex2, ey, 10 * s, null, INK, 2.6 * s); seg(ex1 + 10 * s, ey, ex2 - 10 * s, ey, INK, 2.6 * s); }
  const my = hy + 25 * s;
  const openMouth = (rx, ry) => { ctx.save(); ctx.beginPath(); ctx.ellipse(fx, my, rx, ry, 0, 0, 7); ctx.fillStyle = '#5a1a14'; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(fx - rx, my - ry, rx * 2, ry * .38); ell(fx + 2 * s, my + ry * .75, rx * .6, ry * .45, '#e0645a', null, 0); ctx.restore(); ell(fx, my, rx, ry, null, INK, 3 * s); };
  if (o.talk != null) { const k = clamp(o.talk); openMouth(11 * s, (3 + 11 * k) * s); }
  else if (face === 'shout' || face === 'cheer' || o.mouth === 'open') openMouth(12 * s, 14 * s);
  else if (face === 'happy') { ctx.save(); ctx.beginPath(); ctx.moveTo(fx - 14 * s, my - 6 * s); ctx.quadraticCurveTo(fx, my - 3 * s, fx + 14 * s, my - 6 * s); ctx.quadraticCurveTo(fx + 12 * s, my + 12 * s, fx, my + 12 * s); ctx.quadraticCurveTo(fx - 12 * s, my + 12 * s, fx - 14 * s, my - 6 * s); ctx.closePath();
    ctx.fillStyle = '#5a1a14'; ctx.fill(); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(fx - 15 * s, my - 8 * s, 30 * s, 7 * s); ell(fx, my + 12 * s, 8 * s, 5 * s, '#e0645a', null, 0); ctx.restore();
    ctx.beginPath(); ctx.moveTo(fx - 14 * s, my - 6 * s); ctx.quadraticCurveTo(fx, my - 3 * s, fx + 14 * s, my - 6 * s); ctx.quadraticCurveTo(fx + 12 * s, my + 12 * s, fx, my + 12 * s); ctx.quadraticCurveTo(fx - 12 * s, my + 12 * s, fx - 14 * s, my - 6 * s); path(null, INK, 3 * s); }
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
  } else if (o.hat === 'cap') { const cc = o.capCol || '#5a4632';
    ctx.beginPath(); ctx.moveTo(hr * .55, top + 30 * s); ctx.quadraticCurveTo(hr * 1.25, top + 26 * s, hr * 1.45, top + 40 * s); ctx.quadraticCurveTo(hr * 1.0, top + 44 * s, hr * .45, top + 40 * s); ctx.closePath(); path(shade(cc, -.25), INK, lw);
    ctx.beginPath(); ctx.arc(0, top + 34 * s, hr * 1.0, Math.PI * 1.04, Math.PI * 1.96); ctx.closePath(); path(ballGrad(0, top + 10 * s, hr, cc), INK, lw);
    seg(0, top + 2 * s, hr * .15, top + 32 * s, shade(cc, -.3), 2.5 * s); circ(0, top + 1 * s, 5 * s, shade(cc, .2), INK, 2 * s);
    if (o.logo) { ctx.save(); ctx.font = `${Math.round(24 * s)}px Bangers`; ctx.textAlign = 'center'; ctx.fillStyle = o.logo[1]; ctx.fillText(o.logo[0], hr * .45, top + 28 * s); ctx.restore(); } }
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
  const txt = cur[1]; ctx.save(); ctx.font = '78px Bangers'; const fs = Math.min(78, 78 * 900 / ctx.measureText(txt).width); ctx.font = `${fs}px Bangers`; const tw = ctx.measureText(txt).width + 70, bh = 104, x = W / 2, y = 190;
  const k = cur[0] === 0 ? 1 : backOut(clamp(since / 0.32)); ctx.translate(x, y); ctx.scale(k, k);
  rrect(-tw / 2 + 9, -bh / 2 + 10, tw, bh, 18); ctx.fillStyle = 'rgba(30,20,10,.55)'; ctx.fill();
  rrect(-tw / 2, -bh / 2, tw, bh, 18); path('#f5e8c8', INK, 7);
  rrect(-tw / 2 + 9, -bh / 2 + 9, tw - 18, bh - 18, 12); path(null, 'rgba(43,33,24,.25)', 2.5);
  ctx.font = `${fs}px Bangers`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText(txt, 0, 6);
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

// ---------- this episode's props ----------
const mod = (a, m) => ((a % m) + m) % m;
const KID = { coat: 'hoodie', hat: 'cap', capCol: '#2f62b8', skin: SKIN[2], hair: '#2b1a10', pants: '#34466e' };
const WALLS = ['#f6f3ea', '#f3dfb8', '#d7e6ef', '#f1d1cf', '#dfeccf'], ROOFS = ['#c2463a', '#3d5a8a', '#6a4a3a', '#4b7a4f'];
function groundScroll(c0, c1, off, hz = 780) { const g = ctx.createLinearGradient(0, hz, 0, H); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(-200, hz, W + 400, H - hz + 200);
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = .9; const x0 = -mod(off, 1080); for (const dx of [-1080, 0, 1080]) ctx.drawImage(GRASS, x0 + dx, hz, W, H - hz + 60); ctx.restore();
  { const h = ctx.createLinearGradient(0, hz - 140, 0, hz + 120); h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(.55, 'rgba(255,250,240,.22)'); h.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = h; ctx.fillRect(-200, hz - 140, W + 400, 260); }
  seg(-200, hz, W + 200, hz, 'rgba(43,33,24,.35)', 3); }
function road(y, h, off, col = '#6f7179', lanes = 1) { rrect(-40, y, W + 80, h, 0); path(vertGrad(y, y + h, col, .12, -.18), INK, 5);
  seg(-40, y + 8, W + 40, y + 8, '#d9d4c4', 6); seg(-40, y + h - 8, W + 40, y + h - 8, '#d9d4c4', 6);
  for (let l = 1; l <= lanes; l++) { const yy = y + h * l / (lanes + 1); for (let x = -mod(off, 200) - 200; x < W + 200; x += 200) { ctx.fillStyle = l === 1 && lanes > 1 ? '#f2c23a' : '#f4f1e8'; ctx.fillRect(x, yy - 6, 100, 12); } } }
function each(off, spacing, seed, fn) { const i0 = Math.floor((off - 400) / spacing); for (let i = i0; i <= i0 + Math.ceil((W + 800) / spacing); i++) fn(i * spacing - off, rng(seed + i * 131)); }
function houses(off, y, s, spacing, seed, broken = -1) { each(off, spacing, seed, (x, r) => { r(); house(x, y, s * (.9 + r() * .2), WALLS[Math.floor(r() * WALLS.length)], ROOFS[Math.floor(r() * ROOFS.length)]);
  if (broken >= 0) shatter(x, y, s, broken, r); }); }
function shatter(x, y, s, age, r) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (const wx of [-43, 43]) { rrect(wx - 13, -66, 26, 24, 2); path('#2a3040', INK, 4); seg(wx - 10, -62, wx + 6, -46, '#9fc6dd', 2); seg(wx + 10, -63, wx - 4, -45, '#9fc6dd', 2);
    for (let k = 0; k < 4; k++) { const fx = wx + (r() - .5) * 30 + age * (r() - .2) * 160, fy = -54 + age * age * 900 + r() * 10; if (fy > 4) continue; ctx.save(); ctx.translate(fx, fy); ctx.rotate(age * 12 + k);
      ctx.beginPath(); ctx.moveTo(-7, -5); ctx.lineTo(8, -3); ctx.lineTo(0, 9); ctx.closePath(); path('#cfe6f3', INK, 2); ctx.restore(); } } ctx.restore(); }
function trees(off, y, spacing, seed, r0, cols = ['#4f9a45', '#3f8a3a', '#5aa64b']) { each(off, spacing, seed, (x, r) => { const rr = r0 * (.75 + r() * .5); seg(x, y, x, y - rr, INK, 16); seg(x, y, x, y - rr, '#7a5230', 10); ball(x, y - rr * 1.5, rr, cols[Math.floor(r() * cols.length)], 4, .35, -.4); }); }
function speedLines(t, n, k, col = '#ffffff', seed = 7, y0 = 260, y1 = 1600) { if (k <= 0) return; const r = rng(seed); ctx.save();
  for (let i = 0; i < n; i++) { const y = lerp(y0, y1, r()), len = (140 + r() * 360) * k, sp = 1800 + r() * 2600, x = W + 300 - mod(t * sp + r() * 4000, W + 900);
    ctx.globalAlpha = (.35 + r() * .45) * Math.min(1, k); seg(x, y, x + len, y, col, 3 + r() * 6); } ctx.restore(); }
function runner(id, o, t, n = 0, gap = 70) { for (let k = n; k >= 1; k--) guy({ ...o, x: o.x - k * gap, alpha: .5 * (n - k + 1) / (n + 1), talk: undefined, eyes: undefined }); return G(id, o, t); }
function stopwatch(x, y, r, ang, label) { ctx.save(); ctx.translate(x, y);
  rrect(-20, -r - 46, 40, 34, 8); path(sideGrad(-20, 20, '#c9ccd2'), INK, 5); seg(r * .72, -r * .72, r * .9, -r * .9, INK, 14);
  ball(0, 0, r + 16, '#d8dbe2', 6, .4, -.35); circ(0, 0, r, '#fffdf6', INK, 5);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; seg(Math.sin(a) * r * .8, -Math.cos(a) * r * .8, Math.sin(a) * r * .92, -Math.cos(a) * r * .92, INK, i % 3 ? 3 : 6); }
  if (label) { ctx.font = `${Math.round(r * .34)}px Bangers`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText(label, 0, r * .42); }
  seg(0, 0, Math.sin(ang) * r * .82, -Math.cos(ang) * r * .82, INK, 11); seg(0, 0, Math.sin(ang) * r * .8, -Math.cos(ang) * r * .8, '#e53a2f', 6); circ(0, 0, 11, INK, null, 0); ctx.restore(); }
function carBack(x, y, col) { ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(-130, -100); ctx.lineTo(-85, -196); ctx.lineTo(85, -196); ctx.lineTo(150, -100); ctx.closePath(); path(sideGrad(-130, 150, col), INK, 6);
  rrect(-98, -184, 88, 74, 8); path('#bfe0f2', INK, 4); rrect(4, -184, 100, 74, 8); path('#bfe0f2', INK, 4); ctx.restore(); }
function carFront(x, y, col) { ctx.save(); ctx.translate(x, y); rrect(-215, -118, 430, 96, 34); path(vertGrad(-118, -22, col, .3, -.3), INK, 6); spec(-120, -100, 60, 8, .4);
  ell(205, -84, 10, 16, '#fff6c0', INK, 3); rrect(-215, -60, 30, 16, 6); path('#e53a2f', INK, 3);
  for (const wx of [-125, 125]) { ball(wx, -22, 44, '#34343c', 6, .25, -.3); circ(wx, -22, 16, '#c9ccd2', INK, 4); } ctx.restore(); }
function puffs(x, y, t, n, spread, col = '#d8d4cc', a0 = .6, rate = 3) { ctx.save(); for (let i = 0; i < n; i++) { const age = mod(t * rate + i / n, 1);
  ctx.globalAlpha = (1 - age) * a0; circ(x - age * spread, y - age * 90 + Math.sin(i * 7) * 12, 18 + age * 56, col, null, 0); } ctx.restore(); }
function stars(seed, n, a = 1, off = 0) { const r = rng(seed); ctx.save(); for (let i = 0; i < n; i++) { const x = mod(r() * W - off * (.2 + r()), W), y = r() * H, z = r();
  ctx.globalAlpha = a * (.4 + .6 * z); circ(x, y, 1.5 + z * 3, '#ffffff', null, 0); } ctx.restore(); }
function earth(x, y, R, t) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.clip(); ctx.fillStyle = ballGrad(x, y, R, '#2f7fd0', .35, -.5); ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
  const r = rng(4); for (let i = 0; i < 26; i++) { const a = r() * 6.28 + t * .05, d = Math.sqrt(r()) * R * .9; ctx.globalAlpha = .95; ell(x + Math.cos(a) * d, y + Math.sin(a) * d, R * (.04 + r() * .07), R * (.03 + r() * .05), r() < .8 ? '#4f9a45' : '#c9b46a', null, 0); }
  ctx.globalAlpha = .55; for (let i = 0; i < 7; i++) { const a = r() * 6.28 - t * .08, d = r() * R * .85; ell(x + Math.cos(a) * d, y + Math.sin(a) * d, R * (.1 + r() * .14), R * .035, '#ffffff', null, 0); }
  ctx.restore(); ctx.save(); ctx.globalAlpha = .5; circ(x, y, R + 14, null, '#9fd2ff', 22); ctx.restore(); circ(x, y, R, null, INK, 6); }
function plusOnes(t, x, y) { for (const tk of EV.ticks) { const a = t - tk; if (a < 0 || a > .8) continue; const k = backOut(clamp(a / .15)); ctx.save(); ctx.globalAlpha = 1 - clamp((a - .5) / .3);
  ctx.translate(x + 70, y - a * 160); ctx.scale(k, k); stroked('+1 MPH', 0, 0, 64, 'Bangers', YEL, INK, 12); ctx.restore(); } }
function zap(x, y, t, n, R) { const r = rng(Math.floor(t * 12)); ctx.save(); for (let i = 0; i < n; i++) { let a = r() * 6.28, px = x + Math.cos(a) * R * .5, py = y + Math.sin(a) * R * .3;
  ctx.beginPath(); ctx.moveTo(px, py); for (let k = 0; k < 4; k++) { px += Math.cos(a) * R * .2 + (r() - .5) * 30; py += Math.sin(a) * R * .15 + (r() - .5) * 30; ctx.lineTo(px, py); }
  ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.lineJoin = 'round'; ctx.stroke(); ctx.strokeStyle = YEL; ctx.lineWidth = 5; ctx.stroke(); } ctx.restore(); }
function suburbBG(off, t) { sky('#8fc6ea', '#e6f1f3'); cloud(mod(200 - off * .05, W + 400) - 200, 330, .8); cloud(mod(820 - off * .04, W + 400) - 200, 430, .65);
  trees(off * .35, 790, 120, 21, 34, ['#4f9a45', '#3f8a3a', '#5aa64b']); houses(off * .6, 860, .95, 330, 33); groundScroll('#8fd05a', '#2f7d2a', off, 860); }
function sidewalk(off, y = 1120) { rrect(-40, y, W + 80, 260, 0); path(vertGrad(y, y + 260, '#d9d6cf', .1, -.15), INK, 5); for (let x = -mod(off, 180) - 180; x < W + 180; x += 180) seg(x, y, x - 60, y + 260, 'rgba(43,33,24,.3)', 3); }

// ---------- scenes ----------
function sceneIntro(t, t0, t1) {
  suburbBG(0, t); sidewalk(0);
  const lt = q12(t), fa = M('s1:faster');
  stopwatch(800, 640, 120, t * Math.PI * 2 * .6);
  if (t > fa) zap(540, 1260, t, 4, 220);
  G('K', { ...KID, x: 520, y: 1330, s: 1.65, pose: t > fa ? 'shrug' : 'stand', face: 'neutral', mouth: t > fa ? 'open' : undefined, look: 1, phase: lt * 6 }, lt);
}
function sceneRule(t, t0, t1) {
  const d = t - t0, off = 40 * d * d, st = M('s2:stop'); suburbBG(off, t); sidewalk(off);
  const lt = q12(t), running = t > st - .2, ga = M('s2:gain');
  let tick = 0; for (const tk of EV.ticks) if (t >= tk) tick++;
  stopwatch(850, 560, 100, tick * Math.PI / 6 + (t - (EV.ticks[tick - 1] ?? t)) * 0, null);
  const k = runner('K', { ...KID, x: 500, y: 1330, s: 1.6, pose: running ? 'run' : 'walk', face: running ? 'shout' : t > ga ? 'neutral' : 'happy', mouth: t > ga ? 'open' : undefined, phase: lt * (running ? 16 : 7 + d * 1.2) }, lt);
  if (k.head) plusOnes(t, k.head[0], k.head[1]);
}
function sceneJog(t, t0, t1) {
  const off = (t - t0) * 420; sky('#9fd0f0', '#eaf5f5'); cloud(mod(300 - off * .05, W + 400) - 200, 360, .9); bird(700 - (t - t0) * 40, 420 + Math.sin(t * 5) * 8, 1.5);
  mountains(800, 7, '#9bb6c9', null); trees(off * .3, 810, 110, 41, 30, ['#5aa64b', '#4f9a45']); trees(off * .7, 900, 260, 43, 48);
  groundScroll('#94d466', '#2f7d2a', off, 880); rrect(-40, 1180, W + 80, 200, 0); path(vertGrad(1180, 1380, '#d8b98a', .15, -.15), INK, 5);
  trees(off * 1.6, 1820, 520, 47, 70);
  const lt = q12(t); runner('K', { ...KID, x: 500, y: 1330, s: 1.6, pose: 'run', face: 'happy', phase: lt * 12 }, lt);
}
function sceneTrack(t, t0, t1) {
  const off = (t - t0) * 1100, pa = M('s4:passed'); sky('#86bfe8', '#dcecf4');
  // stands with crowd
  rrect(-40, 470, W + 80, 330, 0); path(vertGrad(470, 800, '#8d97a6', .1, -.2), INK, 5);
  each(off * .4, 46, 61, (x, r) => { for (let row = 0; row < 6; row++) { const y = 510 + row * 48 + (row % 2) * 4, xx = x + (row % 2) * 23; ball(xx, y + Math.sin(t * 9 + x + row) * 3, 17, ['#e53a2f', '#2f62b8', '#f2c23a', '#f3c99a', '#4b8a4f', '#ffffff'][Math.floor(r() * 6)], 3, .3, -.3); } });
  groundScroll('#5aa64b', '#3f8a3a', off * .8, 800); rrect(-40, 960, W + 80, 560, 0); path(vertGrad(960, 1520, '#d25c3c', .12, -.2), INK, 5);
  for (const y of [1060, 1190, 1320, 1450]) seg(-40, y, W + 40, y, '#f4f1e8', 6);
  each(off, 900, 71, (x) => { ctx.save(); ctx.globalAlpha = .9; stroked('8', x, 1390, 70, 'Bangers', '#f4f1e8', 'rgba(0,0,0,0)', 1); ctx.restore(); });
  const lt = q12(t), kx = lerp(160, 760, ss(t0 + .2, pa + .9, t)), sx = 600 - Math.max(0, t - pa) * 150 - lerp(0, 120, ss(t0, pa, t));
  G('SP', { x: sx, y: 1180, s: 1.3, coat: 'teal', skin: SKIN[3], hair: '#1a1410', pants: '#1f2a3a', shoe: '#ffd23f', sole: '#2b2118', pose: 'run', face: t > pa + .2 ? 'shout' : 'angry', phase: lt * 15 + 1, lean: .1 }, lt);
  runner('K', { ...KID, x: kx, y: 1340, s: 1.6, pose: 'run', face: 'happy', phase: lt * 22, lean: .08 }, lt, t > pa - .4 ? 3 : 0, 80);
  speedLines(t, 14, ss(pa - .3, pa + .2, t) * .7, '#ffffff', 11);
}
function sceneHighway(t, t0, t1) {
  const off = (t - t0) * 2200; sky('#7fbbe8', '#e3eff3'); cloud(mod(240 - off * .02, W + 400) - 200, 330, .8);
  mountains(820, 19, '#97a9bf', '#ffffff'); trees(off * .25, 830, 90, 81, 26, ['#5aa64b', '#4f9a45']);
  groundScroll('#8fcf5f', '#2f7d2a', off * .6, 820); road(920, 560, off, '#6c6e76', 2);
  each(off, 260, 3, (x) => { seg(x, 900, x, 940, INK, 8); }); seg(-40, 905, W + 40, 905, '#c9ccd2', 10); seg(-40, 905, W + 40, 905, INK, 2);
  const lt = q12(t), ho = M('s5:honking'), bob = [ho, ho + .32, M('s5:cars') + .1].reduce((a, h) => a + Math.max(0, 1 - Math.abs(t - h) / .1) * 8, 0);
  const cx = 360 + Math.sin(t * 1.3) * 30, cy = 1190 - bob, col = '#2f62b8';
  carBack(cx, cy, col); G('DR', { x: cx + 54, y: cy - 30, s: .55, coat: 'black', skin: SKIN[0], hair: '#7a4a22', pose: 'argue', face: 'angry', gun: false, phase: lt * 6, noShadow: true }, lt); carFront(cx, cy, col);
  puffs(cx - 220, cy - 40, t, 6, 260, '#bdbab4', .45);
  runner('K', { ...KID, x: 740, y: 1440, s: 1.4, pose: 'run', face: t > M('s5:cars') ? 'sad' : 'happy', phase: lt * 26, lean: .12 }, lt, 3, 70);
  speedLines(t, 22, .9, '#ffffff', 13);
}
function sceneSmoke(t, t0, t1) {
  const off = (t - t0) * 3200; sky('#f4c27a', '#fbe6bf', 800); circ(260, 520, 90, '#fff1b0', null, 0);
  mountains(800, 29, '#c98a5c', null); groundScroll('#e2b36a', '#a8743a', off * .8, 800); road(1040, 380, off, '#73665a', 1);
  each(off * .9, 700, 5, (x, r) => { ctx.save(); ctx.translate(x, 960); seg(0, 0, 0, -150, INK, 30); seg(0, 0, 0, -150, '#4b8a4f', 22); seg(0, -70, -40, -110, INK, 22); seg(0, -70, -40, -110, '#4b8a4f', 15); seg(-40, -110, -40, -140, INK, 22); seg(-40, -110, -40, -140, '#4b8a4f', 15); ctx.restore(); });
  const lt = q12(t), sm = M('s6:smoking'), kx = 600, ky = 1360, s = 1.55;
  if (t > sm) puffs(kx - 30, ky - 10, t, 14, 520, '#bab6ae', .65, 4);
  const hurt = EV.splats.filter(x => t >= x).length;
  const k = runner('K', { ...KID, x: kx, y: ky, s, pose: 'run', face: hurt ? 'sad' : 'happy', mouth: hurt ? 'open' : undefined, phase: lt * 30, lean: .14, tilt: hurt ? Math.sin(t * 20) * .05 : 0 }, lt, 4, 65);
  if (k.head) { const fx = k.head[0] + 14, fy = k.head[1] + 100;
    EV.splats.forEach((ts, i) => { const a = t - ts, r = rng(i * 17 + 3), ox = (r() - .5) * 60, oy = (r() - .5) * 50;
      if (a < 0 && a > -.3) { const k2 = 1 + a / .3; const bx = lerp(W + 60, fx + ox, k2), by = lerp(fy + oy - 120, fy + oy, k2); ell(bx, by, 14, 9, '#2b2118', null, 0); ell(bx - 4, by - 8, 9, 5, 'rgba(255,255,255,.6)', INK, 2); }
      if (a >= 0) { ell(fx + ox, fy + oy, 16, 11, '#9bd13a', INK, 3); if (a < .3) FX.push({ kind: 'hit', x: fx + ox, y: fy + oy, age: a }); } }); }
  speedLines(t, 26, 1, '#fff6e0', 17);
}
function sceneBoom(t, t0, t1) {
  const sb = M('s7:sound'), sh = M('s7:shatters') - .2, A = t < sb, off = (Math.min(t, sb) - t0) * 4200;
  suburbBG(off, t); sidewalk(off);
  if (!A) { // houses in the near row lose their windows
    each(off * .6, 330, 33, (x, r) => { r(); r(); r(); if (t > sh) shatter(x, 860, .95 * (.9 + rng(33 + Math.round((x + off * .6) / 330) * 131)() * .2), t - sh, r); }); }
  const lt = q12(t), kx = A ? 560 : 560 + (t - sb) * 7000, ky = 1330;
  if (A) { // vapor cone
    const k = ss(t0 + .5, sb, t); ctx.save(); ctx.globalAlpha = .55 * k; ctx.beginPath(); ctx.moveTo(kx + 150, ky - 150); ctx.quadraticCurveTo(kx - 60, ky - 420, kx - 260, ky - 430); ctx.lineTo(kx - 260, ky + 120); ctx.quadraticCurveTo(kx - 60, ky + 110, kx + 150, ky - 150);
    const g = ctx.createLinearGradient(kx + 150, 0, kx - 260, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fill(); ctx.restore();
    runner('K', { ...KID, x: kx, y: ky, s: 1.55, pose: 'run', face: 'shout', phase: lt * 34, lean: .16 }, lt, 5, 60);
    speedLines(t, 30, 1, '#ffffff', 19);
  } else {
    const a = t - sb; ctx.save(); for (let i = 0; i < 4; i++) { const ai = a - i * .12; if (ai < 0) continue; ctx.globalAlpha = Math.max(0, 1 - ai / 1.1) * .9; ell(560, ky - 150, 200 + ai * 1500, 120 + ai * 900, null, '#ffffff', 22 - i * 4); } ctx.restore();
    puffs(560, ky - 20, t, 10, -600, '#e0d6c4', .7 * (1 - ss(sb, sb + 3, t)), 1.5);
    if (kx < W + 200) runner('K', { ...KID, x: kx, y: ky, s: 1.55, pose: 'run', face: 'shout', phase: lt * 34, lean: .16 }, lt, 5, 90);
    if (t > sh - .6) G('N1', { x: 300, y: 1190, s: .9, coat: 'purple', skin: SKIN[0], bald: true, pants: '#6b6f78', shoe: '#7a5230', sole: '#3b2a1a', glasses: true, pose: t > sh ? 'argue' : 'stand', face: t > sh ? 'shout' : 'neutral', phase: lt * 7 }, lt);
  }
}
function sceneMeteor(t, t0, t1) {
  const off = (t - t0) * 6000; sky('#3b2a6a', '#f08a4b', 820); stars(5, 50, .6);
  circ(800, 760, 120, '#ffcf6b', null, 0);
  ctx.save(); ctx.globalAlpha = .9; mountains(840, 37, '#7a4a5e', null); ctx.restore(); groundScroll('#c77a45', '#6a3a24', off * .8, 840);
  const lt = q12(t), kx = 620, ky = 1320, s = 1.55, gl = M('s8:glow'), heat = ss(t0, gl + .2, t);
  // fire trail
  ctx.save(); for (let i = 0; i < 3; i++) { const fl = Math.sin(t * 40 + i * 2) * 20; ctx.beginPath(); ctx.moveTo(kx + 90, ky - 200 - i * 10); ctx.quadraticCurveTo(kx - 200, ky - 330 - fl, kx - 760 * heat, ky - 160 + fl);
    ctx.quadraticCurveTo(kx - 200, ky + 10 + fl, kx + 90, ky - 60 + i * 10); ctx.closePath(); const g = ctx.createLinearGradient(kx + 90, 0, kx - 700, 0);
    g.addColorStop(0, ['rgba(255,250,200,.95)', 'rgba(255,190,60,.8)', 'rgba(255,90,30,.7)'][i]); g.addColorStop(1, 'rgba(255,60,20,0)'); ctx.globalAlpha = heat; ctx.fillStyle = g; ctx.fill(); } ctx.restore();
  { const g = ctx.createRadialGradient(kx, ky - 160, 20, kx, ky - 160, 360); g.addColorStop(0, `rgba(255,220,120,${.75 * heat})`); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.fillRect(kx - 400, ky - 560, 800, 800); }
  runner('K', { ...KID, x: kx, y: ky, s, pose: 'run', face: 'shout', phase: lt * 36, lean: .18 }, lt, 4, 70);
    speedLines(t, 30, 1, '#ffd08a', 23);
}
function sceneEscape(t, t0, t1) {
  const fly = M('s9:fly') - .3, k = ss(fly, fly + 1.6, t), off = (t - t0) * 7000, lt = q12(t);
  sky(`rgb(${Math.round(lerp(127, 5, k))},${Math.round(lerp(187, 8, k))},${Math.round(lerp(232, 30, k))})`, `rgb(${Math.round(lerp(227, 20, k))},${Math.round(lerp(239, 24, k))},${Math.round(lerp(243, 60, k))})`, 1920);
  stars(9, 120, k);
  const k2 = ss(fly + .6, t1, t);
  if (k > .02) earth(540, lerp(4200, 2350, k) - k2 * 380, lerp(2600, 760, k2 * .9 + k * .1), t);
  const hz = 800 + k * 1300; if (hz < H + 50) { ctx.save(); ctx.translate(0, k * 1300); trees(off * .3, 800, 110, 51, 28); groundScroll('#8fd05a', '#2f7d2a', off * .8, 800); road(1080, 320, off, '#6c6e76', 1); ctx.restore(); }
  const kx = lerp(560, 600, k), ky = lerp(1320, 1050, k) - k2 * 120;
  if (k > 0) { ctx.save(); ctx.globalAlpha = k; const g = ctx.createLinearGradient(0, ky - 100, 0, ky + 420); g.addColorStop(0, 'rgba(255,240,180,.95)'); g.addColorStop(1, 'rgba(255,90,30,0)'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(kx - 60, ky - 80); ctx.quadraticCurveTo(kx - 90 + Math.sin(t * 40) * 15, ky + 200, kx - 30, ky + 440); ctx.quadraticCurveTo(kx + 40, ky + 200, kx + 60, ky - 80); ctx.closePath(); ctx.fill(); ctx.restore(); }
  runner('K', { ...KID, x: kx, y: ky, s: 1.55, pose: k > .3 ? 'cheer' : 'run', face: k > .3 ? 'cheer' : 'shout', phase: lt * 36, lean: k > .3 ? 0 : .18, rot: k > .3 ? .25 : 0, noShadow: k > .1 }, lt, k > .3 ? 0 : 4, 70);
  if (k < .5) speedLines(t, 26, 1 - k * 2, '#ffffff', 29);
}
function sceneLight(t, t0, t1) {
  ctx.fillStyle = '#05081a'; ctx.fillRect(-200, -200, W + 400, H + 400); const cx = 540, cy = 900, sp = M('s10:speed'), lt = q12(t);
  const r = rng(77); ctx.save(); for (let i = 0; i < 160; i++) { const a = r() * 6.28, base = r(), d = mod(base + (t - t0) * (.5 + r()) * (.6 + 1.2 * ss(t0, sp, t)), 1), d0 = 40 + d * d * 1400, len = 30 + d * d * 900 * (1 + ss(t0, sp, t));
    ctx.globalAlpha = .3 + d * .7; seg(cx + Math.cos(a) * d0, cy + Math.sin(a) * d0, cx + Math.cos(a) * (d0 + len), cy + Math.sin(a) * (d0 + len), ['#ffffff', '#bfe3ff', '#9fc6ff', '#e6d0ff'][i % 4], 2 + d * 7); } ctx.restore();
  { const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 500); g.addColorStop(0, 'rgba(200,230,255,.55)'); g.addColorStop(1, 'rgba(120,160,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  stopwatch(860, 560, 90, Math.PI * .37, '21 YRS');
  const st = 1 + .5 * ss(t0, sp + .3, t);
  ctx.save(); ctx.translate(cx, 1150); ctx.scale(st, 1 / Math.sqrt(st)); ctx.translate(-cx, -1150);
  runner('K', { ...KID, x: cx, y: 1260, s: 1.45, pose: 'run', face: 'shout', phase: lt * 40, lean: .2, noShadow: true }, lt, 6, 50); ctx.restore();
  const fl = ss(sp, sp + .5, t) * (1 - ss(sp + .6, sp + 1.6, t)); if (fl > 0) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,255,255,${.85 * fl})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
}
function sceneOutro(t, t0, t1) {
  suburbBG(0, t); sidewalk(0); const lt = q12(t), tell = M('s11:tell');
  G('X1', { ...KID, x: 320, y: 1320, s: 1.55, pose: 'cheer', jump: true, face: 'cheer', phase: lt * 7, y: 1320 - Math.abs(Math.sin(t * 6)) * 30 }, lt);
  G('X2', { x: 770, y: 1320, s: 1.55, coat: 'purple', hat: 'cap', capCol: '#c8282e', hair: '#c98a3a', skin: SKIN[0], shoe: '#2b2118', sole: '#f4f4f4', pose: t < tell ? 'cross' : 'argue', face: t < tell ? 'neutral' : 'angry', flip: true, phase: lt * 7 + 1 }, lt);
  const k = backOut(clamp((t - tell) / .35)); if (k > 0) { ctx.save(); ctx.translate(540, 600); ctx.scale(k, k); ctx.rotate(Math.sin(t * 3) * .06); stroked('?', 0, 0, 300, 'Bangers', YEL, INK, 20); ctx.restore(); }
}
const FN = { intro: sceneIntro, rule: sceneRule, jog: sceneJog, track: sceneTrack, highway: sceneHighway, smoke: sceneSmoke, boom: sceneBoom, meteor: sceneMeteor, escape: sceneEscape, light: sceneLight, outro: sceneOutro };
const SHAKE = { boom: [34, .7], launch: [16, .5], splat: [6, .12], honk: [4, .1] };

// ---------- frame ----------
function draw(t) {
  let i = 0; for (let j = 0; j < EV.scenes.length; j++) if (t >= EV.scenes[j][1]) i = j;
  const [name, t0] = EV.scenes[i], t1 = EV.scenes[i + 1] ? EV.scenes[i + 1][1] : EV.duration;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const z = 1.0 + .05 * ss(t0, t1, t) + .05 * (1 - ss(t0, t0 + .25, t));
  let sx = 0, sy = 0; for (const c of EV.cues) { const S_ = SHAKE[c.type]; if (!S_) continue; const a = t - c.t; if (a >= 0 && a < S_[1]) { const r = rng(Math.floor(t * 30) + Math.floor(c.t * 100)); const f = 1 - a / S_[1]; sx += (r() - .5) * 2 * S_[0] * f; sy += (r() - .5) * 2 * S_[0] * f; } }
  // a small constant rumble once you're fast
  if (['highway', 'smoke', 'boom', 'meteor'].includes(name)) { const r = rng(Math.floor(t * 24)); sx += (r() - .5) * 6; sy += (r() - .5) * 6; }
  ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z) + sx, 900 * (1 - z) + sy);
  POS = {}; FX = []; SHOTS = []; NOW = t; SCENE_T0 = t0;
  FN[name](t, t0, t1);
  drawFX();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  { const g = ctx.createRadialGradient(260, 200, 50, 260, 200, 1300); g.addColorStop(0, 'rgba(255,240,200,.16)'); g.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  { const g = ctx.createRadialGradient(W / 2, 900, 500, W / 2, 900, 1250); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,15,30,.38)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  bottomShade();
  drawBubbles(t); banner(t); actionWords(t); captions(t); progress(t);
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
