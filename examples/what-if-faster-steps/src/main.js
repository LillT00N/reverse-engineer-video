// "What if you got faster with every step you took?" — 2D canvas cartoon, same cast as what-if-no-sickness drawn after the user's reference sheet:
// round heads with half-lidded stern eyes, side ears, swept hair, slim suits/coats with lapels and ties, tube limbs, mitten hands.
// Overlay (banner, captions with a yellow active word, bubbles, action words) is shared with what-if-faster. Contract: window.renderFrame(t), window.READY.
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
function bigX(x, y, r, k) { if (k <= 0) return; ctx.save(); ctx.globalAlpha = clamp(k * 3); const e = backOut(clamp(k * 2.5)); ctx.translate(x, y); ctx.scale(e, e);
  seg(-r, -r, r, r, INK, 46); seg(r, -r, -r, r, INK, 46); seg(-r, -r, r, r, '#e53a2f', 30); seg(r, -r, -r, r, '#e53a2f', 30); ctx.restore(); }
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
  const r = mii(o); POS[id] = r;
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
function cannon(x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-.2); rrect(-80, -24, 160, 44, 20); path('#3f4046', INK, 5); circ(80, -2, 14, '#222', INK, 4); ctx.rotate(.2);
  circ(-10, 20, 36, '#8a5a2e', INK, 5); circ(-10, 20, 8, '#5a3a1e', INK, 3); ctx.restore(); }
function speedLines(t, n, k, col = '#ffffff', seed = 7, y0 = 260, y1 = 1600) { if (k <= 0) return; const r = rng(seed); ctx.save();
  for (let i = 0; i < n; i++) { const y = lerp(y0, y1, r()), len = (140 + r() * 360) * k, sp = 1800 + r() * 2600, x = W + 300 - mod(t * sp + r() * 4000, W + 900);
    ctx.globalAlpha = (.35 + r() * .45) * Math.min(1, k); seg(x, y, x + len, y, col, 3 + r() * 6); } ctx.restore(); }
function stars(seed, n, a = 1, off = 0) { const r = rng(seed); ctx.save(); for (let i = 0; i < n; i++) { const x = mod(r() * W - off * (.2 + r()), W), y = r() * H, z = r();
  ctx.globalAlpha = a * (.4 + .6 * z); circ(x, y, 1.5 + z * 3, '#ffffff', null, 0); } ctx.restore(); }
const mod = (a, m) => ((a % m) + m) % m;

// ---------- the new cast (after the reference sheet) ----------
let NOW = 0;
const SK = '#f2c69c';
const CAST = {
  SURG: { coat: '#f3f3f0', cut: 'lab', shirt: '#dfe7ea', tie: null, pants: '#6b6a62', shoe: '#5a3a22', hat: 'surg', mask: true, hair: '#4a2c1a', prop: 'clip' },
  DOC: { coat: '#f3f3f0', cut: 'lab', shirt: '#ffffff', tie: '#a8242a', pants: '#58534a', shoe: '#5a3a22', hair: '#4a2c1a', steth: true },
  CEO: { coat: '#2c3a58', cut: 'suit', shirt: '#ffffff', tie: '#b0262c', pants: '#2a3246', shoe: '#4a2e1a', hair: '#3a2416' },
  GEN: { coat: '#5c603a', cut: 'mil', shirt: '#cdbd8c', tie: '#6b5532', pants: '#bcae8c', shoe: '#4a2e1a', hat: 'peak', hair: '#3a2416' },
  BOSS: { coat: '#3e4046', cut: 'suit', shirt: '#ffffff', tie: '#4a2a24', pants: '#34363b', shoe: '#2a2420', hair: '#17120f', stache: true },
  PAT: { coat: '#2f9a8f', cut: 'sweater', shirt: '#ffffff', tie: null, pants: '#3b4f7a', shoe: '#f2f2f2', hair: '#b06a2a', sling: true },
};
const EXTRA = [ // random townsfolk for crowds
  { coat: '#d8553a', cut: 'sweater', pants: '#3b4f7a', shoe: '#f2f2f2', hair: '#2b1a10' }, { coat: '#3f7fc4', cut: 'suit', shirt: '#fff', tie: '#e8c040', pants: '#2a3246', shoe: '#2a2420', hair: '#7a4a22' },
  { coat: '#e2b13a', cut: 'sweater', pants: '#5c574e', shoe: '#5a3a22', hair: '#16120f' }, { coat: '#7b4bc4', cut: 'sweater', pants: '#34363b', shoe: '#f2f2f2', hair: '#c98a3a' },
  { coat: '#4b8a4f', cut: 'suit', shirt: '#fff', tie: '#a8242a', pants: '#3a3a40', shoe: '#2a2420', hair: '#3a2416' }];
const SKINS = ['#f2c69c', '#e0ac79', '#c68b55', '#8d5a34', '#f6d5b5'];

