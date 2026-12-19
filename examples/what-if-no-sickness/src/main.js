// "What if nobody could ever get sick again?" — 2D canvas cartoon, new cast drawn after the user's reference sheet:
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

function mii(o) {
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
  const blink = ((NOW + seed * 1.7) % 3.4 + 3.4) % 3.4 < .12;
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
const hosp = () => { room('#cfe5dc', '#b5d3c6', '#e9e4d6', '#cfc8b4'); };
function sceneIntro(t, t0, t1) {
  hosp(); const sk = M('s1:sick');
  windowFrame(90, 430, 260, 300); sign(780, 470, 330, 90, 'HOSPITAL', '#c8282e'); ctx.save(); ctx.translate(780, 590); rrect(-20, -50, 40, 100, 4); path('#c8282e', INK, 4); rrect(-50, -20, 100, 40, 4); path('#c8282e', INK, 4); rrect(-18, -18, 36, 36, 2); path('#c8282e', null, 0); ctx.restore();
  const G_ = [[180, 820, 60, '#7cc242', 1], [880, 760, 50, '#b05ad0', 2], [300, 600, 44, '#f08a3a', 3], [920, 1000, 46, '#4fb0e0', 4], [130, 1060, 40, '#e0505a', 5], [640, 720, 38, '#7cc242', 6]];
  G_.forEach(([x, y, r, c, sd], i) => { const p = EV.pops[i] ?? sk; germ(x, y, r, c, t, t < p ? 1 : 0, sd); poof(x, y, t - p); });
  const lt = q12(t), after = t > sk + .3;
  cast2(lt, [C('SURG', { x: 300, y: 1340, s: 1.45, pose: after ? 'shrug' : 'hold', face: after ? 'shock' : 'neutral', look: .6 }), C('DOC', { x: 760, y: 1340, s: 1.5, pose: after ? 'panic' : 'hips', face: after ? 'shock' : 'neutral', look: -.6 })]);
}
function sceneRule(t, t0, t1) {
  ctx.fillStyle = '#d9d1c0'; ctx.fillRect(-200, -200, W + 400, H + 400); const lt = q12(t);
  for (const x of [370, 710]) { ctx.fillStyle = '#111'; ctx.fillRect(x - 6, 420, 12, 520); }
  const items = [[200, 'COLDS'], [540, 'FLU'], [880, 'GERMS']];
  items.forEach(([x, lb], i) => { const xt = EV.xs[i], k = backOut(clamp((t - (xt - .5)) / .3)); if (k <= 0) return; ctx.save(); ctx.translate(x, 640); ctx.scale(k, k);
    if (i === 0) { rrect(-90, -40, 180, 110, 10); path(sideGrad(-90, 90, '#6fb3e0', .25, -.2), INK, 5); ctx.beginPath(); ctx.moveTo(-30, -40); ctx.quadraticCurveTo(0, -130, 10, -60); ctx.quadraticCurveTo(40, -120, 30, -40); path('#ffffff', INK, 4); }
    if (i === 1) { ctx.rotate(-.5); rrect(-22, -130, 44, 200, 22); path(sideGrad(-22, 22, '#f4f4f4', .2, -.2), INK, 5); rrect(-8, -60, 16, 120, 8); path('#e53a2f', null, 0); ball(0, 80, 34, '#e53a2f', 5); }
    if (i === 2) germ(0, 0, 70, '#7cc242', t, 1, 3);
    ctx.restore(); stroked(lb, x, 830, 70, 'Bangers', '#fff', INK, 12); bigX(x, 660, 95, (t - xt) / .6); });
  const st = M('s2:starting');
  G('SURG', C('SURG', { x: 540, y: 1340, s: 1.4, pose: t > st ? 'face' : 'hold', face: t > st ? 'sad' : 'neutral' }), lt);
}
function sceneHospital(t, t0, t1) {
  hosp(); const lt = q12(t), em = M('s3:empty'), wa = M('s3:waiting');
  sign(540, 430, 520, 100, 'WAITING ROOM', '#2f8a6a'); wallClock(880, 640, 70, t * 6); windowFrame(80, 560, 240, 260);
  for (let i = 0; i < 5; i++) chair(140 + i * 200, 1090, 1.1, ['#3f7fc4', '#e8a33a', '#3f7fc4', '#e8a33a', '#3f7fc4'][i]);
  for (let i = 0; i < 4; i++) chair(240 + i * 200, 1200, 1.15, ['#e8a33a', '#3f7fc4', '#e8a33a', '#3f7fc4'][i]);
  tumbleweed(lerp(-120, 1200, clamp((t - wa + .4) / 3.2)), 1420, 60, t);
  G('DOC', C('DOC', { x: walkTo(1250, 760, t, t0, t0 + 1.6), y: 1360, s: 1.45, pose: t < t0 + 1.6 ? 'walk' : t > em ? 'shrug' : 'hold', prop: t < em ? 'clip' : null, face: t > em ? 'sad' : 'neutral', phase: lt * 9, look: -.8 }), lt);
  if (t > em) { ctx.save(); ctx.globalAlpha = .9; stroked('chirp chirp', 300, 980 - Math.abs(Math.sin(t * 6)) * 12, 48, 'Bangers', '#fff', INK, 8); ctx.restore(); }
}
function scenePharma(t, t0, t1) {
  room('#e8e2d4', '#d5ccb8', '#8a6a4a', '#7a5c3e'); const lt = q12(t), cr = M('s4:crashes');
  windowFrame(60, 380, 300, 420, '#a8d4f0'); skyline(800, 3, 0, ['#9fb0cf', '#b5c3dd']);
  ctx.save(); rrect(-50, 380, 0, 0, 0); ctx.restore();
  // chart screen
  const sx = 400, sy = 360, sw = 620, sh = 480; rrect(sx, sy, sw, sh, 14); path('#1c2230', INK, 7); rrect(sx + 20, sy + 20, sw - 40, sh - 40, 6); path('#0e1420', null, 0);
  ctx.save(); ctx.font = '46px Bangers'; ctx.fillStyle = '#9fd0f0'; ctx.textAlign = 'left'; ctx.fillText('PILLCO INC.', sx + 40, sy + 70); ctx.restore();
  for (let i = 1; i < 5; i++) seg(sx + 30, sy + 90 + i * 80, sx + sw - 30, sy + 90 + i * 80, 'rgba(255,255,255,.08)', 2);
  const pts = []; const r = rng(9); for (let i = 0; i <= 20; i++) { const x = sx + 40 + i * (sw - 80) / 20; let y = sy + 360 - i * 12 + (r() - .5) * 30; pts.push([x, y]); }
  const crashK = ss(cr - .3, cr + .4, t); for (let i = 14; i <= 20; i++) pts[i][1] = lerp(pts[i][1], sy + 420 + (i - 14) * 0, crashK * clamp((i - 13) / 2));
  const shown = Math.floor(lerp(6, 20, clamp((t - t0) / (cr - t0 + .3)))); ctx.beginPath(); pts.slice(0, shown + 1).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = crashK > .3 ? '#ff4a3a' : '#4ade80'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  if (crashK > .3) { const [x, y] = pts[shown]; ctx.save(); ctx.translate(x - 10, y - 10); ctx.rotate(.9); ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(28, 0); ctx.lineTo(0, 30); ctx.closePath(); path('#ff4a3a', null, 0); ctx.restore();
    stroked('-92%', sx + sw - 140, sy + 130, 80, 'Bangers', '#ff4a3a', '#0e1420', 4); }
  // desk
  rrect(-40, 1180, W + 80, 60, 6); path(vertGrad(1180, 1240, '#7a4c24', .2, -.2), INK, 5);
  const panic = t > M('s4:panic');
  G('CEO', C('CEO', { x: 540, y: 1360, s: 1.5, pose: t > cr ? 'face' : panic ? 'panic' : 'stand', face: t > cr ? 'sad' : panic ? 'shock' : 'neutral', look: .5 }), lt);
  if (t > cr) { const r2 = rng(Math.floor(t * 8)); for (let i = 0; i < 6; i++) { const a = mod(t * .8 + i / 6, 1); ctx.save(); ctx.globalAlpha = 1 - a; ctx.translate(100 + i * 170 + Math.sin(t * 3 + i) * 30, 260 + a * 900); ctx.rotate(t * 2 + i);
      rrect(-34, -18, 68, 36, 4); path('#8fd18a', INK, 3); ctx.restore(); } }
}
function sceneBoss(t, t0, t1) {
  room('#e9e5da', '#d4cfc0', '#9aa0aa', '#8a909a'); const lt = q12(t), lo = M('s5:loves'), no = M('s5:no'), ev = M('s5:ever');
  // calendar
  rrect(80, 380, 360, 400, 14); path('#ffffff', INK, 6); rrect(80, 380, 360, 90, 14); path('#c8282e', INK, 6);
  ctx.save(); ctx.font = '54px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('SICK DAYS LEFT', 260, 440); ctx.font = '200px Bangers'; ctx.fillStyle = INK; ctx.fillText(t > ev ? '0' : '10', 260, 690); ctx.restore();
  if (t > ev) { const k = backOut(clamp((t - ev) / .25)); ctx.save(); ctx.translate(260, 610); ctx.rotate(-.25); ctx.scale(k, k); rrect(-150, -45, 300, 90, 10); path(null, '#e53a2f', 9); stroked('NEVER', 0, 4, 80, 'Bangers', '#e53a2f', 'rgba(0,0,0,0)', 1); ctx.restore(); }
  // cubicles + workers
  for (let i = 0; i < 3; i++) { const x = 560 + i * 170; rrect(x, 900, 150, 170, 6); path(vertGrad(900, 1070, '#8e9db5', .2, -.2), INK, 5); }
  const wk = [0, 1, 2].map(i => ({ id: 'W' + i, ...EXTRA[i + 1], skin: SKINS[i + 1], x: 635 + i * 170, y: 1060, s: .55, pose: 'stand', face: t > no ? 'sad' : 'neutral', noShadow: true, seed: i * 3 }));
  wk.forEach(w_ => G(w_.id, w_, lt)); for (let i = 0; i < 3; i++) { const x = 560 + i * 170; rrect(x, 1000, 150, 70, 4); path(vertGrad(1000, 1070, '#7d8ca5', .1, -.2), INK, 5); }
  G('BOSS', C('BOSS', { x: 440, y: 1370, s: 1.55, pose: t > no ? 'point' : t > lo ? 'cheer' : 'hips', face: t > no ? 'shout' : 'happy', jump: t > lo && t < no, look: .7 }), lt);
}
function sceneSurgeon(t, t0, t1) {
  room('#d6e8f0', '#bcd6e2', '#e9eef0', '#cfd9de'); const lt = q12(t), br = M('s6:break');
  // x-ray light box
  rrect(560, 380, 400, 470, 12); path('#2a3040', INK, 7); rrect(585, 405, 350, 420, 6); path('#0e1828', null, 0);
  ctx.save(); ctx.globalAlpha = .9; const bx = 760, by = 615; seg(bx - 120, by - 120, bx - 10, by - 10, '#e8f4ff', 34); seg(bx + 10, by + 10, bx + 120, by + 120, '#e8f4ff', 34);
  for (const [x, y] of [[bx - 125, by - 125], [bx + 125, by + 125]]) { circ(x - 14, y + 10, 20, '#e8f4ff', null, 0); circ(x + 10, y - 14, 20, '#e8f4ff', null, 0); }
  ctx.beginPath(); ctx.moveTo(bx - 14, by - 22); ctx.lineTo(bx + 4, by - 2); ctx.lineTo(bx - 8, by + 4); ctx.lineTo(bx + 14, by + 22); path(null, '#ff4a3a', 6); ctx.restore();
  // OR lamp
  seg(200, 260, 200, 420, INK, 12); ctx.beginPath(); ctx.ellipse(200, 440, 110, 40, 0, Math.PI, 0); path(vertGrad(400, 440, '#c9ccd2', .3, -.2), INK, 5); ell(200, 440, 90, 14, '#fff6c0', INK, 3);
  { const g = ctx.createLinearGradient(0, 440, 0, 1100); g.addColorStop(0, 'rgba(255,250,210,.35)'); g.addColorStop(1, 'rgba(255,250,210,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(110, 440); ctx.lineTo(290, 440); ctx.lineTo(420, 1100); ctx.lineTo(-20, 1100); ctx.closePath(); ctx.fill(); }
  // skateboard
  ctx.save(); ctx.translate(880, 1400); ctx.rotate(t > br ? .3 : 0); rrect(-90, -14, 180, 16, 8); path('#e8a33a', INK, 4); circ(-60, 8, 11, '#333', INK, 3); circ(60, 8, 11, '#333', INK, 3); ctx.restore();
  G('PAT', C('PAT', { x: 760, y: 1330, s: 1.3, pose: 'sling', face: t > br ? 'shock' : 'sad', skin: SKINS[1], look: -.7, tilt: t > br && t < br + .4 ? Math.sin(t * 40) * .06 : 0 }), lt);
  G('SURG', C('SURG', { x: 300, y: 1360, s: 1.5, pose: t > M('s6:bones') - .3 ? 'point' : 'hold', face: 'neutral', look: .7 }), lt);
}
function sceneArmy(t, t0, t1) {
  const lt = q12(t), di = M('s7:disease'), two = M('s7:2'), so = M('s7:soldiers'), ba = M('s7:battle');
  sky('#e8c98e', '#f4e2b8', 900); mountains(900, 13, '#b39a74', null); ground('#b8a46a', '#7a6a3e', 900);
  for (const [x, y, s] of [[120, 960, 1], [330, 930, .8], [930, 950, .95], [760, 920, .7]]) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.beginPath(); ctx.moveTo(-110, 0); ctx.lineTo(0, -150); ctx.lineTo(110, 0); ctx.closePath(); path(sideGrad(-110, 110, '#efe4c8', .1, -.25), INK, 5); ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(0, -110); ctx.lineTo(20, 0); ctx.closePath(); path('#5a4a32', INK, 3); seg(0, -150, 0, -190, INK, 5); ctx.restore(); }
  cannon(880, 1110, .9);
  // board: 3 soldiers, 2 of them to disease
  const bk = backOut(clamp((t - two + .4) / .35)); if (bk > 0) { ctx.save(); ctx.translate(540, 640); ctx.scale(bk, bk); rrect(-420, -220, 840, 420, 20); path('#f5e8c8', INK, 7);
    ctx.font = '56px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.fillText('CIVIL WAR SOLDIERS WHO DIED', 0, -150);
    [-260, 0, 260].forEach((x, i) => { soldierIcon(x, 20, 1.1, '#5a6a8a'); const k = clamp((t - (i < 2 ? di - .1 + i * .15 : ba)) / .3); if (k > 0) { ctx.save(); ctx.globalAlpha = k;
      const sick = i < 2; ctx.save(); ctx.translate(x, 150); rrect(-110, -26, 220, 52, 12); path(sick ? '#4fae4a' : '#c8282e', INK, 4); ctx.font = '40px Bangers'; ctx.fillStyle = '#fff'; ctx.fillText(sick ? 'DISEASE' : 'BATTLE', 0, 14); ctx.restore();
      if (sick) germ(x + 60, -40, 26, '#7cc242', t, 1, i + 2); ctx.restore(); } }); ctx.restore(); }
  G('GEN', C('GEN', { x: 540, y: 1380, s: 1.45, pose: t > di ? 'cheer' : t > so ? 'point' : 'salute', face: t > di ? 'shout' : 'neutral', look: t > so && t < di ? .8 : 0 }), lt);
}
function sceneCity(t, t0, t1) {
  const lt = q12(t), ci = M('s8:cities'), gr = ss(ci - .2, t1 - .3, t);
  sky('#8fc6ea', '#e6f1f3', 1000); cloud(mod(200 - t * 20, W + 400) - 200, 330, .8); skyline(1000, 21, gr * .9, ['#9fb0cf', '#b5c3dd', '#8fa0bf']); skyline(1040, 27, gr, ['#7d8fb0', '#6d7fa0', '#5f7090']);
  rrect(-40, 1030, W + 80, 900, 0); path(vertGrad(1030, H, '#c9c4b8', .1, -.2), INK, 5);
  const n = Math.floor(lerp(4, 14, ss(t0 + .5, t1, t))); const r = rng(5); const crowd = [];
  for (let i = 0; i < 14; i++) { const p = { ...EXTRA[i % 5], skin: SKINS[Math.floor(r() * 5)], dir: r() < .5 ? 1 : -1, sp: 120 + r() * 120, y0: 1120 + r() * 260, x0: r() * 1400, ph: r() * 6 }; if (i >= n) continue;
    const x = mod(p.x0 + p.dir * t * p.sp, 1400) - 160; crowd.push({ id: 'P' + i, ...p, x, y: p.y0, s: .55 + (p.y0 - 1120) / 260 * .35, pose: 'walk', phase: lt * 9 + p.ph, face: 'happy', look: p.dir * .8 }); }
  cast2(lt, crowd);
  const k = backOut(clamp((t - M('s8:millions') + .2) / .3)); if (k > 0) { ctx.save(); ctx.translate(540, 560); ctx.scale(k, k); rrect(-330, -80, 660, 160, 24); path('#ffffff', INK, 7); ctx.font = '84px Bangers'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#2f9a4f'; ctx.fillText('+ MILLIONS / YEAR', 0, 6); ctx.restore(); }
}
function sceneJob(t, t0, t1) {
  room('#f3d9a8', '#e8c48a', '#c8282e', '#f4f1e8', 1060); const lt = q12(t);
  // menu board
  rrect(140, 360, 800, 300, 16); path('#2a2420', INK, 7); ctx.save(); ctx.font = '70px Bangers'; ctx.textAlign = 'center'; ctx.fillStyle = YEL; ctx.fillText('DR. BURGER', 540, 450); ctx.font = '46px Bangers'; ctx.fillStyle = '#fff';
  ctx.fillText('BURGER $5 · FRIES $2 · CHECKUP $0', 540, 540); ctx.fillText('SHAKES $3', 540, 610); ctx.restore();
  sign(860, 790, 280, 80, 'NOW HIRING', '#2f8a4f');
  // grill + smoke
  G('DOC', C('DOC', { x: 520, y: 1250, s: 1.4, pose: 'flip', prop: 'spatula', face: 'sad', look: .3 }), lt);
  rrect(-40, 1140, W + 80, 380, 6); path(vertGrad(1140, 1520, '#d9dde4', .25, -.2), INK, 6); rrect(-40, 1140, W + 80, 40, 6); path('#9aa0aa', INK, 5);
  ctx.save(); for (let i = 0; i < 6; i++) { const a = mod(t * .7 + i / 6, 1); ctx.globalAlpha = (1 - a) * .5; circ(360 + i * 60 + Math.sin(t * 2 + i) * 20, 1120 - a * 300, 26 + a * 40, '#f4f1e8', null, 0); } ctx.restore();
  for (let i = 0; i < 3; i++) { const x = 380 + i * 140, y = 1130 - Math.max(0, Math.sin(t * 9 + i * 2)) * 40; ell(x, y, 46, 14, '#7a4422', INK, 3); }
}
function sceneOutro(t, t0, t1) {
  ctx.fillStyle = '#d9d1c0'; ctx.fillRect(-200, -200, W + 400, H + 400); const lt = q12(t), tell = M('s10:tell');
  const ids = ['SURG', 'DOC', 'CEO', 'GEN', 'BOSS'], xs = [108, 324, 540, 756, 972];
  for (let i = 1; i < 5; i++) { ctx.fillStyle = '#111'; ctx.fillRect(i * 216 - 7, 820, 14, 640); }
  cast2(lt, ids.map((id, i) => C(id, { x: xs[i], y: 1380, s: .98, pose: id === 'BOSS' ? 'cheer' : id === 'DOC' && t > tell ? 'point' : id === 'GEN' ? 'salute' : 'stand',
    face: id === 'BOSS' ? 'happy' : id === 'DOC' && t > tell ? 'angry' : id === 'CEO' ? 'sad' : 'neutral', jump: id === 'BOSS', look: id === 'DOC' ? 1 : 0 })));
  const k = backOut(clamp((t - tell) / .35)); if (k > 0) { ctx.save(); ctx.translate(540, 560); ctx.scale(k, k); ctx.rotate(Math.sin(t * 3) * .06); stroked('?', 0, 0, 280, 'Bangers', YEL, INK, 20); ctx.restore(); }
}
const FN = { intro: sceneIntro, rule: sceneRule, hospital: sceneHospital, pharma: scenePharma, boss: sceneBoss, surgeon: sceneSurgeon, army: sceneArmy, city: sceneCity, job: sceneJob, outro: sceneOutro };
const SHAKE = { crash: [26, .6], crack: [16, .3] };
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