// ---------- side-view rig for running / walking (profile, facing +x) ----------
function miiSide(o) {
  const s = o.s || 1, pose = o.pose || 'run', run = pose === 'run', p = o.phase || 0, sk = o.skin || SK, coat = o.coat || '#2c3a58', pants = o.pants || '#2a3246';
  const res = { head: null }; ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.flip ? -s : s, s); if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (o.rot) { ctx.translate(0, -200); ctx.rotate(o.rot); ctx.translate(0, 200); }
  if (!o.noShadow) { const g = ctx.createRadialGradient(0, 2, 0, 0, 2, 80); g.addColorStop(0, 'rgba(0,0,0,.32)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 2, 80 - (run ? Math.abs(Math.sin(p)) * 20 : 0), 14, 0, 0, 7); ctx.fill(); }
  const amp = run ? .78 : .42, bob = run ? -Math.abs(Math.sin(p)) * 22 + 8 : -Math.abs(Math.cos(p)) * 6, lean = (run ? .2 : .05) + (o.lean || 0) * .5;
  ctx.translate(0, bob);
  const hip = [0, -142], T = 66, SH = 68;
  const leg = (ph, near) => { const th = amp * Math.sin(ph), bend = run ? .25 + 1.55 * Math.pow(Math.max(0, Math.cos(ph)), 1.3) : .15 + .6 * Math.max(0, Math.cos(ph));
    const kx = hip[0] + Math.sin(th) * T, ky = hip[1] + Math.cos(th) * T, sa = th - bend, fx = kx + Math.sin(sa) * SH, fy = ky + Math.cos(sa) * SH;
    const col = near ? pants : shade(pants, -.25);
    ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 31; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 23; ctx.stroke();
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(-sa * .6 + (run && Math.cos(ph) > 0 ? .3 : 0)); ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(-16, 10, -10, 10); ctx.lineTo(30, 10); ctx.quadraticCurveTo(36, 10, 34, 0); ctx.quadraticCurveTo(28, -12, 6, -12); ctx.closePath();
    path(vertGrad(-12, 10, near ? (o.shoe || '#4a2e1a') : shade(o.shoe || '#4a2e1a', -.25), .3, -.2), INK, 3.5); ctx.restore(); };
  const arm = (ph, near) => { const S = [6, -246], aa = -(run ? .95 : .45) * Math.sin(ph), eb = run ? 1.45 : .35;
    const ex = S[0] + Math.sin(aa) * 52, ey = S[1] + Math.cos(aa) * 52, fa = aa + eb, hx = ex + Math.sin(fa) * 48, hy = ey + Math.cos(fa) * 48;
    ctx.beginPath(); ctx.moveTo(S[0], S[1]); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 31; ctx.stroke(); ctx.strokeStyle = near ? shade(coat, .06) : shade(coat, -.22); ctx.lineWidth = 23; ctx.stroke();
    ball(hx + Math.sin(fa) * 6, hy + Math.cos(fa) * 6, 14, near ? sk : shade(sk, -.15), 3.2, .3, -.3); };
  // far limbs
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean); ctx.translate(-hip[0], -hip[1]); arm(p + Math.PI, false); ctx.restore();
  leg(p + Math.PI, false);
  // torso
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean); ctx.translate(-hip[0], -hip[1]);
  const lab = o.cut === 'lab', hem = lab ? -100 : -128;
  ctx.beginPath(); ctx.moveTo(-22, -266); ctx.quadraticCurveTo(-34, -262, -34, -240); ctx.lineTo(-30, hem); ctx.lineTo(34, hem); ctx.lineTo(34, -244); ctx.quadraticCurveTo(32, -264, 16, -268); ctx.closePath(); path(sideGrad(-34, 34, coat, -.1, .15), INK, 4);
  if (o.cut !== 'sweater') { ctx.beginPath(); ctx.moveTo(16, -268); ctx.lineTo(30, -262); ctx.lineTo(34, -214); ctx.lineTo(22, -232); ctx.closePath(); path(o.shirt || '#fff', INK, 2.5);
    if (o.tie) { seg(27, -256, 30, -204, INK, 10); seg(27, -256, 30, -204, o.tie, 6); } seg(18, -258, 26, -214, shade(coat, -.3), 3); }
  if (o.cut === 'mil') { rrect(-30, -152, 64, 12, 2); path('#5a3a22', INK, 2.5); }
  ctx.restore();
  leg(p, true);
  // head (kept a bit more upright than the body)
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean); ctx.translate(-hip[0], -hip[1]);
  ctx.translate(4, -270); ctx.rotate(-lean * .55); ctx.translate(-4, 270);
  rrect(-8, -286, 22, 24, 6); path(shade(sk, -.22), INK, 3);
  const hy = -334, face = o.face || 'neutral';
  ball(6, hy, 62, sk, 4, .28, -.22);
  ctx.beginPath(); ctx.moveTo(62, hy + 4); ctx.quadraticCurveTo(80, hy + 14, 64, hy + 26); path(shade(sk, -.04), INK, 3.5);   // nose
  ball(-14, hy + 6, 14, sk, 3.2, .15, -.3); ctx.beginPath(); ctx.arc(-14, hy + 6, 6, -1.2, 1.2); path(null, shade(sk, -.35), 2.2);  // ear
  if (o.hair && o.hat !== 'surg') { ctx.save(); ctx.beginPath(); ctx.arc(6, hy, 66, 0, 7); ctx.clip(); ctx.beginPath(); ctx.moveTo(-70, hy + 30); ctx.lineTo(-30, hy + 20); ctx.quadraticCurveTo(-28, hy - 10, -4, hy - 14);
    ctx.quadraticCurveTo(30, hy - 40, 66, hy - 24); ctx.lineTo(80, hy - 120); ctx.lineTo(-80, hy - 120); ctx.closePath(); path(ballGrad(-10, hy - 50, 70, o.hair, .25, -.35), null, 0); ctx.restore();
    ctx.beginPath(); ctx.arc(6, hy, 65, Math.PI * .82, Math.PI * 1.92); path(null, INK, 4); ctx.beginPath(); ctx.moveTo(-30, hy + 20); ctx.quadraticCurveTo(-28, hy - 10, -4, hy - 14); ctx.quadraticCurveTo(30, hy - 40, 66, hy - 24); path(null, INK, 3); }
  const ex = 40, ey = hy - 2, wide = face === 'shock' || face === 'shout', happy = face === 'happy' || face === 'cheer';
  if (happy) { ctx.beginPath(); ctx.arc(ex, ey + 4, 9, Math.PI * 1.15, Math.PI * 1.85); path(null, INK, 4); }
  else { ell(ex, ey, 10, wide ? 12 : 9.5, '#fff', INK, 2.6); ell(ex + 4, ey + 1, 5.5, 6.5, '#3b4a5a', null, 0); circ(ex + 3, ey - 2, 1.8, '#fff', null, 0);
    if (!wide) { ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey, 10, 9.5, 0, 0, 7); ctx.clip(); ctx.fillStyle = shade(sk, -.04); ctx.fillRect(ex - 12, ey - 11, 24, 10); ctx.restore(); seg(ex - 10, ey - 1, ex + 10, ey - 1, INK, 3); } }
  const by = { neutral: [-18, -14], angry: [-22, -10], shout: [-24, -10], shock: [-28, -28], sad: [-14, -24], happy: [-24, -22], cheer: [-24, -22] }[face] || [-18, -14];
  seg(ex - 12, ey + by[0], ex + 12, ey + by[1], INK, 8); seg(ex - 12, ey + by[0], ex + 12, ey + by[1], o.hair || INK, 4.5);
  if (o.mask) { ctx.beginPath(); ctx.moveTo(14, hy + 12); ctx.lineTo(70, hy + 18); ctx.quadraticCurveTo(74, hy + 40, 60, hy + 52); ctx.lineTo(20, hy + 50); ctx.closePath(); path('#eef3f4', INK, 3); seg(14, hy + 20, -12, hy + 4, '#dfe7ea', 3); }
  else { if (o.stache) { ctx.beginPath(); ctx.moveTo(40, hy + 32); ctx.quadraticCurveTo(56, hy + 24, 66, hy + 34); ctx.quadraticCurveTo(54, hy + 38, 40, hy + 32); path(o.hair, INK, 2); }
    if (wide) { ctx.save(); ctx.beginPath(); ctx.ellipse(50, hy + 44, 9, 11, 0, 0, 7); ctx.fillStyle = '#5a1a14'; ctx.fill(); ctx.restore(); ell(50, hy + 44, 9, 11, null, INK, 2.6); }
    else if (happy) { ctx.beginPath(); ctx.arc(46, hy + 34, 12, Math.PI * .25, Math.PI * .75); path(null, INK, 3.5); }
    else seg(40, hy + 44, 56, hy + 43, INK, 3.5);
    ctx.save(); ctx.globalAlpha *= .2; ell(22, hy + 26, 11, 7, '#e8706a', null, 0); ctx.restore(); }
  if (o.hat === 'surg') { ctx.beginPath(); ctx.arc(6, hy - 8, 66, Math.PI * 1.0, Math.PI * 2.0); ctx.closePath(); path(ballGrad(-8, hy - 50, 70, '#e8ecee', .3, -.25), INK, 4); }
  if (o.hat === 'peak') { const cy = hy - 50; ctx.beginPath(); ctx.ellipse(0, cy - 8, 66, 22, -.08, 0, 7); path(ballGrad(-14, cy - 24, 80, coat, .25, -.3), INK, 4); rrect(-50, cy - 4, 104, 20, 4); path('#3a2a1a', INK, 3); ctx.beginPath(); ctx.moveTo(50, cy + 14); ctx.quadraticCurveTo(84, cy + 16, 92, cy + 26); ctx.lineTo(48, cy + 22); ctx.closePath(); path('#1c1a18', INK, 3); }
  { const P = ctx.getTransform().transformPoint(new DOMPoint(10, hy - 82)); res.head = [P.x, P.y]; }
  ctx.restore();
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean); ctx.translate(-hip[0], -hip[1]); arm(p, true); ctx.restore();
  ctx.restore(); return res;
}
function mii(o) {
  if (o.side || o.pose === 'run') return miiSide(o);
  const s = o.s || 1, pose = o.pose || 'stand', ph = o.phase || 0, moving = pose === 'walk' || pose === 'run';
  const seed = o.seed ?? (o.x * .37), sk = o.skin || SK, coat = o.coat || '#2c3a58', look = o.look || 0;
  ctx.save(); ctx.translate(o.x, o.y); ctx.scale(s, s); if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (o.rot) { ctx.translate(0, -200); ctx.rotate(o.rot); ctx.translate(0, 200); }
  let bob = moving ? -Math.abs(Math.sin(ph)) * (pose === 'run' ? 16 : 7) : Math.sin(NOW * 2.6 + seed) * 2;
  if (o.jump) bob -= Math.abs(Math.sin(NOW * 7 + seed)) * 34;
  if (!o.noShadow) { const g = ctx.createRadialGradient(0, 2, 0, 0, 2, 72); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 2, 72, 15, 0, 0, 7); ctx.fill(); }
  ctx.translate(0, bob);
  const res = { head: null };
  // legs + shoes
  const lab = o.cut === 'lab', hem = lab ? -96 : -126;
  for (const sd of [-1, 1]) {
    const lift = moving ? Math.max(0, Math.sin(ph + (sd > 0 ? 0 : Math.PI))) * (pose === 'run' ? 40 : 20) : 0;
    const fx = sd * 17, fy = -lift;
    ctx.beginPath(); ctx.moveTo(sd * 16, -150); ctx.lineTo(fx, fy - 12); ctx.lineCap = 'butt';
    ctx.strokeStyle = INK; ctx.lineWidth = 31; ctx.stroke(); ctx.strokeStyle = shade(o.pants || '#2a3246', sd < 0 ? .06 : -.08); ctx.lineWidth = 23; ctx.stroke(); ctx.lineCap = 'round';
    ctx.save(); ctx.translate(sd * 22, fy - 7); ctx.beginPath(); ctx.ellipse(0, 0, 23, 12, sd * .12, Math.PI, 0); ctx.lineTo(23, 5); ctx.lineTo(-23, 5); ctx.closePath();
    path(vertGrad(-12, 5, o.shoe || '#4a2e1a', .3, -.2), INK, 3.5); ctx.restore();
  }
  ctx.rotate(o.lean || 0);
  // torso
  const hw = lab ? 50 : 41;
  const body = () => { ctx.beginPath(); ctx.moveTo(-28, -268); ctx.lineTo(28, -268); ctx.quadraticCurveTo(45, -266, 45, -248); ctx.lineTo(hw, hem); ctx.quadraticCurveTo(hw, hem + 4, hw - 4, hem + 4);
    ctx.lineTo(-hw + 4, hem + 4); ctx.quadraticCurveTo(-hw, hem + 4, -hw, hem); ctx.lineTo(-45, -248); ctx.quadraticCurveTo(-45, -266, -28, -268); ctx.closePath(); };
  body(); path(sideGrad(-hw, hw, coat, .25, -.22), INK, 4);
  if (o.cut === 'sweater') { // crew neck sweater
    ctx.beginPath(); ctx.ellipse(0, -266, 20, 9, 0, 0, Math.PI); path(shade(coat, -.2), INK, 3); seg(-hw + 4, hem - 8, hw - 4, hem - 8, shade(coat, -.2), 5);
  } else {
    ctx.beginPath(); ctx.moveTo(-15, -268); ctx.lineTo(15, -268); ctx.lineTo(0, -214); ctx.closePath(); path(o.shirt || '#fff', INK, 2.5);
    if (o.tie) { ctx.beginPath(); ctx.moveTo(-6, -266); ctx.lineTo(6, -266); ctx.lineTo(4, -255); ctx.lineTo(-4, -255); ctx.closePath(); path(shade(o.tie, -.1), INK, 2);
      ctx.beginPath(); ctx.moveTo(-4, -255); ctx.lineTo(4, -255); ctx.lineTo(8, -200); ctx.lineTo(0, -190); ctx.lineTo(-8, -200); ctx.closePath(); path(sideGrad(-8, 8, o.tie, .25, -.2), INK, 2.5); }
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 15, -268); ctx.lineTo(sd * 26, -250); ctx.lineTo(sd * 13, -238); ctx.lineTo(0, lab ? -205 : -212); ctx.closePath(); path(shade(coat, -.08), INK, 2.5); }
    if (lab) { seg(0, -205, 0, hem + 2, INK, 2.5); for (const sd of [-1, 1]) { rrect(sd > 0 ? 14 : -38, -150, 24, 20, 3); path(null, 'rgba(43,33,24,.55)', 2.5); }
      rrect(-36, -226, 18, 14, 2); path(null, 'rgba(43,33,24,.55)', 2.5); seg(-31, -232, -31, -216, '#2f62b8', 3); }
    else if (o.cut === 'mil') { for (const sd of [-1, 1]) { rrect(sd > 0 ? 12 : -34, -224, 22, 20, 3); path(shade(coat, -.05), 'rgba(43,33,24,.6)', 2.5); seg(sd > 0 ? 12 : -34, -218, sd > 0 ? 34 : -12, -218, 'rgba(43,33,24,.6)', 2);
        rrect(sd * 45 - 12, -266, 24, 8, 3); path(shade(coat, .12), INK, 2); }
      for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#c8282e', '#2f62b8', '#e8c040'][i]; ctx.fillRect(-34 + i * 7, -238, 6, 8); }
      rrect(-hw, -150, hw * 2, 12, 2); path('#5a3a22', INK, 2.5); rrect(-7, -151, 14, 14, 2); path('#e8c040', INK, 2);
      for (const y of [-196, -172]) circ(0, y, 3.5, '#e8c040', INK, 1.5); }
    else { for (const y of [-196, -170]) circ(0, y, 3.5, shade(coat, -.35), null, 0); seg(0, -212, 0, hem + 2, 'rgba(20,20,30,.35)', 2);
      for (const sd of [-1, 1]) { rrect(sd > 0 ? 13 : -35, -170, 22, 12, 2); path(null, 'rgba(255,255,255,.18)', 2.5); } }
  }
  if (o.steth) { ctx.beginPath(); ctx.moveTo(-17, -266); ctx.quadraticCurveTo(-28, -218, -8, -200); ctx.quadraticCurveTo(8, -192, 20, -208); path(null, INK, 6); ctx.beginPath(); ctx.moveTo(-17, -266); ctx.quadraticCurveTo(-28, -218, -8, -200); ctx.quadraticCurveTo(8, -192, 20, -208); path(null, '#6d7380', 3.5);
    ctx.beginPath(); ctx.moveTo(17, -266); ctx.quadraticCurveTo(26, -240, 22, -226); path(null, INK, 6); ctx.beginPath(); ctx.moveTo(17, -266); ctx.quadraticCurveTo(26, -240, 22, -226); path(null, '#6d7380', 3.5); ball(22, -210, 8, '#c9ccd2', 2.5); }
  // arms
  const wig = Math.sin(NOW * 14 + seed) * 10, sw = Math.sin(ph);
  const H = { stand: [[-50, -146], [50, -146]], walk: [[-50 - sw * 4, -146 + sw * 12], [50 - sw * 4, -146 - sw * 12]], run: [[-60, -190 + sw * 34], [60, -190 - sw * 34]],
    cheer: [[-86, -372 + wig], [86, -372 - wig]], panic: [[-74 + wig, -330], [74 - wig, -330]], shrug: [[-102, -236], [102, -236]],
    point: [[-50, -146], [132, -276]], pointL: [[-132, -276], [50, -146]], hips: [[-44, -168], [44, -168]], hold: [[-50, -146], [52, -156]],
    face: [[-50, -146], [10, -300]], salute: [[-30, -350], [50, -146]], flip: [[-30, -178], [74, -200 + Math.sin(NOW * 9) * 26]], cross: [[24, -196], [-24, -190]],
    sling: [[-54, -150], [54, -150]] }[pose] || [[-54, -150], [54, -150]];
  const hands = [];
  [-1, 1].forEach((sd, i) => {
    const Sx = sd * 37, Sy = -252, [hx, hy] = H[i]; const outward = pose === 'hips' ? 1.6 : 1;
    if (o.sling && sd > 0) { // arm in a cast, held by a sling
      ctx.beginPath(); ctx.moveTo(-30, -262); ctx.lineTo(44, -186); ctx.lineTo(-20, -178); ctx.closePath(); path('#f4f1e8', INK, 3);
      rrect(-26, -206, 66, 26, 12); path('#ffffff', INK, 3.5); seg(-6, -204, 0, -182, 'rgba(43,33,24,.25)', 2); circ(-30, -193, 12, sk, INK, 3); hands.push([-30, -193]); return; }
    // sleeves like the reference: thick tubes hanging almost straight from a rounded shoulder, a cuff, a mitten hand
    const d_ = Math.hypot(hx - Sx, hy - Sy), seg_ = Math.max(54, d_ / 2 + 1);
    // arms stay straight; they only bend at the elbow for moves that need it (hands on hips, facepalm, salute, flipping, crossed)
    const bends = ['hips', 'face', 'salute', 'flip', 'cross'].includes(pose);
    let [ex, ey] = bends ? ik(Sx, Sy, hx, hy, seg_, seg_, sd) : [(Sx + hx) / 2, (Sy + hy) / 2];
    if (outward !== 1) { ex += sd * 30; }
    const sleeve = () => { ctx.beginPath(); ctx.moveTo(Sx, Sy); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    sleeve(); ctx.strokeStyle = INK; ctx.lineWidth = 33; ctx.stroke();
    sleeve(); ctx.strokeStyle = shade(coat, sd < 0 ? .08 : -.08); ctx.lineWidth = 25; ctx.stroke();
    { const ux = (hx - ex) / (Math.hypot(hx - ex, hy - ey) || 1), uy = (hy - ey) / (Math.hypot(hx - ex, hy - ey) || 1); // lit edge + cuff
      ctx.beginPath(); ctx.moveTo(Sx - sd * 6, Sy + 4); ctx.lineTo(ex - sd * 7, ey); ctx.lineTo(hx - ux * 14 - sd * 7, hy - uy * 14); ctx.strokeStyle = shade(coat, .3); ctx.lineWidth = 5; ctx.globalAlpha *= .55; ctx.stroke(); ctx.globalAlpha /= .55;
      const cx = hx - ux * 6, cy = hy - uy * 6, px = -uy, py = ux; seg(cx + px * 12, cy + py * 12, cx - px * 12, cy - py * 12, INK, 4.5); }
    hands.push([hx, hy]);
  });
  // props in the right hand
  const [rx, ry] = hands[1];
  if (o.prop === 'clip') { ctx.save(); ctx.translate(rx + 4, ry + 22); ctx.rotate(-.12); rrect(-22, -30, 44, 58, 4); path('#a7794a', INK, 3); rrect(-18, -24, 36, 48, 2); path('#ffffff', null, 0);
    for (let k = 0; k < 4; k++) seg(-12, -14 + k * 10, 12, -14 + k * 10, 'rgba(43,33,24,.35)', 2); rrect(-9, -34, 18, 9, 3); path('#c9ccd2', INK, 2); ctx.restore(); }
  if (o.prop === 'spatula') { seg(rx, ry, rx + 30, ry - 60, INK, 9); seg(rx, ry, rx + 30, ry - 60, '#5a3a22', 5); ctx.save(); ctx.translate(rx + 34, ry - 72); ctx.rotate(.45); rrect(-16, -14, 32, 26, 4); path('#c9ccd2', INK, 3); ctx.restore(); }
  if (o.prop === 'phone') { ctx.save(); ctx.translate(rx - 4, ry - 26); ctx.rotate(-.15); rrect(-15, -28, 30, 54, 6); path('#26262c', INK, 3); rrect(-11, -22, 22, 40, 3);
    path(o.buzz ? (Math.floor(NOW * 16) % 2 ? '#ffd23f' : '#ff6a5a') : o.dead ? '#3a3f4a' : '#7fc4ff', null, 0); ctx.restore(); }
  if (o.prop === 'cash') { ctx.save(); ctx.translate(rx, ry - 20); for (let k = -2; k <= 2; k++) { ctx.save(); ctx.rotate(k * .18 + Math.sin(NOW * 8) * .05); rrect(-14, -56, 28, 56, 3); path('#8fd18a', INK, 2.5); circ(0, -30, 7, '#5aa64b', null, 0); ctx.restore(); } ctx.restore(); }
  if (o.prop === 'radio') { ctx.save(); ctx.translate(rx + 6, ry - 6); rrect(-12, -30, 24, 46, 5); path('#3a3f2a', INK, 3); seg(6, -30, 8, -62, INK, 4); circ(0, -8, 5, '#c8282e', null, 0); ctx.restore(); }
  if (o.prop === 'papers') { ctx.save(); ctx.translate(rx - 30, ry + 8); for (let k = 0; k < 9; k++) { rrect(-36 + (k % 2) * 4, -k * 9, 72, 10, 2); path(k % 3 ? '#ffffff' : '#f5e8c8', INK, 2); } ctx.restore(); }
  if (o.prop === 'sandwich') { ctx.save(); ctx.translate(rx + 6, ry - 22); ctx.beginPath(); ctx.moveTo(-34, 10); ctx.lineTo(0, -24); ctx.lineTo(34, 10); ctx.closePath(); path('#e8c48a', INK, 3); seg(-28, 6, 28, 6, '#5aa64b', 5); seg(-26, 12, 26, 12, '#d8553a', 4); ctx.beginPath(); ctx.moveTo(-34, 16); ctx.lineTo(34, 16); ctx.lineTo(30, 22); ctx.lineTo(-30, 22); ctx.closePath(); path('#e8c48a', INK, 3); ctx.restore(); }
  if (o.prop === 'snack') { ctx.save(); ctx.translate(rx + 4, ry - 30); ctx.rotate(.1); rrect(-26, -38, 52, 70, 8); path(sideGrad(-26, 26, '#f2c23a', .3, -.2), INK, 3); ctx.font = '22px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = '#c8282e'; ctx.fillText('CHIPS', 0, 2); ctx.restore(); }
  if (o.prop === 'medal') { ctx.save(); ctx.translate(rx + 4, ry - 30); ctx.beginPath(); ctx.moveTo(-10, -30); ctx.lineTo(0, -6); ctx.lineTo(10, -30); path('#2f62b8', INK, 3); ball(0, 4, 16, '#e8c040', 3); ctx.restore(); }
  if (o.prop === 'coin') { ctx.save(); ctx.translate(rx + 4, ry - 30); ball(0, 0, 22, '#f2c23a', 3.5, .5, -.3); stroked('$', 0, 2, 26, 'Bangers', '#b8860b', 'rgba(0,0,0,0)', 1); ctx.restore(); }
  if (o.prop === 'scissors') { ctx.save(); ctx.translate(rx + 4, ry - 26); ctx.rotate(-.6 + Math.sin(NOW * 12) * .15); seg(0, 0, 0, -44, '#c9ccd2', 6); seg(0, 0, 14, -42, '#c9ccd2', 6); circ(-6, 10, 8, null, '#c8282e', 4); circ(8, 12, 8, null, '#c8282e', 4); ctx.restore(); }
  for (const [hx, hy] of hands) { if (o.sling && hx === -30) continue; ball(hx, hy, 14.5, sk, 3.4, .3, -.3); }
  // head
  ctx.save(); if (o.tilt) { ctx.translate(0, -270); ctx.rotate(o.tilt); ctx.translate(0, 270); }
  rrect(-12, -284, 24, 22, 6); path(shade(sk, -.22), INK, 3);
  const hy = -332, hr = 62, lk = look * 7;
  for (const sd of [-1, 1]) { ball(sd * 60, hy + 6, 13, sk, 3.2, .15, -.3); ctx.beginPath(); ctx.arc(sd * 60, hy + 6, 6, sd > 0 ? -1.2 : Math.PI - 1.2, sd > 0 ? 1.2 : Math.PI + 1.2); path(null, shade(sk, -.35), 2.2); }
  ball(0, hy, hr, sk, 4, .28, -.22);
  if (o.hair && o.hat !== 'surg') { ctx.save(); ctx.beginPath(); ctx.arc(0, hy, hr + 5, 0, 7); ctx.clip();
    ctx.beginPath(); ctx.moveTo(-80, hy - 2); ctx.lineTo(-64, hy - 4); ctx.quadraticCurveTo(-56, hy - 34, -30, hy - 36); ctx.quadraticCurveTo(10, hy - 40, 30, hy - 30); ctx.quadraticCurveTo(52, hy - 32, 64, hy - 6); ctx.lineTo(80, hy - 2); ctx.lineTo(80, hy - 120); ctx.lineTo(-80, hy - 120); ctx.closePath();
    path(ballGrad(-14, hy - 52, 70, o.hair, .25, -.35), null, 0); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-64, hy - 4); ctx.quadraticCurveTo(-56, hy - 34, -30, hy - 36); ctx.quadraticCurveTo(10, hy - 40, 30, hy - 30); ctx.quadraticCurveTo(52, hy - 32, 64, hy - 6); path(null, INK, 3);
    ctx.beginPath(); ctx.arc(0, hy, hr + 3, Math.PI * 1.05, Math.PI * 1.95); path(null, INK, 4); seg(-26, hy - 54, -6, hy - 40, shade(o.hair, .35), 3); seg(4, hy - 58, 22, hy - 44, shade(o.hair, .35), 3); }
  // face
  const face = o.face || 'neutral', wide = face === 'shock' || face === 'shout', happy = face === 'happy' || face === 'cheer';
  const blink = ((NOW + seed * 1.7) % 3.4 + 3.4) % 3.4 < .12 || o.eyes === 'closed';
  for (const sd of [-1, 1]) { const ex = sd * 22 + lk, ey = hy + 8;
    if (happy || blink) { ctx.beginPath(); ctx.arc(ex, ey + (happy ? 5 : -2), 10, happy ? Math.PI * 1.15 : Math.PI * .15, happy ? Math.PI * 1.85 : Math.PI * .85); path(null, INK, 4); }
    else { const ry = wide ? 12 : 9.5; ell(ex, ey, 13, ry, '#ffffff', INK, 2.6); ell(ex + look * 4, ey + (wide ? 0 : 2), 6.5, 7, '#3b4a5a', null, 0); circ(ex + look * 4 - 2, ey - 1, 2, '#fff', null, 0);
      if (!wide) { ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey, 13, ry, 0, 0, 7); ctx.clip(); ctx.fillStyle = shade(sk, -.04); ctx.fillRect(ex - 14, ey - ry - 1, 28, ry * (face === 'sad' ? .8 : .95)); ctx.restore();
        seg(ex - 13, ey - ry * .05 - 1, ex + 13, ey - ry * .05 - 1, INK, 3.2); ell(ex, ey, 13, ry, null, INK, 2.6); }
      ctx.beginPath(); ctx.arc(ex, ey + 6, 11, Math.PI * .25, Math.PI * .75); path(null, shade(sk, -.18), 2); }
    const o_ = ex + sd * 14, i_ = ex - sd * 11, bc = o.hair || INK;
    const [yo, yi] = { neutral: [-18, -12], talk: [-18, -12], shock: [-28, -30], sad: [-16, -26], happy: [-24, -22], cheer: [-24, -22], angry: [-24, -8], shout: [-24, -8] }[face] || [-18, -12];
    seg(o_, ey + yo, i_, ey + yi, INK, 8.5); seg(o_, ey + yo, i_, ey + yi, bc === INK ? '#2b2118' : bc, 5); }
  if (!o.mask) {
    ell(lk * .9, hy + 26, 9, 6.5, shade(sk, -.13), null, 0); ell(lk * .9 - 2, hy + 24, 3, 2, 'rgba(255,255,255,.35)', null, 0);
    { ctx.save(); ctx.globalAlpha *= .2; ell(lk - 36, hy + 30, 10, 6, '#e8706a', null, 0); ell(lk + 36, hy + 30, 10, 6, '#e8706a', null, 0); ctx.restore(); }
    if (o.stache) { ctx.beginPath(); const mx = lk * .9, my = hy + 37; ctx.moveTo(mx - 30, my + 2); ctx.quadraticCurveTo(mx - 16, my - 10, mx, my - 3); ctx.quadraticCurveTo(mx + 16, my - 10, mx + 30, my + 2);
      ctx.quadraticCurveTo(mx + 34, my - 6, mx + 36, my - 9); ctx.quadraticCurveTo(mx + 26, my + 6, mx, my + 3); ctx.quadraticCurveTo(mx - 26, my + 6, mx - 36, my - 9); ctx.quadraticCurveTo(mx - 34, my - 6, mx - 30, my + 2); path(o.hair, INK, 2); }
    const mx = lk * .9, my = hy + 48; const omouth = (rx, ry) => { ctx.save(); ctx.beginPath(); ctx.ellipse(mx, my, rx, ry, 0, 0, 7); ctx.fillStyle = '#5a1a14'; ctx.fill(); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(mx - rx, my - ry, rx * 2, ry * .35); ell(mx, my + ry * .8, rx * .6, ry * .45, '#e0645a', null, 0); ctx.restore(); ell(mx, my, rx, ry, null, INK, 2.6); };
    if (o.talk != null) omouth(10, 2.5 + 9 * clamp(o.talk));
    else if (face === 'shock') omouth(8, 10); else if (face === 'shout' || face === 'cheer') omouth(13, 12);
    else if (face === 'happy') { ctx.beginPath(); ctx.arc(mx, my - 8, 13, Math.PI * .2, Math.PI * .8); path(null, INK, 3.6); }
    else if (face === 'sad') { ctx.beginPath(); ctx.arc(mx, my + 8, 11, Math.PI * 1.25, Math.PI * 1.75); path(null, INK, 3.6); }
    else seg(mx - 9, my, mx + 9, my, INK, 3.6);
  } else { // surgical mask
    for (const sd of [-1, 1]) seg(sd * 46, hy + 22, sd * 60, hy + 2, '#dfe7ea', 3);
    ctx.beginPath(); ctx.moveTo(-48, hy + 16); ctx.quadraticCurveTo(0, hy + 10, 48, hy + 16); ctx.lineTo(44, hy + 52); ctx.quadraticCurveTo(0, hy + 62, -44, hy + 52); ctx.closePath(); path(vertGrad(hy + 10, hy + 60, '#f1f5f6', .2, -.12), INK, 3);
    for (const y of [hy + 28, hy + 38, hy + 48]) seg(-40, y, 40, y + 1, 'rgba(43,33,24,.22)', 2);
    if (o.talk != null) { ctx.save(); ctx.globalAlpha *= .35; ell(0, hy + 40, 10, 2 + 6 * o.talk, '#9aa5ab', null, 0); ctx.restore(); } }
  // hats
  if (o.hat === 'surg') { ctx.beginPath(); ctx.arc(0, hy - 8, hr + 4, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(0, hy - 18, -hr - 4, hy - 10); ctx.closePath(); path(ballGrad(-12, hy - 50, 70, '#e8ecee', .3, -.25), INK, 4);
    seg(-50, hy - 22, 50, hy - 22, 'rgba(43,33,24,.18)', 3); for (const x of [-30, 0, 28]) seg(x, hy - 60, x + 6, hy - 30, 'rgba(43,33,24,.14)', 2.5); }
  if (o.hat === 'peak') { const cy = hy - 50; ctx.beginPath(); ctx.ellipse(0, cy - 10, 76, 24, 0, 0, 7); path(ballGrad(-14, cy - 24, 80, o.coat, .25, -.3), INK, 4);
    rrect(-60, cy - 6, 120, 22, 4); path('#3a2a1a', INK, 3.5); ctx.beginPath(); ctx.ellipse(0, cy + 16, 64, 15, 0, 0, Math.PI); ctx.lineTo(-64, cy + 16); path(vertGrad(cy + 14, cy + 30, '#1c1a18', .25, -.1), INK, 3.5);
    ball(0, cy - 6, 9, '#e8c040', 2.5); seg(-48, cy + 2, 48, cy + 2, '#e8c040', 2.5); }
  { const P = ctx.getTransform().transformPoint(new DOMPoint(0, hy - hr - 20)); res.head = [P.x, P.y]; }
  ctx.restore(); ctx.restore(); return res;
}
const C = (id, o) => ({ id, ...CAST[id], ...o });
function cast2(t, list) { list.slice().sort((a, b) => a.y - b.y).forEach(c => G(c.id, c, t)); }

// ---------- sets and props ----------
function room(top, bot, fa, fb, hz = 1040) { // wall + checker floor in perspective
  const g = ctx.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, top); g.addColorStop(1, bot); ctx.fillStyle = g; ctx.fillRect(-200, -200, W + 400, hz + 200);
  ctx.fillStyle = fa; ctx.fillRect(-200, hz, W + 400, H - hz + 300);
  const vx = 540, vy = hz - 900, N = 9; const ys = []; for (let j = 0; j <= N; j++) ys.push(hz + (H + 200 - hz) * Math.pow(j / N, 1.5));
  const X = (u, y) => vx + (u - vx) * (y - vy) / (hz - vy);
  for (let j = 0; j < N; j++) for (let i = -8; i < 9; i++) { if ((i + j) % 2) continue; const u0 = 540 + i * 160, u1 = u0 + 160;
    ctx.beginPath(); ctx.moveTo(X(u0, ys[j]), ys[j]); ctx.lineTo(X(u1, ys[j]), ys[j]); ctx.lineTo(X(u1, ys[j + 1]), ys[j + 1]); ctx.lineTo(X(u0, ys[j + 1]), ys[j + 1]); ctx.closePath(); ctx.fillStyle = fb; ctx.fill(); }
  { const h = ctx.createLinearGradient(0, hz, 0, hz + 260); h.addColorStop(0, 'rgba(0,0,0,.25)'); h.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = h; ctx.fillRect(-200, hz, W + 400, 260); }
  rrect(-40, hz - 34, W + 80, 34, 0); path(shade(bot, -.25), INK, 4);
}
function germ(x, y, r, col, t, k = 1, seed = 1) { if (k <= 0) return; ctx.save(); ctx.translate(x, y + Math.sin(t * 3 + seed) * 10); ctx.rotate(Math.sin(t * 2 + seed) * .2); ctx.scale(k, k);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + seed; seg(Math.cos(a) * r * .8, Math.sin(a) * r * .8, Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, INK, 9); ball(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, r * .16, col, 3); }
  ctx.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.28, rr = r * (1 + .07 * Math.sin(a * 5 + seed + t * 2)); i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(rr, 0); } path(ballGrad(0, 0, r, col, .35, -.35), INK, 5);
  for (const sd of [-1, 1]) { ell(sd * r * .3, -r * .1, r * .18, r * .22, '#fff', INK, 3); circ(sd * r * .3 + 3, -r * .06, r * .09, INK, null, 0); seg(sd * r * .5, -r * .45, sd * r * .12, -r * .3, INK, 6); }
  ctx.beginPath(); ctx.arc(0, r * .55, r * .3, Math.PI * 1.15, Math.PI * 1.85); path(null, INK, 5); ctx.restore(); }
function poof(x, y, a, sz = 1) { if (a < 0 || a > .6) return; const k = a / .6; ctx.save(); ctx.globalAlpha = 1 - k; for (let i = 0; i < 7; i++) { const an = i / 7 * 6.28; circ(x + Math.cos(an) * 60 * sz * (.4 + k), y + Math.sin(an) * 50 * sz * (.4 + k), 30 * sz * (1 - k * .5), '#f4f1e8', INK, 3); } ctx.restore(); }
function chair(x, y, s = 1, col = '#3f7fc4') { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); for (const dx of [-38, 38]) seg(dx, 0, dx, -60, INK, 8); rrect(-50, -78, 100, 22, 6); path(vertGrad(-78, -56, col, .25, -.2), INK, 4); rrect(-46, -170, 92, 92, 14); path(sideGrad(-46, 46, col, .25, -.2), INK, 4); ctx.restore(); }
function wallClock(x, y, r, t) { ball(x, y, r + 8, '#d9dde4', 4); circ(x, y, r, '#fffdf6', INK, 4); seg(x, y, x + Math.sin(t * .3) * r * .5, y - Math.cos(t * .3) * r * .5, INK, 6); seg(x, y, x + Math.sin(t * 2) * r * .75, y - Math.cos(t * 2) * r * .75, INK, 4); circ(x, y, 5, INK, null, 0); }
function sign(x, y, w, h, txt, bg = '#2f62b8', fg = '#fff', size = 54) { rrect(x - w / 2, y - h / 2, w, h, 10); path(vertGrad(y - h / 2, y + h / 2, bg, .2, -.2), INK, 5); ctx.save(); ctx.font = `${size}px Bangers`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = fg; ctx.fillText(txt, x, y + 3); ctx.restore(); }
function windowFrame(x, y, w, h, skyc = '#9fd0f0') { rrect(x, y, w, h, 6); path(vertGrad(y, y + h, skyc, .2, -.1), INK, 6); seg(x + w / 2, y, x + w / 2, y + h, INK, 6); seg(x, y + h / 2, x + w, y + h / 2, INK, 6); spec(x + w * .25, y + h * .25, w * .12, h * .05, .5); }
function tumbleweed(x, y, r, t) { ctx.save(); ctx.translate(x, y - r); ctx.rotate(t * 4); const rr = rng(3); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 4; for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.arc((rr() - .5) * r * .6, (rr() - .5) * r * .6, r * (.5 + rr() * .5), rr() * 6, rr() * 6 + 3); ctx.stroke(); } ctx.restore(); }
function skyline(y, seed, grow, cols = ['#7d8fb0', '#8fa0bf', '#6d7fa0']) { const r = rng(seed); for (let x = -40; x < W + 40;) { const w = 90 + r() * 90, h0 = 140 + r() * 260, h = h0 * (1 + grow * (.6 + r() * 1.4)), c = cols[Math.floor(r() * cols.length)];
    rrect(x, y - h, w, h + 10, 4); path(sideGrad(x, x + w, c, .15, -.2), INK, 4);
    for (let wy = y - h + 24; wy < y - 30; wy += 42) for (let wx = x + 16; wx < x + w - 24; wx += 34) { ctx.fillStyle = r() < .5 ? '#ffe9a6' : 'rgba(255,255,255,.35)'; ctx.fillRect(wx, wy, 16, 20); }
    if (grow > .05 && r() < .4) { seg(x + w / 2, y - h, x + w / 2, y - h - 90, INK, 6); seg(x + w / 2, y - h - 90, x + w / 2 + 70, y - h - 90, INK, 6); seg(x + w / 2 + 70, y - h - 90, x + w / 2 + 70, y - h - 50, INK, 3); }
    x += w + 8; } }
function soldierIcon(x, y, s, col) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); rrect(-34, -10, 68, 90, 22); path(sideGrad(-34, 34, col, .2, -.2), INK, 4); ball(0, -44, 34, SK, 4);
  ctx.beginPath(); ctx.moveTo(-30, -60); ctx.lineTo(-22, -96); ctx.lineTo(26, -92); ctx.lineTo(30, -60); ctx.closePath(); path(col, INK, 4); rrect(-34, -64, 72, 10, 4); path('#1c1a18', INK, 3); ctx.restore(); }

// ---------- scenes ----------
function phoneBig(x, y, k, screen) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); rrect(-130, -240, 260, 480, 40); path(sideGrad(-130, 130, '#2a2a30', .3, -.3), INK, 8); rrect(-110, -200, 220, 400, 16); path(screen, null, 0); circ(0, 214, 10, '#444', null, 0); ctx.restore(); }
function wifi(x, y, r, col, k = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(0, 0, r * i / 3, -Math.PI * .75, -Math.PI * .25); path(null, INK, 30); ctx.beginPath(); ctx.arc(0, 0, r * i / 3, -Math.PI * .75, -Math.PI * .25); path(null, col, 18); } circ(0, 0, 18, col, INK, 6); ctx.restore(); }
function monitor(x, y, s, dead, t) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); seg(0, 0, 0, 40, INK, 14); rrect(-40, 36, 80, 12, 4); path('#4a4a52', INK, 3); rrect(-90, -130, 180, 130, 10); path('#2a2a30', INK, 5);
  rrect(-78, -118, 156, 106, 4); path(dead ? '#e9edf2' : '#7fc4ff', null, 0); if (dead) { ctx.font = '28px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = '#c8282e'; ctx.fillText('NO CONNECTION', 0, -56); circ(0, -86, 12, null, '#9aa0aa', 4); } ctx.restore(); }
function trees(y, seed, n) { const r = rng(seed); for (let i = 0; i < n; i++) { const x = -40 + i * (W + 80) / (n - 1) + (r() - .5) * 60, rr = 60 + r() * 40; seg(x, y, x, y - rr, INK, 22); seg(x, y, x, y - rr, '#7a5230', 14); ball(x, y - rr * 1.6, rr, ['#4f9a45', '#5aa64b', '#3f8a3a'][i % 3], 5, .35, -.4); } }

// ---------- lively town: far skyline, shops and apartments, lampposts, traffic, people ----------
const SHOPS = [['CAFE', '#c8282e'], ['PIZZA', '#e8a33a'], ['BANK', '#2f62b8'], ['GYM', '#3f8a3a'], ['BOOKS', '#7b4bc4'], ['DINER', '#e53a2f'], ['FLOWERS', '#e86aa0'], ['TOYS', '#23a39a']];
const BCOL = ['#e9d8b8', '#d9b48a', '#c98a6a', '#b8c8d8', '#e8c4b0', '#a8b8a0', '#d8d0c0', '#c4a8c8'];
function building(x, base, w, h, r, lit) { const c = BCOL[Math.floor(r() * BCOL.length)]; rrect(x, base - h, w, h + 4, 3); path(sideGrad(x, x + w, c, .15, -.22), INK, 5);
  rrect(x - 6, base - h - 14, w + 12, 18, 3); path(shade(c, -.25), INK, 4);
  const cols = Math.max(2, Math.floor((w - 20) / 52)), rows = Math.floor((h - 150) / 70), sp = (w - 20) / cols;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const wx = x + 10 + i * sp + sp * .2, wy = base - h + 24 + j * 70, ww = sp * .6, wh = 44;
    rrect(wx, wy, ww, wh, 3); path(lit && r() < .4 ? '#ffe9a6' : '#9fc6dd', INK, 3); seg(wx + ww / 2, wy, wx + ww / 2, wy + wh, INK, 2); if (r() < .3) { rrect(wx - 4, wy + wh - 4, ww + 8, 8, 2); path('#6a4a3a', INK, 2); } }
  const sh = SHOPS[Math.floor(r() * SHOPS.length)]; rrect(x + 8, base - 120, w - 16, 116, 2); path('#f4efe2', INK, 4); rrect(x + 18, base - 100, w * .45, 96, 2); path('#9fc6dd', INK, 3);
  rrect(x + w * .62, base - 96, w * .25, 92, 2); path('#7a4c24', INK, 3);
  ctx.beginPath(); ctx.moveTo(x + 4, base - 150); ctx.lineTo(x + w - 4, base - 150); ctx.lineTo(x + w + 8, base - 118); ctx.lineTo(x - 8, base - 118); ctx.closePath(); path(sh[1], INK, 4);
  for (let k = 0; k < 6; k++) { const ax = x - 8 + k * (w + 16) / 6; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(ax, base - 148, (w + 16) / 12, 28); }
  rrect(x + w / 2 - 70, base - h - 2 - 0, 140, 0, 0); ctx.save(); ctx.font = '34px Bangers'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; rrect(x + w / 2 - 66, base - 196, 132, 40, 8); path('#2a2420', INK, 3); ctx.fillStyle = YEL; ctx.fillText(sh[0], x + w / 2, base - 174); ctx.restore(); }
function lamppost(x, y) { seg(x, y, x, y - 300, INK, 14); seg(x, y, x, y - 300, '#3a3f4a', 8); seg(x, y - 300, x + 46, y - 300, INK, 10); ell(x + 50, y - 290, 22, 12, '#fff3b8', INK, 4); }
function farSkyline(off, y, seed) { each(off, 150, seed, (x, r) => { const h = 160 + r() * 300, w = 120 + r() * 40; rrect(x, y - h, w, h, 2); path(r() < .5 ? '#a9bcd6' : '#b9c9df', 'rgba(43,33,24,.4)', 3);
  for (let j = 0; j < h / 40 - 1; j++) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 14, y - h + 16 + j * 40, w - 28, 10); } }); }
function bgWalkers(t, off, y, seed, n = 6) { const r = rng(seed); for (let i = 0; i < n; i++) { const p = { ...EXTRA[i % 5], skin: SKINS[Math.floor(r() * 5)] }, dir = r() < .5 ? 1 : -1, sp = 60 + r() * 60, x0 = r() * 1600;
    const x = mod(x0 + dir * t * sp - off, 1600) - 260; mii({ ...p, x, y: y + r() * 20, s: .5, side: true, pose: 'walk', flip: dir < 0, phase: t * 7 + i, face: 'happy', seed: i }); } }
function traffic(t, off, y, seed, n = 3) { const r = rng(seed); for (let i = 0; i < n; i++) { const col = ['#2f62b8', '#e8a33a', '#4b8a4f', '#c8282e', '#e9e9ee'][Math.floor(r() * 5)], sp = 300 + r() * 300, x = mod(r() * 2000 + t * sp - off, 2000) - 400; car(x, y, col, t, .55); } }
function townBG(off, t, opt = {}) { sky('#8fc6ea', '#e6f1f3', 1060); cloud(mod(200 + t * 15 - off * .03, W + 400) - 200, 300, .8); cloud(mod(760 + t * 10 - off * .02, W + 400) - 200, 420, .6);
  for (let i = 0; i < 3; i++) bird(mod(300 + i * 90 + t * 60 - off * .05, W + 200) - 100, 520 + i * 18 + Math.sin(t * 6 + i) * 8, 1.6);
  farSkyline(off * .15, 900, 7);
  ctx.save(); each(off * .45, 290, opt.seed || 33, (x, r) => building(x, 1060, 270, 340 + r() * 360, r, opt.lit)); ctx.restore();
  if (opt.broken != null) { const a = opt.broken, r = rng(9); for (let i = 0; i < 60; i++) { const fx = r() * W + a * (r() - .5) * 400, fy = 300 + r() * 700 + a * a * 900; if (fy > 1100) continue; ctx.save(); ctx.translate(fx, fy); ctx.rotate(a * 10 + i);
      ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(10, -4); ctx.lineTo(0, 11); ctx.closePath(); path('#cfe6f3', INK, 2); ctx.restore(); } }
  rrect(-40, 1060, W + 80, 150, 0); path(vertGrad(1060, 1210, '#6c6e76', .1, -.15), INK, 5); for (let x = -mod(off * .8, 200) - 200; x < W + 200; x += 200) { ctx.fillStyle = '#f4f1e8'; ctx.fillRect(x, 1130, 100, 10); }
  traffic(t, off * .8, 1190, 5, 3);
  rrect(-40, 1200, W + 80, 900, 0); path(vertGrad(1200, H, '#d9d6cf', .1, -.25), INK, 5); for (let x = -mod(off, 180) - 180; x < W + 180; x += 180) seg(x, 1200, x - 160, H, 'rgba(43,33,24,.25)', 3); seg(-40, 1470, W + 40, 1470, 'rgba(43,33,24,.3)', 4);
  bgWalkers(t, off * .9, 1250, 3, 5);
  each(off, 420, 77, (x) => lamppost(x, 1250));
}
function car(x, y, col, t, s = 1, driver) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  { const g = ctx.createRadialGradient(0, 6, 0, 0, 6, 230); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 4, 230, 20, 0, 0, 7); ctx.fill(); }
  // body
  ctx.beginPath(); ctx.moveTo(-220, -40); ctx.quadraticCurveTo(-226, -86, -196, -96); ctx.lineTo(-110, -104); ctx.quadraticCurveTo(-70, -170, -30, -176); ctx.lineTo(70, -176); ctx.quadraticCurveTo(108, -172, 140, -110);
  ctx.lineTo(206, -98); ctx.quadraticCurveTo(232, -90, 230, -56); ctx.lineTo(228, -36); ctx.quadraticCurveTo(226, -26, 212, -26); ctx.lineTo(-206, -26); ctx.quadraticCurveTo(-222, -26, -220, -40); ctx.closePath();
  path(vertGrad(-176, -26, col, .35, -.3), INK, 6);
  // windows (front = +x)
  ctx.beginPath(); ctx.moveTo(-94, -106); ctx.quadraticCurveTo(-62, -160, -28, -164); ctx.lineTo(14, -164); ctx.lineTo(14, -106); ctx.closePath(); path('#bfe0f2', INK, 4);
  ctx.beginPath(); ctx.moveTo(26, -164); ctx.lineTo(66, -164); ctx.quadraticCurveTo(98, -160, 124, -110); ctx.lineTo(26, -106); ctx.closePath(); path('#bfe0f2', INK, 4);
  if (driver) { ctx.save(); ctx.beginPath(); ctx.moveTo(26, -164); ctx.lineTo(66, -164); ctx.quadraticCurveTo(98, -160, 124, -110); ctx.lineTo(26, -106); ctx.closePath(); ctx.clip(); driver(); ctx.restore(); }
  spec(-40, -150, 22, 6, .6); spec(60, -150, 18, 5, .6);
  // details: door lines, handles, lights, bumpers, stripe
  seg(20, -104, 20, -32, shade(col, -.4), 3); seg(-96, -100, -100, -34, shade(col, -.4), 3); rrect(-50, -86, 26, 7, 3); path('#d9dde4', INK, 2); rrect(58, -86, 26, 7, 3); path('#d9dde4', INK, 2);
  seg(-206, -66, 214, -66, shade(col, .4), 3);
  ctx.beginPath(); ctx.ellipse(218, -74, 10, 12, 0, 0, 7); path('#fff6c0', INK, 3); rrect(-224, -84, 14, 22, 4); path('#e53a2f', INK, 3);
  rrect(196, -42, 40, 16, 6); path('#c9ccd2', INK, 3); rrect(-232, -42, 40, 16, 6); path('#c9ccd2', INK, 3);
  // wheels with arches and spinning rims
  for (const wx of [-140, 140]) { ctx.beginPath(); ctx.arc(wx, -26, 54, Math.PI, 0); path('#1e1e24', null, 0); ball(wx, -22, 44, '#26262c', 6, .2, -.3); circ(wx, -22, 26, '#c9ccd2', INK, 4);
    for (let k = 0; k < 5; k++) { const a = t * 18 + k * 1.2566; seg(wx, -22, wx + Math.cos(a) * 22, -22 + Math.sin(a) * 22, '#7d808a', 5); } circ(wx, -22, 7, '#5d5f66', INK, 2); }
  ctx.restore(); }
function house(x, y, s, wall = '#f6f3ea', roof = '#c2463a') { ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  rrect(-70, -90, 140, 90, 3); path(sideGrad(-70, 70, wall, .1, -.22), INK, 5); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(-68, -88, 136, 12); ctx.beginPath(); ctx.moveTo(-86, -86); ctx.lineTo(0, -150); ctx.lineTo(86, -86); ctx.closePath(); path(sideGrad(-86, 86, roof, .2, -.3), INK, 5);
  rrect(-18, -50, 36, 50, 3); path('#7a5230', INK, 4); rrect(-56, -66, 26, 24, 2); path('#9fc6dd', INK, 4); rrect(30, -66, 26, 24, 2); path('#9fc6dd', INK, 4); ctx.restore(); }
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
function trees2(off, y, spacing, seed, r0, cols = ['#4f9a45', '#3f8a3a', '#5aa64b']) { each(off, spacing, seed, (x, r) => { const rr = r0 * (.75 + r() * .5); seg(x, y, x, y - rr, INK, 16); seg(x, y, x, y - rr, '#7a5230', 10); ball(x, y - rr * 1.5, rr, cols[Math.floor(r() * cols.length)], 4, .35, -.4); }); }
function runner(id, o, t, n = 0, gap = 70) { for (let k = n; k >= 1; k--) mii({ ...o, x: o.x - k * gap, alpha: .5 * (n - k + 1) / (n + 1), talk: undefined, eyes: undefined }); return G(id, o, t); }
function puffs(x, y, t, n, spread, col = '#d8d4cc', a0 = .6, rate = 3) { ctx.save(); for (let i = 0; i < n; i++) { const age = mod(t * rate + i / n, 1);
  ctx.globalAlpha = (1 - age) * a0; circ(x - age * spread, y - age * 90 + Math.sin(i * 7) * 12, 18 + age * 56, col, null, 0); } ctx.restore(); }
function earth(x, y, R, t) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.clip(); ctx.fillStyle = ballGrad(x, y, R, '#2f7fd0', .35, -.5); ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
  const r = rng(4); for (let i = 0; i < 26; i++) { const a = r() * 6.28 + t * .05, d = Math.sqrt(r()) * R * .9; ctx.globalAlpha = .95; ell(x + Math.cos(a) * d, y + Math.sin(a) * d, R * (.04 + r() * .07), R * (.03 + r() * .05), r() < .8 ? '#4f9a45' : '#c9b46a', null, 0); }
  ctx.globalAlpha = .55; for (let i = 0; i < 7; i++) { const a = r() * 6.28 - t * .08, d = r() * R * .85; ell(x + Math.cos(a) * d, y + Math.sin(a) * d, R * (.1 + r() * .14), R * .035, '#ffffff', null, 0); }
  ctx.restore(); ctx.save(); ctx.globalAlpha = .5; circ(x, y, R + 14, null, '#9fd2ff', 22); ctx.restore(); circ(x, y, R, null, INK, 6); }

const ME = { lean: .1, look: 1 };   // the CEO is "you": always running toward screen-right
function stepCounter(n, x = 860, y = 380) { rrect(x - 160, y - 60, 320, 120, 22); path(vertGrad(y - 60, y + 60, '#2a2a30', .2, -.2), INK, 6); ctx.save(); ctx.font = '30px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = '#9fd0f0'; ctx.fillText('STEPS', x, y - 22);
  ctx.font = '64px Bangers'; ctx.fillStyle = '#7fe08a'; ctx.fillText(Math.floor(n).toLocaleString('en-US'), x, y + 38); ctx.restore(); }
function suburbOld(off) { sky('#8fc6ea', '#e6f1f3', 860); cloud(mod(200 - off * .05, W + 400) - 200, 330, .8); trees2(off * .35, 790, 120, 21, 34); houses(off * .6, 860, .95, 330, 33); groundScroll('#8fd05a', '#2f7d2a', off, 860);
  rrect(-40, 1120, W + 80, 260, 0); path(vertGrad(1120, 1380, '#d9d6cf', .1, -.15), INK, 5); for (let x = -mod(off, 180) - 180; x < W + 180; x += 180) seg(x, 1120, x - 60, 1380, 'rgba(43,33,24,.3)', 3); }
function plus1(t) { for (const tk of EV.ticks) { const a = t - tk; if (a < 0 || a > .8) continue; const k = backOut(clamp(a / .15)); ctx.save(); ctx.globalAlpha = 1 - clamp((a - .5) / .3); ctx.translate(560, 1040 - a * 160); ctx.scale(k, k); stroked('+1 MPH', 0, 0, 64, 'Bangers', YEL, INK, 12); ctx.restore(); } }
function carSide(x, y, col) { ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(-200, -40); ctx.lineTo(-180, -110); ctx.lineTo(-60, -116); ctx.lineTo(-10, -190); ctx.lineTo(130, -190); ctx.lineTo(190, -110); ctx.lineTo(210, -100); ctx.lineTo(210, -40); ctx.closePath(); path(vertGrad(-190, -40, col, .3, -.25), INK, 6);
  ctx.beginPath(); ctx.moveTo(0, -176); ctx.lineTo(120, -176); ctx.lineTo(166, -116); ctx.lineTo(-40, -116); ctx.closePath(); path('rgba(191,224,242,.55)', INK, 4); for (const wx of [-120, 130]) { ball(wx, -30, 42, '#34343c', 6, .25, -.3); circ(wx, -30, 15, '#c9ccd2', INK, 4); } ctx.restore(); }
function sceneIntro(t, t0, t1) {
  townBG(0, t); const lt = q12(t), st = M('s1:step');
  stepCounter(t > st ? 1 : 0);
  G('CEO', C('CEO', { x: 460, y: 1330, s: .56, side: t > st, pose: t > st ? 'walk' : 'stand', phase: lt * 6, face: t > st ? 'shock' : 'neutral', look: .6 }), lt);
  if (t > st) { const k = clamp((t - st) / .4); ctx.save(); ctx.globalAlpha = k * (.6 + .4 * Math.sin(t * 20)); const g = ctx.createRadialGradient(460, 1325, 4, 460, 1325, 60); g.addColorStop(0, 'rgba(255,230,120,.9)'); g.addColorStop(1, 'rgba(255,200,60,0)'); ctx.fillStyle = g; ctx.fillRect(390, 1260, 140, 130); ctx.restore(); }
}
function sceneRule(t, t0, t1) {
  const d = t - t0, off = 30 * d * d; townBG(off, t, { seed: 41 }); const lt = q12(t), an = M('s2:and');
  let n = EV.ticks.filter(x => t >= x).length + 1; stepCounter(n);
  runner('CEO', C('CEO', { ...ME, side: true, x: 460, y: 1330, s: .56, pose: t > an ? 'run' : 'walk', phase: lt * (t > an ? 14 : 8), face: t > an ? 'shout' : 'neutral' }), lt, t > an ? 2 : 0, 28); plus1(t);
}
function sceneOffice(t, t0, t1) {
  const off = (t - t0) * 600; townBG(off, t, { seed: 55 }); const lt = q12(t); stepCounter(lerp(10, 29, ss(t0, t1, t)));
  const bx = 820 - (t - t0) * 60; G('BOSS', C('BOSS', { x: bx, y: 1300, s: .55, pose: t > M('s3:boss') ? 'point' : 'stand', face: 'angry', look: -1, flip: false }), lt);
  runner('CEO', C('CEO', { ...ME, x: lerp(120, 1080, ss(t0, t1 + .3, t)), y: 1340, s: .56, pose: 'run', phase: lt * 16, face: 'happy' }), lt, 2, 28);
}
function sceneTrack(t, t0, t1) {
  const off = (t - t0) * 1300, lt = q12(t), be = M('s4:beat'); sky('#86bfe8', '#dcecf4');
  rrect(-40, 470, W + 80, 330, 0); path(vertGrad(470, 800, '#8d97a6', .1, -.2), INK, 5);
  each(off * .4, 46, 61, (x, r) => { for (let row = 0; row < 6; row++) ball(x + (row % 2) * 23, 510 + row * 48 + Math.sin(t * 9 + x + row) * 3, 17, ['#e53a2f', '#2f62b8', '#f2c23a', '#f3c99a', '#4b8a4f', '#ffffff'][Math.floor(r() * 6)], 3, .3, -.3); });
  groundScroll('#5aa64b', '#3f8a3a', off * .8, 800); rrect(-40, 960, W + 80, 560, 0); path(vertGrad(960, 1520, '#d25c3c', .12, -.2), INK, 5); for (const y of [1060, 1190, 1320, 1450]) seg(-40, y, W + 40, y, '#f4f1e8', 6);
  stepCounter(lerp(30, 99, ss(t0, t1, t)));
  const sx = 640 - Math.max(0, t - be) * 260 - lerp(0, 80, ss(t0, be, t));
  G('SPR', { id: 'SPR', coat: '#2f9a8f', cut: 'sweater', pants: '#1f2a3a', shoe: '#ffd23f', hair: '#1a1410', skin: SKINS[3], x: sx, y: 1200, s: .62, pose: 'run', phase: lt * 15 + 1, lean: .1, look: 1, face: t > be ? 'shock' : 'angry' }, lt);
  runner('CEO', C('CEO', { ...ME, x: lerp(160, 720, ss(t0 + .2, be + .9, t)), y: 1340, s: .64, pose: 'run', phase: lt * 22, face: 'happy' }), lt, t > be - .4 ? 3 : 0, 40);
  speedLines(t, 14, ss(be - .3, be + .2, t) * .7, '#ffffff', 11);
}
function billboard(x, y, txt, col) { seg(x - 80, y, x - 80, y + 220, INK, 14); seg(x + 80, y, x + 80, y + 220, INK, 14); rrect(x - 170, y - 110, 340, 140, 8); path(vertGrad(y - 110, y + 30, col, .25, -.2), INK, 6);
  ctx.save(); ctx.font = '52px Bangers'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(txt, x, y - 40); ctx.restore(); }
function sceneHighway(t, t0, t1) {
  const off = (t - t0) * 2600, lt = q12(t), pa = M('s5:passing'); sky('#7fbbe8', '#e3eff3', 880); cloud(mod(240 - off * .02, W + 400) - 200, 330, .8); cloud(mod(800 - off * .015, W + 400) - 200, 450, .6);
  farSkyline(off * .08, 870, 17); each(off * .3, 700, 91, (x, r) => billboard(x, 760, ['DRIVE SAFE', 'EAT AT JOE\'S', 'SPEED LIMIT 65'][Math.floor(r() * 3)], ['#c8282e', '#2f62b8', '#3f8a3a'][Math.floor(r() * 3)]));
  trees2(off * .4, 900, 90, 81, 26); groundScroll('#8fcf5f', '#2f7d2a', off * .6, 880); road(940, 560, off, '#6c6e76', 3);
  each(off, 260, 3, (x) => seg(x, 920, x, 960, INK, 8)); seg(-40, 925, W + 40, 925, '#c9ccd2', 10);
  stepCounter(lerp(100, 400, ss(t0, t1, t)));
  traffic(t * .4, off * .55, 1090, 19, 2);
  const cx = 580 - Math.max(0, t - pa) * 520 + Math.sin(t * 1.3) * 16;
  car(cx, 1300, '#c8282e', t, 1, () => { mii({ ...CAST.SURG, x: 76, y: -10, s: .42, side: true, pose: 'walk', phase: 0, face: t > pa ? 'shock' : 'neutral', noShadow: true, seed: 1 }); });
  if (POS) { const P = [cx + 70, 1300 - 230]; POS.SURG = { head: P }; }
  runner('CEO', C('CEO', { ...ME, x: lerp(260, 780, ss(t0, pa + .6, t)), y: 1430, s: .5, pose: 'run', phase: lt * 26 }), lt, 3, 28);
  speedLines(t, 22, .9, '#ffffff', 13);
}
function sceneProblem(t, t0, t1) {
  const off = (t - t0) * 4200 + (t - t0) * (t - t0) * 900, lt = q12(t); townBG(off, t, { seed: 71, lit: true });
  const k = ss(t0, t1, t); stepCounter(400 + (t - t0) * (t - t0) * 30); { ctx.save(); rrect(700, 470, 320, 60, 14); path('rgba(42,42,48,.85)', INK, 4); ctx.font = '40px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.fillText(Math.round(lerp(8, 160, k)) + ' STEPS / SEC', 860, 514); ctx.restore(); }
  runner('CEO', C('CEO', { ...ME, x: 540, y: 1340, s: .56, pose: 'run', phase: lt * (30 + k * 60), face: 'shout' }), lt, 5, 22);
  puffs(500, 1335, t, 12, 520, '#bab6ae', .6, 4); speedLines(t, 26, 1, '#fff6e0', 17);
}
function sceneBoom(t, t0, t1) {
  const ka = M('s7:ka'), A = t < ka, off = (Math.min(t, ka) - t0) * 5200, lt = q12(t); townBG(off, t, { seed: 63, broken: A ? null : t - ka });
  stepCounter(A ? lerp(600, 767, ss(t0, ka, t)) : 767 + (t - ka) * 400);
  if (A) { const k = ss(t0 + .5, ka, t); ctx.save(); ctx.globalAlpha = .55 * k; ctx.beginPath(); ctx.moveTo(610, 1230); ctx.quadraticCurveTo(520, 1110, 420, 1110); ctx.lineTo(420, 1360); ctx.quadraticCurveTo(520, 1350, 610, 1230); const g = ctx.createLinearGradient(610, 0, 420, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fill(); ctx.restore();
    runner('CEO', C('CEO', { ...ME, x: 560, y: 1340, s: .56, pose: 'run', phase: lt * 40, face: 'shout' }), lt, 5, 22); speedLines(t, 30, 1, '#ffffff', 19); }
  else { const a = t - ka; ctx.save(); for (let i = 0; i < 4; i++) { const ai = a - i * .12; if (ai < 0) continue; ctx.globalAlpha = Math.max(0, 1 - ai / 1.1) * .9; ell(560, 1240, 80 + ai * 1500, 50 + ai * 900, null, '#ffffff', 22 - i * 4); } ctx.restore();
    puffs(560, 1335, t, 10, -600, '#e0d6c4', .7 * (1 - ss(ka, ka + 3, t)), 1.5);
    const hk = clamp((t - ka) / 1.2); G('GEN', C('GEN', { x: 330, y: 1310, s: .56, pose: 'panic', face: 'shock', hat: hk > .05 ? null : 'peak', look: 1 }), lt);
    if (hk > .05) { ctx.save(); ctx.translate(330 + hk * 500, 1080 - Math.sin(hk * Math.PI) * 300); ctx.rotate(hk * 8); ctx.scale(.56, .56); ctx.beginPath(); ctx.ellipse(0, 0, 70, 22, 0, 0, 7); path('#5c603a', INK, 4); rrect(-56, 4, 112, 18, 4); path('#3a2a1a', INK, 3); ctx.restore(); } }
}
function sceneDoctor(t, t0, t1) {
  room('#cfe5dc', '#b5d3c6', '#e9e4d6', '#cfc8b4'); const lt = q12(t), un = M('s8:under');
  sign(300, 430, 440, 90, 'GOAL: 10,000 STEPS', '#2f8a6a'); stepCounter(lerp(2000, 10000, ss(t0, un, t)), 760, 620);
  // a blur streaks back and forth behind the doctor
  const bx = 540 + Math.sin(t * 9) * 520; ctx.save(); ctx.globalAlpha = .35; for (let k = 0; k < 6; k++) G('CB' + k, C('CEO', { x: bx - Math.cos(t * 9) * k * 40, y: 1160, s: .8, pose: 'run', phase: t * 60, noShadow: true }), t); ctx.restore();
  speedLines(t, 10, .6, '#ffffff', 5, 900, 1200);
  G('DOC', C('DOC', { x: 400, y: 1390, s: 1.5, pose: t > M('s8:did') ? 'hold' : 'point', prop: 'clip', face: t > un ? 'shock' : 'neutral', look: Math.sin(t * 9) }), lt);
}
function sceneEscape(t, t0, t1) {
  const fly = M('s9:walk') - .3, k = ss(fly, fly + 1.6, t), off = (t - t0) * 7000, lt = q12(t);
  sky(`rgb(${Math.round(lerp(127, 5, k))},${Math.round(lerp(187, 8, k))},${Math.round(lerp(232, 30, k))})`, `rgb(${Math.round(lerp(227, 20, k))},${Math.round(lerp(239, 24, k))},${Math.round(lerp(243, 60, k))})`, 1920);
  stars(9, 120, k); const k2 = ss(fly + .6, t1, t);
  if (k > .02) earth(540, lerp(4200, 2350, k) - k2 * 380, lerp(2600, 760, k2 * .9 + k * .1), t);
  const hz = 800 + k * 1300; if (hz < H + 50) { ctx.save(); ctx.translate(0, k * 1300); trees2(off * .3, 800, 110, 51, 28); groundScroll('#8fd05a', '#2f7d2a', off * .8, 800); road(1080, 320, off, '#6c6e76', 1); ctx.restore(); }
  stepCounter(lerp(20000, 25000, ss(t0, fly, t)) + Math.max(0, t - fly) * 3000);
  const kx = lerp(560, 600, k), ky = lerp(1400, 1100, k) - k2 * 120;
  if (k > 0) { ctx.save(); ctx.globalAlpha = k; const g = ctx.createLinearGradient(0, ky - 100, 0, ky + 420); g.addColorStop(0, 'rgba(255,240,180,.95)'); g.addColorStop(1, 'rgba(255,90,30,0)'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(kx - 60, ky - 80); ctx.quadraticCurveTo(kx - 90 + Math.sin(t * 40) * 15, ky + 200, kx - 30, ky + 440); ctx.quadraticCurveTo(kx + 40, ky + 200, kx + 60, ky - 80); ctx.closePath(); ctx.fill(); ctx.restore(); }
  runner('CEO', C('CEO', { ...ME, x: kx, y: ky, s: .7, pose: k > .3 ? 'cheer' : 'run', face: k > .3 ? 'cheer' : 'shout', phase: lt * 36, lean: k > .3 ? 0 : .12, rot: k > .3 ? .2 : 0, noShadow: k > .1 }), lt, k > .3 ? 0 : 4, 30);
  if (k < .5) speedLines(t, 26, 1 - k * 2, '#ffffff', 29);
}
function sceneOutro(t, t0, t1) {
  ctx.fillStyle = '#d9d1c0'; ctx.fillRect(-200, -200, W + 400, H + 400); const lt = q12(t), tell = M('s10:tell');
  const ids = ['SURG', 'DOC', 'CEO', 'GEN', 'BOSS'], xs = [108, 324, 540, 756, 972];
  for (let i = 1; i < 5; i++) { ctx.fillStyle = '#111'; ctx.fillRect(i * 216 - 7, 820, 14, 640); }
  cast2(lt, ids.map((id, i) => C(id, { x: xs[i] + (id === 'CEO' ? Math.sin(t * 30) * 4 : 0), y: 1380, s: .98, pose: id === 'GEN' ? 'cheer' : id === 'CEO' ? 'run' : id === 'BOSS' && t > tell ? 'cross' : id === 'DOC' ? 'hold' : 'stand',
    prop: id === 'DOC' ? 'clip' : null, phase: t * 30, face: id === 'GEN' ? 'happy' : id === 'BOSS' && t > tell ? 'angry' : id === 'CEO' ? 'shout' : 'neutral', jump: id === 'GEN', look: 0 })));
  const k = backOut(clamp((t - tell) / .35)); if (k > 0) { ctx.save(); ctx.translate(540, 560); ctx.scale(k, k); ctx.rotate(Math.sin(t * 3) * .06); stroked('?', 0, 0, 280, 'Bangers', YEL, INK, 20); ctx.restore(); }
}
const FN = { intro: sceneIntro, rule: sceneRule, office: sceneOffice, track: sceneTrack, highway: sceneHighway, problem: sceneProblem, boom: sceneBoom, doctor: sceneDoctor, escape: sceneEscape, outro: sceneOutro };
const SHAKE = { crash: [30, .7] };
function mountains(y, seed, col = '#8d9bb0', snow = '#ffffff') { const r = rng(seed); let x = -100;
  while (x < W + 100) { const w = 260 + r() * 220, h = 150 + r() * 140; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y - h); ctx.lineTo(x + w, y); ctx.closePath(); path(vertGrad(y - h, y, col, .12, -.05), INK, 4); x += w * .62; } }

// ---------- frame ----------
function draw(t) {
  let i = 0; for (let j = 0; j < EV.scenes.length; j++) if (t >= EV.scenes[j][1]) i = j;
  const [name, t0] = EV.scenes[i], t1 = EV.scenes[i + 1] ? EV.scenes[i + 1][1] : EV.duration;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const z = 1.0 + .05 * ss(t0, t1, t) + .05 * (1 - ss(t0, t0 + .25, t));
  let sx = 0, sy = 0; for (const c of EV.cues) { const S_ = SHAKE[c.type]; if (!S_) continue; const a = t - c.t; if (a >= 0 && a < S_[1]) { const r = rng(Math.floor(t * 30) + Math.floor(c.t * 100)); const f = 1 - a / S_[1]; sx += (r() - .5) * 2 * S_[0] * f; sy += (r() - .5) * 2 * S_[0] * f; } }
  ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z) + sx, 900 * (1 - z) + sy);
  POS = {}; FX = []; SHOTS = []; NOW = t; SCENE_T0 = t0;
  FN[name](t, t0, t1);
  drawFX();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  { const g = ctx.createRadialGradient(260, 200, 50, 260, 200, 1300); g.addColorStop(0, 'rgba(255,240,200,.14)'); g.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  { const g = ctx.createRadialGradient(W / 2, 900, 500, W / 2, 900, 1250); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,15,30,.32)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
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
