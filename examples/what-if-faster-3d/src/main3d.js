// "What if you got faster every second?" — chunky toy-style 3D version (three.js) with a 2D caption overlay.
// The runner stays near the origin and the world slides past ("treadmill"), so huge speeds need no huge worlds.
// Contract: window.renderFrame(t), window.READY. Every frame depends only on t.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeChar, face, pose, mat, SKINS, ghostify, copyPose } from './char3d.js';

const W = 1080, H = 1920;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k, mod = (a, m) => ((a % m) + m) % m;
const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const backOut = k => { const c = 2.2; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
Math.random = rng(99);

// ---------- renderer ----------
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(W, H); R.setPixelRatio(1); R.outputColorSpace = THREE.SRGBColorSpace;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('gl').appendChild(R.domElement);
const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5;
const hemi = new THREE.HemisphereLight(0xffffff, 0x8899bb, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: .5, far: 40 });
sun.shadow.bias = -.0002; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
const cam = new THREE.PerspectiveCamera(32, W / H, .1, 600);
const ov = document.getElementById('ov'), ctx = ov.getContext('2d');

// ---------- textures ----------
function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
function skyTex(stops) { return canvasTex(8, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([k, c]) => gr.addColorStop(k, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); }
const TX = {
  road: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#5d6068'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},.06)`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 238, 256, 36); g.fillStyle = '#e9e4d4'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); }, [6, 1]),
  road2: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#5d6068'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c23a'; g.fillRect(0, 250, w, 12); g.fillStyle = '#f4f1e8'; g.fillRect(0, 120, 256, 18); g.fillRect(0, 374, 256, 18); g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); }, [6, 1]),
  walk: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#dcd8d0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9b4aa'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); }, [30, 2]),
  track: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d0573a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f1e8'; for (let i = 0; i <= 4; i++) g.fillRect(0, i * 125, w, 10); }, [8, 1]),
  grass: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6fbf4a'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 1600; i++) { g.fillStyle = r() < .5 ? 'rgba(40,110,30,.35)' : 'rgba(190,240,120,.3)'; g.fillRect(r() * w, r() * h, 2, 6); } }, [40, 40]),
  sand: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e3b26a'; g.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 1600; i++) { g.fillStyle = r() < .5 ? 'rgba(160,100,40,.25)' : 'rgba(255,230,180,.3)'; g.fillRect(r() * w, r() * h, 3, 2); } }, [40, 40]),
  stars: canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#04061a'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 900; i++) { g.globalAlpha = .3 + r() * .7; g.fillStyle = '#fff'; g.beginPath(); g.arc(r() * w, r() * h, r() * 1.8 + .4, 0, 7); g.fill(); } }),
};
const SKY = { day: skyTex([[0, '#4f9fe6'], [.55, '#a9d6f5'], [1, '#e8f4f8']]), desert: skyTex([[0, '#f39a4a'], [.6, '#f8d196'], [1, '#fbe9c4']]),
  dusk: skyTex([[0, '#2a1a5a'], [.5, '#8a3a6a'], [.8, '#f08a4b'], [1, '#ffcf7a']]) };

// ---------- props ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), SPH = new THREE.SphereGeometry(1, 28, 18), CYL = new THREE.CylinderGeometry(1, 1, 1, 24);
function M_(geo, m, parent, pos, scl, rot, shadow = true) { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; if (pos) o.position.set(...pos); if (scl) o.scale.set(...scl); if (rot) o.rotation.set(...rot); parent && parent.add(o); return o; }
const G_ = (parent, pos) => { const g = new THREE.Group(); if (pos) g.position.set(...pos); parent && parent.add(g); return g; };
const ROOF_GEO = (() => { const sh = new THREE.Shape(); sh.moveTo(-2.4, 0); sh.lineTo(2.4, 0); sh.lineTo(0, 1.7); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 2 }); g.translate(0, 0, -1.7); return g; })();
const WALLS = ['#f6f1e4', '#f6d9a8', '#cfe3f2', '#f3c9c4', '#d6ecc4', '#fff2c8'], ROOFS = ['#d8473a', '#3f5f9a', '#7a4a3a', '#3f8a54', '#e08a2a'];
const winMat = mat('#9fd0ee', .15, .1), winBroken = mat('#1d2433', .4);
function house(parent, x, z, r, s = 1) { const g = G_(parent, [x, 0, z]); g.scale.setScalar(s); const wall = mat(WALLS[Math.floor(r() * WALLS.length)], .8), roof = mat(ROOFS[Math.floor(r() * ROOFS.length)], .6);
  M_(new RoundedBoxGeometry(4, 2.8, 3, 3, .12), wall, g, [0, 1.4, 0]);
  M_(ROOF_GEO, roof, g, [0, 2.75, 0]);
  M_(new RoundedBoxGeometry(.8, 1.5, .1, 2, .04), mat('#7a4a2a', .6), g, [0, .75, 1.52]);
  const wins = []; for (const wx of [-1.25, 1.25]) { wins.push(M_(new RoundedBoxGeometry(.9, .8, .08, 2, .03), winMat, g, [wx, 1.6, 1.53])); M_(BOX, mat('#ffffff', .6), g, [wx, 1.6, 1.56], [.06, .8, .04]); }
  g.userData.wins = wins; return g; }
function tree(parent, x, z, r, s = 1) { const g = G_(parent, [x, 0, z]); g.scale.setScalar(s * (.8 + r() * .5)); M_(CYL, mat('#7a5230', .8), g, [0, .8, 0], [.18, 1.6, .18]);
  const c = mat(['#4f9a45', '#3f8a3a', '#5aa64b'][Math.floor(r() * 3)], .7); M_(SPH, c, g, [0, 2.3, 0], [1.1, 1.0, 1.1]); M_(SPH, c, g, [.5, 2.0, .3], [.7, .6, .7]); return g; }
function strip(parent, L, build) { const tiles = []; for (let k = -1; k <= 1; k++) { const g = G_(parent, [k * L, 0, 0]); build(g, rng(1234)); tiles.push(g); } return { L, tiles, root: parent }; }
function ground(parent, tex, y = 0, size = 400) { return M_(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }), parent, [0, y, 0], null, [-Math.PI / 2, 0, 0], false); }
function roadStrip(parent, tex, z0, z1, L) { const m = M_(new THREE.PlaneGeometry(L * 3, z1 - z0), new THREE.MeshStandardMaterial({ map: tex.clone(), roughness: .9 }), parent, [0, .01, (z0 + z1) / 2], null, [-Math.PI / 2, 0, 0], false); m.material.map.needsUpdate = true; m.material.map.repeat.set(L * 3 / 8, 1); return m; }
function stopwatch(parent, pos, s) { const g = G_(parent, pos); g.scale.setScalar(s);
  M_(CYL, mat('#d8dbe2', .25, .6), g, [0, 0, 0], [1.15, .35, 1.15], [Math.PI / 2, 0, 0]);
  const faceT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#fffdf6'; c.beginPath(); c.arc(256, 256, 256, 0, 7); c.fill(); c.strokeStyle = '#2b2118'; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, L = i % 5 ? 18 : 40; c.lineWidth = i % 5 ? 4 : 10; c.beginPath(); c.moveTo(256 + Math.sin(a) * 236, 256 - Math.cos(a) * 236); c.lineTo(256 + Math.sin(a) * (236 - L), 256 - Math.cos(a) * (236 - L)); c.stroke(); } });
  M_(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ map: faceT, roughness: .4 }), g, [0, 0, .18], null, null, false);
  M_(CYL, mat('#c9ccd2', .3, .6), g, [0, 1.32, 0], [.2, .3, .2]); M_(CYL, mat('#e53a2f', .4), g, [0, 1.52, 0], [.32, .14, .32]);
  const hand = G_(g, [0, 0, .22]); M_(BOX, mat('#e53a2f', .4), hand, [0, .4, 0], [.07, .85, .04]); M_(CYL, mat('#2b2118', .4), g, [0, 0, .24], [.09, .06, .09], [Math.PI / 2, 0, 0]);
  g.userData.hand = hand; return g; }
function car(parent, col) { const g = G_(parent); const b = mat(col, .3, .2);
  M_(new RoundedBoxGeometry(4.4, 1.0, 2.0, 4, .35), b, g, [0, .85, 0]); M_(new RoundedBoxGeometry(2.4, .9, 1.8, 4, .3), b, g, [-.2, 1.65, 0]);
  M_(new RoundedBoxGeometry(2.2, .7, 1.84, 3, .2), mat('#a8d8f0', .1, .3, { transparent: true, opacity: .55 }), g, [-.2, 1.68, 0], null, null, false);
  for (const [x, z] of [[-1.4, 1], [1.4, 1], [-1.4, -1], [1.4, -1]]) { M_(CYL, mat('#1c1c1f', .7), g, [x, .45, z * .95], [.45, .3, .45], [Math.PI / 2, 0, 0]); M_(CYL, mat('#c9ccd2', .3, .7), g, [x, .45, z * 1.1], [.2, .05, .2], [Math.PI / 2, 0, 0]); }
  M_(SPH, mat('#fff6c0', .2, 0, { emissive: '#fff6c0', emissiveIntensity: .8 }), g, [2.2, .95, .6], [.08, .14, .2]); M_(SPH, mat('#fff6c0', .2, 0, { emissive: '#fff6c0', emissiveIntensity: .8 }), g, [2.2, .95, -.6], [.08, .14, .2]);
  return g; }
function puffSet(parent, n, col = '#d9d4cc') { const m = mat(col, 1, 0, { transparent: true, opacity: .6, depthWrite: false }); const a = []; for (let i = 0; i < n; i++) { const mm = m.clone(); a.push(M_(SPH, mm, parent, [0, 0, 0], [.3, .3, .3], null, false)); } return a; }

// ---------- characters ----------
const KID_O = { outfit: 'hoodie', suit: '#f07f2a', pants: '#2c3e6e', shoe: '#f4f4f4', sole: '#e53a2f', skin: SKINS.tan, hair: '#2b1a10', hairStyle: 'short', cap: true, capCol: '#2f62b8', capLogo: '#ffd23f', eye: '#6b4a2a', wrinkles: false };
let kid, ghosts = [], sp, dr, n1, x2, stopA, stopB;

// ---------- sets ----------
const SETS = {};
function streetSet(seed = 1) { const root = G_(scene); root.userData.sky = SKY.day; ground(root, TX.grass, -.02);
  const L = 48, s = strip(root, L, (g, r) => { for (let i = 0; i < 6; i++) house(g, -L / 2 + i * 8 + 2, -9, r, 1); for (let i = 0; i < 8; i++) tree(g, -L / 2 + i * 6 + r() * 2, -14, r, 1.3); for (let i = 0; i < 6; i++) tree(g, -L / 2 + i * 8 + 6, -5.8, r, .7); });
  M_(new THREE.PlaneGeometry(L * 3, 3), new THREE.MeshStandardMaterial({ map: TX.walk, roughness: .85 }), root, [0, .015, -3.2], null, [-Math.PI / 2, 0, 0], false);
  const rd = roadStrip(root, TX.road, -1.7, 3.5, L);
  return { root, strips: [s, { L: 8, tiles: [rd], root }], sky: SKY.day, fog: ['#cfe6f5', 30, 120] }; }
function parkSet() { const root = G_(scene); ground(root, TX.grass, -.02); const L = 60;
  const s = strip(root, L, (g, r) => { for (let i = 0; i < 14; i++) tree(g, -L / 2 + i * 4.5 + r() * 2, -6 - r() * 10, r, 1.2); for (let i = 0; i < 5; i++) tree(g, -L / 2 + i * 12, 6, r, 1); for (let i = 0; i < 6; i++) M_(SPH, mat('#f2c23a', .6), g, [-L / 2 + i * 10, .25, -3], [.3, .25, .3]); });
  const path = M_(new THREE.PlaneGeometry(L * 3, 3.2), mat('#d8b98a', .9), root, [0, .012, 0], null, [-Math.PI / 2, 0, 0], false);
  for (let i = 0; i < 4; i++) { const m = M_(new THREE.ConeGeometry(14, 12, 4), mat(['#8fb0c9', '#9fbcd2'][i % 2], .9), root, [-60 + i * 40, 5, -90], null, [0, .6, 0], false); }
  return { root, strips: [s], sky: SKY.day, fog: ['#d7ecf7', 30, 140] }; }
function trackSet() { const root = G_(scene); ground(root, TX.grass, -.02); const L = 40;
  M_(new THREE.PlaneGeometry(L * 3, 7), new THREE.MeshStandardMaterial({ map: TX.track, roughness: .85 }), root, [0, .012, -.6], null, [-Math.PI / 2, 0, 0], false);
  const crowdCols = ['#e53a2f', '#2f62b8', '#f2c23a', '#ffffff', '#4b8a4f', '#f07f2a', '#7b4bc4'].map(c => mat(c, .7)), skins = [SKINS.light, SKINS.tan, SKINS.brown, SKINS.dark].map(c => mat(c, .7));
  const s = strip(root, L, (g, r) => { for (let row = 0; row < 6; row++) { M_(BOX, mat(row % 2 ? '#a7b1c2' : '#97a1b3', .8), g, [0, .6 + row * .9, -9 - row * 1.3], [L, 1.2 + row * .0, 1.3]);
      for (let i = 0; i < 26; i++) { const x = -L / 2 + i * (L / 26) + r() * .6, y = 1.3 + row * .9, z = -9 - row * 1.3; M_(BOX, crowdCols[Math.floor(r() * 7)], g, [x, y, z], [.5, .5, .4], null, false); M_(SPH, skins[Math.floor(r() * 4)], g, [x, y + .5, z], [.26, .28, .26], null, false); } }
    for (let i = 0; i < 3; i++) M_(BOX, mat('#2f62b8', .5), g, [-L / 2 + i * 14, 2.0, -7.9], [10, 1.2, .2]); });
  const sign = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = '#2f62b8'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 84px Montserrat'; c.textAlign = 'center'; c.fillText('100 M  ·  WORLD RECORD', w / 2, 98); });
  return { root, strips: [s], sky: SKY.day, fog: ['#d7ecf7', 30, 140] }; }
function highwaySet() { const root = G_(scene); ground(root, TX.grass, -.02); const L = 40;
  const rd = M_(new THREE.PlaneGeometry(L * 3, 9), new THREE.MeshStandardMaterial({ map: TX.road2.clone(), roughness: .9 }), root, [0, .012, -1.5], null, [-Math.PI / 2, 0, 0], false); rd.material.map.needsUpdate = true; rd.material.map.repeat.set(L * 3 / 8, 1);
  const s = strip(root, L, (g, r) => { for (let i = 0; i < 20; i++) { M_(BOX, mat('#c9ccd2', .3, .6), g, [-L / 2 + i * 2, .5, -6.3], [.12, 1, .12]); } M_(BOX, mat('#d8dbe2', .3, .6), g, [0, .9, -6.3], [L, .3, .1]);
    for (let i = 0; i < 9; i++) tree(g, -L / 2 + i * 5 + r() * 2, -12 - r() * 8, r, 1.2); });
  for (let i = 0; i < 6; i++) { M_(new THREE.ConeGeometry(16, 16, 5), mat('#8a9cb5', .9), root, [-90 + i * 36, 7, -110], null, null, false); M_(new THREE.ConeGeometry(5, 5, 5), mat('#ffffff', .8), root, [-90 + i * 36, 13.2, -109], null, null, false); }
  const c = car(root, '#2f62b8'); c.position.set(-1.6, 0, -3.2);
  return { root, strips: [s, { L: 8, tiles: [rd], root }], sky: SKY.day, fog: ['#d7ecf7', 30, 150], car: c }; }
function desertSet(sky) { const root = G_(scene); ground(root, TX.sand, -.02); const L = 50;
  const rd = roadStrip(root, TX.road, -1.7, 2.2, L);
  const cact = mat('#3f8a4a', .7); const s = strip(root, L, (g, r) => { for (let i = 0; i < 7; i++) { const c = G_(g, [-L / 2 + i * 7 + r() * 3, 0, -5 - r() * 12]); c.scale.setScalar(.8 + r() * .7);
      M_(new THREE.CapsuleGeometry(.35, 2.4, 6, 12), cact, c, [0, 1.6, 0]); M_(new THREE.CapsuleGeometry(.22, .9, 6, 12), cact, c, [.55, 1.8, 0], null, [0, 0, -.9]); M_(new THREE.CapsuleGeometry(.22, .7, 6, 12), cact, c, [-.5, 2.2, 0], null, [0, 0, .9]);
      M_(new RoundedBoxGeometry(1.2, .7, 1, 2, .3), mat('#c98a5c', .9), g, [-L / 2 + i * 7 + 3, .3, -3 - r() * 4]); } });
  for (let i = 0; i < 6; i++) M_(new RoundedBoxGeometry(22, 10 + (i % 3) * 3, 10, 3, 2), mat(['#c9774a', '#b8693f'][i % 2], .9), root, [-100 + i * 40, 4, -110], null, null, false);
  return { root, strips: [s, { L: 8, tiles: [rd], root }], sky, fog: sky === SKY.dusk ? ['#c46a5a', 30, 140] : ['#f7d8a6', 30, 140] }; }
function spaceSet() { const root = G_(scene);
  const earth = G_(root, [0, -40, -30]); const et = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#2f7fd0'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 40; i++) { c.fillStyle = r() < .8 ? '#4f9a45' : '#d9c07a'; c.beginPath(); c.ellipse(r() * w, h * .2 + r() * h * .6, 20 + r() * 90, 15 + r() * 50, r() * 3, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(r() * w, r() * h, 30 + r() * 80, 6 + r() * 10, 0, 0, 7); c.fill(); } c.fillStyle = '#fff'; c.fillRect(0, 0, w, 30); c.fillRect(0, h - 30, w, 30); });
  M_(new THREE.SphereGeometry(30, 64, 40), new THREE.MeshStandardMaterial({ map: et, roughness: .7 }), earth, [0, 0, 0], null, null, false);
  M_(new THREE.SphereGeometry(31.2, 64, 40), new THREE.MeshBasicMaterial({ color: '#8fd0ff', transparent: true, opacity: .18, side: THREE.BackSide }), earth, [0, 0, 0], null, null, false);
  return { root, strips: [], sky: TX.stars, earth }; }
function tunnelSet() { const root = G_(scene); const r = rng(77), streaks = [];
  for (let i = 0; i < 240; i++) { const a = r() * Math.PI * 2, rad = 3 + r() * 14; const m = M_(BOX, new THREE.MeshBasicMaterial({ color: ['#ffffff', '#bfe3ff', '#9fc6ff', '#e6d0ff'][i % 4], transparent: true, opacity: .9 }), root, [0, 0, 0], [.06, .06, 6], null, false);
    m.userData = { a, rad, z0: r() * 120 }; streaks.push(m); }
  return { root, strips: [], sky: TX.stars, streaks }; }

// ---------- overlay (captions, banner, bubbles, action words) ----------
const INK = '#16110d', YEL = '#ffd23f';
let EV, TL, CHUNKS = [], HEADS = {};
function stroked(txt, x, y, size, font, fill, outline, olw, align = 'center') { ctx.font = `${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = outline; ctx.lineWidth = olw; ctx.strokeText(txt, x, y); ctx.fillStyle = fill; ctx.fillText(txt, x, y); }
function buildChunks() { for (const l of TL.lines) { let cur = []; const flush = () => { if (cur.length) CHUNKS.push(cur); cur = []; };
    for (const w of l.words) { cur.push(w); if (/[.,?!]$/.test(w.w) || cur.length >= 3 || cur.map(x => x.w).join(' ').length > 14) flush(); } flush(); }
  for (let i = 0; i < CHUNKS.length; i++) { const c = CHUNKS[i], nx = CHUNKS[i + 1]; c.t0 = i === 0 ? -1 : c[0].start - .05; c.t1 = nx ? Math.min(nx[0].start - .05, c[c.length - 1].end + .9) : c[c.length - 1].end + 1.2; } }
function captions(t) { const c = CHUNKS.find(c => t >= c.t0 && t < c.t1); if (!c) return; const k = c === CHUNKS[0] ? 1 : backOut(clamp((t - c.t0) / .16)), size = 92, y = 1300;
  ctx.save(); ctx.font = `900 ${size}px Montserrat`; const words = c.map(w => w.w.toUpperCase()), sp = 26, widths = words.map(w => ctx.measureText(w).width), tot = widths.reduce((a, b) => a + b, 0) + sp * (words.length - 1);
  let lines = [[0, words.length]]; if (tot > W - 100 && words.length > 1) { const m = Math.ceil(words.length / 2); lines = [[0, m], [m, words.length]]; }
  ctx.translate(W / 2, y); ctx.scale(k, k);
  lines.forEach(([a, b], li) => { const lw = widths.slice(a, b).reduce((p, q) => p + q, 0) + sp * (b - a - 1); let x = -lw / 2; const yy = (li - (lines.length - 1) / 2) * size * 1.08;
    for (let i = a; i < b; i++) { const active = t >= c[i].start - .04 && (i === c.length - 1 || t < c[i + 1].start - .04);
      ctx.save(); ctx.font = `900 ${size}px Montserrat`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 18; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(words[i], x + 4, yy + 8); ctx.restore();
      ctx.font = `900 ${size}px Montserrat`; ctx.lineWidth = 18; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.strokeText(words[i], x, yy); ctx.fillStyle = active ? YEL : '#ffffff'; ctx.fillText(words[i], x, yy);
      x += widths[i] + sp; } }); ctx.restore(); }
function banner(t) { let cur = EV.banners[0], since = 0; for (const b of EV.banners) if (t >= b[0]) { cur = b; since = t - b[0]; }
  ctx.save(); let fs = 60; ctx.font = `900 ${fs}px Montserrat`; fs = Math.min(60, 60 * 880 / ctx.measureText(cur[1]).width); ctx.font = `900 ${fs}px Montserrat`;
  const tw = ctx.measureText(cur[1]).width + 70, bh = 100, k = cur[0] === 0 ? 1 : backOut(clamp(since / .3)); ctx.translate(W / 2, 200); ctx.scale(k, k);
  ctx.beginPath(); ctx.roundRect(-tw / 2 + 8, -bh / 2 + 10, tw, bh, 24); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(-tw / 2, -bh / 2, tw, bh, 24); ctx.fillStyle = '#f07f2a'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(cur[1], 0, 4); ctx.restore(); }
function bubble(x, y, text, age) { const k = backOut(clamp(age / .2)); if (k <= 0) return; ctx.save(); ctx.font = '900 50px Montserrat'; const tw = ctx.measureText(text).width + 60, bh = 92;
  const bx = clamp(x, tw / 2 + 24, W - tw / 2 - 24), by = clamp(y - 90, 330, 1150); ctx.translate(bx, by); ctx.scale(k, k);
  ctx.beginPath(); ctx.roundRect(-tw / 2, -bh / 2, tw, bh, 40); const tx = clamp(x - bx, -tw / 2 + 36, tw / 2 - 36); ctx.moveTo(tx - 16, bh / 2 - 2); ctx.lineTo(tx + (x - bx) * .08, bh / 2 + 34); ctx.lineTo(tx + 18, bh / 2 - 2);
  ctx.save(); ctx.translate(5, 8); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill(); ctx.restore(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-tw / 2 + 3, -bh / 2 + 3, tw - 6, bh - 6, 37); ctx.fillStyle = '#fff'; ctx.fill(); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 4); ctx.restore(); }
function bubbles(t) { for (const [t0, t1, txt, who] of EV.bubbles) if (t >= t0 && t < t1 + .1 && HEADS[who]) { ctx.save(); ctx.globalAlpha = 1 - clamp((t - t1) / .1); bubble(HEADS[who][0], HEADS[who][1], txt, t - t0); ctx.restore(); } }
function actionWords(t) { for (const [t0, t1, txt, x, y, rot] of EV.actions) { if (t < t0 || t > t1 + .15) continue; const k = backOut(clamp((t - t0) / .22)), out = 1 - clamp((t - t1) / .15);
  ctx.save(); ctx.translate(x, 470); ctx.rotate(rot * Math.PI / 180 + Math.sin((t - t0) * 9) * .025); ctx.scale(k * out, k * out); const size = txt.length > 12 ? 92 : 128;
  ctx.save(); ctx.translate(8, 10); stroked(txt, 0, 0, size, 'Bangers', 'rgba(0,0,0,.45)', 'rgba(0,0,0,.45)', 22); ctx.restore(); stroked(txt, 0, 0, size, 'Bangers', YEL, INK, 18); ctx.restore(); } }
function plusOnes(t) { if (!HEADS.K) return; for (const tk of EV.ticks) { const a = t - tk; if (a < 0 || a > .8) continue; const k = backOut(clamp(a / .15)); ctx.save(); ctx.globalAlpha = 1 - clamp((a - .5) / .3);
  ctx.translate(HEADS.K[0] + 190, HEADS.K[1] + 40 - a * 170); ctx.scale(k, k); stroked('+1 MPH', 0, 0, 70, 'Bangers', YEL, INK, 12); ctx.restore(); } }
function speedLines2D(t, n, k, col = '#ffffff', seed = 7) { if (k <= 0) return; const r = rng(seed); ctx.save(); for (let i = 0; i < n; i++) { const y = lerp(300, 1650, r()), len = (140 + r() * 360) * k, sp = 1800 + r() * 2600, x = W + 300 - mod(t * sp + r() * 4000, W + 900);
  ctx.globalAlpha = (.3 + r() * .4) * Math.min(1, k); ctx.strokeStyle = col; ctx.lineWidth = 3 + r() * 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke(); } ctx.restore(); }
function headPos(c, id) { const v = new THREE.Vector3(); c.H.getWorldPosition(v); v.y += .55 * c.root.scale.y; v.project(cam); if (v.z < 1) HEADS[id] = [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

// ---------- per-frame helpers ----------
const MK = n => EV.marks[n];
function slide(set, off) { for (const s of set.strips) for (const tl of s.tiles) { if (s.tiles.length === 3) { const i = s.tiles.indexOf(tl); tl.position.x = (i - 1) * s.L - mod(off, s.L); } else if (tl.material && tl.material.map) tl.material.map.offset.x = off / 8 % 1; } }
function talk(id, t) { for (const b of EV.bubbles) if (b[3] === id && t >= b[0] && t < b[1]) return .25 + .75 * rng(Math.floor(t * 12) * 7 + id.length * 13)(); return null; }
const blinkAt = (t, seed) => mod(t + seed, 3.1) < .12;
function placeKid(x, y, z, ry = Math.PI / 2, sc = 1) { kid.root.position.set(x, y, z); kid.root.rotation.set(0, ry, 0); kid.root.scale.setScalar(sc); }
function showGhosts(n, gap, alphaK = 1) { ghosts.forEach((g, i) => { g.root.visible = i < n; if (i >= n) return; copyPose(kid, g); g.root.position.copy(kid.root.position); g.root.position.x -= (i + 1) * gap; g.root.rotation.copy(kid.root.rotation); g.root.scale.copy(kid.root.scale); }); }
function lightFor(x, z, col = 0xffffff, it = 2.5) { sun.position.set(x + 4, 9, z + 6); sun.target.position.set(x, 0, z); sun.color.set(col); sun.intensity = it; }
function camAt(px, py, pz, lx, ly, lz, fov = 32, back = 1.6) { cam.position.set(lx + (px - lx) * back, ly + (py - ly) * back * .8, lz + (pz - lz) * back); cam.lookAt(lx, ly, lz); cam.userData.look = new THREE.Vector3(lx, ly, lz); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } }

// ---------- scenes ----------
const SCN = {
  intro(t, t0) { const S = SETS.street; slide(S, 0); placeKid(0, 0, 0, .35); const fa = MK('s1:faster');
    pose(kid, t > fa ? 'shrug' : 'stand', t * 3); face(kid, { expr: t > fa ? 'surprised' : 'neutral', talk: talk('K', t), blink: blinkAt(t, .3), look: [.3, .6] }); kid.J.head.rotation.x = -.15;
    stopA.visible = true; stopA.position.set(1.1, 3.5, -1.8); stopA.scale.setScalar(.75); stopA.rotation.set(0, -.3, 0); stopA.userData.hand.rotation.z = -t * Math.PI * 1.2;
    lightFor(0, 0); camAt(1.4 - .3 * ss(t0, t0 + 2, t), 1.9, 6.4 - .6 * ss(t0, t0 + 2, t), .3, 1.75, 0); },
  rule(t, t0) { const S = SETS.street, d = t - t0, off = 1.6 * d * d, st = MK('s2:stop'), ga = MK('s2:gain'), running = t > st - .2; slide(S, off); placeKid(0, 0, 0);
    pose(kid, running ? 'jog' : 'walk', running ? d * 11 : 2.4 * d * d + d * 4); face(kid, { expr: running ? 'shout' : t > ga ? 'surprised' : 'happy', talk: talk('K', t), blink: blinkAt(t, .3) });
    let tick = 0; for (const tk of EV.ticks) if (t >= tk) tick++; stopA.visible = true; stopA.position.set(1.6, 3.7, -2.0); stopA.scale.setScalar(.75); stopA.rotation.set(0, -.5, 0); stopA.userData.hand.rotation.z = -tick * Math.PI / 6;
    lightFor(0, 0); camAt(3.2, 1.9, 6.2, .5, 1.45, 0); },
  jog(t, t0) { const S = SETS.park; slide(S, (t - t0) * 5); placeKid(0, 0, 0); pose(kid, 'jog', t * 10); face(kid, { expr: 'happy', talk: talk('K', t), blink: blinkAt(t, .3) });
    lightFor(0, 0); camAt(3.4 - (t - t0) * .3, 1.7, 6.0, .4, 1.4, 0); },
  track(t, t0) { const S = SETS.track, pa = MK('s4:passed'); slide(S, (t - t0) * 11); const kx = lerp(-1.8, 1.8, ss(t0 + .2, pa + .9, t)), sx = .6 - Math.max(0, t - pa) * 1.3 - lerp(0, .8, ss(t0, pa, t));
    placeKid(kx, 0, .6); pose(kid, 'run', t * 16); face(kid, { expr: t > MK('s4:fastest') ? 'shout' : 'happy', talk: talk('K', t), blink: blinkAt(t, .3) });
    sp.root.visible = true; sp.root.position.set(sx, 0, -1.6); sp.root.rotation.y = Math.PI / 2; pose(sp, 'run', t * 15 + 1); face(sp, { expr: t > pa + .2 ? 'surprised' : 'angry', talk: talk('SP', t) });
    showGhosts(t > pa - .4 ? 3 : 0, .45); lightFor(0, 0); camAt(3.2, 1.8, 7.2, .5, 1.3, -.4); },
  highway(t, t0) { const S = SETS.highway; slide(S, (t - t0) * 24); placeKid(.9, 0, 1.2); pose(kid, 'run', t * 20); face(kid, { expr: t > MK('s5:cars') ? 'sad' : 'happy', talk: talk('K', t), blink: blinkAt(t, .3) });
    const ho = MK('s5:honking'), bob = [ho, ho + .32, MK('s5:cars') + .1].reduce((a, h) => a + Math.max(0, 1 - Math.abs(t - h) / .12) * .08, 0);
    S.car.position.set(-2.2 + Math.sin(t * 1.3) * .3, bob, -2.4); dr.root.visible = true; dr.root.position.set(S.car.position.x - .3, .55 + bob, -2.4); dr.root.rotation.y = Math.PI / 2; dr.root.scale.setScalar(.62);
    pose(dr, 'argue', t * 5); face(dr, { expr: 'angry', talk: talk('DR', t) }); dr.J.hipL.rotation.x = dr.J.hipR.rotation.x = -1.5; dr.J.kneeL.rotation.x = dr.J.kneeR.rotation.x = 1.5;
    showGhosts(3, .6); lightFor(0, 0); camAt(4.2, 2.1, 8.4, -.2, 1.3, -.6); },
  smoke(t, t0) { const S = SETS.desert; slide(S, (t - t0) * 32); placeKid(.4, 0, .4); const sm = MK('s6:smoking'), hurt = EV.splats.filter(x => t >= x).length;
    pose(kid, 'run', t * 24); face(kid, { expr: hurt ? 'sad' : 'happy', talk: talk('K', t), blink: blinkAt(t, .3) }); kid.J.head.rotation.z = hurt ? Math.sin(t * 20) * .05 : 0;
    PUFFS.forEach((p, i) => { const age = mod(t * 3 + i / PUFFS.length, 1); p.visible = t > sm; p.position.set(.4 - .4 - age * 4.5, .2 + age * .9, .4 + Math.sin(i * 7) * .2); p.scale.setScalar(.2 + age * .7); p.material.opacity = (1 - age) * .55; });
    SPLATS.forEach((m, i) => { const ts = EV.splats[i]; m.visible = ts !== undefined && t >= ts; });
    BUGS.forEach((b, i) => { const ts = EV.splats[i], a = t - ts; b.visible = a < 0 && a > -.3; if (b.visible) { const k = 1 + a / .3, target = new THREE.Vector3(); SPLATS[i].getWorldPosition(target); b.position.set(lerp(target.x + 6, target.x, k), lerp(target.y + .6, target.y, k), target.z); } });
    showGhosts(3, .45); lightFor(0, 0, 0xfff0d8); camAt(3.6, 2.0, 6.6, .2, 1.4, 0); },
  boom(t, t0) { const S = SETS.street, sb = MK('s7:sound'), sh = MK('s7:shatters') - .2, A = t < sb; slide(S, (Math.min(t, sb) - t0) * 50);
    const kx = A ? 0 : (t - sb) * 80; placeKid(kx, 0, 0); pose(kid, 'run', t * 28); face(kid, { expr: 'shout', blink: false });
    CONE.visible = A; CONE.position.set(kx + .4, 1.3, 0); CONE.material.opacity = .45 * ss(t0 + .4, sb, t); CONE.scale.set(1 + .4 * ss(t0, sb, t), 1, 1 + .4 * ss(t0, sb, t));
    RINGS.forEach((r, i) => { const a = t - sb - i * .12; r.visible = !A && a > 0 && a < 1.2; r.position.set(.5, 1.3, 0); r.scale.setScalar(1 + a * 14); r.material.opacity = Math.max(0, 1 - a / 1.2) * .8; });
    for (const tl of S.strips[0].tiles) tl.children.forEach(h => { if (h.userData.wins) h.userData.wins.forEach(w => w.material = !A && t > sh ? winBroken : winMat); });
    SHARDS.forEach((s, i) => { const a = t - sh; s.visible = !A && a > 0 && a < 1.5; if (s.visible) { const r = rng(i * 7 + 1); s.position.set(-6 + r() * 12 + a * (r() - .5) * 2, 1.6 + r() * 1.4 - a * a * 6 + a * 1.5 * r(), -7.4 + r() * 1.5); s.rotation.set(a * 9 + i, a * 7, i); } });
    n1.root.visible = !A && t > sh - .5; n1.root.position.set(-1.2, 0, -2.6); n1.root.rotation.y = .3; pose(n1, t > sh ? 'argue' : 'stand', t * 5); face(n1, { expr: t > sh ? 'shout' : 'neutral', talk: talk('N1', t) });
    showGhosts(A ? 4 : 0, .55); kid.root.visible = A || kx < 12; lightFor(0, 0); camAt(3.4, 2.0, 7.4, .2, 1.4, -.6); },
  meteor(t, t0) { const S = SETS.dusk, gl = MK('s8:glow'), heat = ss(t0, gl + .2, t); slide(S, (t - t0) * 75); placeKid(.4, 0, .3); pose(kid, 'run', t * 30); face(kid, { expr: 'shout', talk: talk('K', t) });
    FIRE.forEach((f, i) => { f.visible = heat > .01; f.rotation.set(0, 0, Math.PI / 2); f.position.set(.4 - .1 - i * .15, 1.25 + Math.sin(t * 40 + i) * .05, .3); f.scale.set(.9 + i * .25, (3.2 + i * 1.2) * heat * (1 + .08 * Math.sin(t * 50 + i * 2)), .9 + i * .25); f.material.opacity = (.7 - i * .18) * heat; });
    GLOW.visible = true; GLOW.position.set(.4, 1.1, .3); GLOW.intensity = 18 * heat; showGhosts(3, .5); lightFor(0, 0, 0xffa060, 2.2); camAt(3.6, 2.0, 6.8, -.2, 1.4, 0); },
  escape(t, t0, t1) { const fly = MK('s9:fly') - .3, k = ss(fly, fly + 1.6, t), k2 = ss(fly + .6, t1, t);
    scene.background = TX.stars; scene.fog = k > .2 ? null : scene.fog; DOME.visible = true; DOME.material.opacity = 1 - k; DOME.position.copy(cam.position);
    const S = SETS.street2; S.root.visible = k < .98; slide(S, (t - t0) * 80); S.root.position.y = -k * 40;
    const SP_ = SETS.space; SP_.root.visible = k > .02; SP_.earth.position.set(0, lerp(-60, -27, k) - k2 * 2, -18); SP_.earth.rotation.y = t * .05; SP_.earth.scale.setScalar(lerp(1, .75, k2));
    placeKid(.2, lerp(0, 3.0, k) + k2 * 1.0, 0, Math.PI / 2); pose(kid, k > .3 ? 'fly' : 'run', t * 30); face(kid, { expr: k > .3 ? 'happy' : 'shout', talk: talk('K', t) }); kid.root.rotation.z = k > .3 ? .35 * k : 0;
    FIRE.forEach((f, i) => { f.visible = k > .05; f.position.set(.1, lerp(0, 3.0, k) + k2 + .25, 0); f.rotation.set(0, 0, Math.PI + .35 * k); f.scale.set(.35 + i * .12, (1.2 + i * .6) * k, .35 + i * .12); f.material.opacity = (.7 - i * .18) * k; });
    showGhosts(k > .3 ? 0 : 4, .5); lightFor(0, 0, 0xffffff, 2.5); hemi.intensity = lerp(1.25, .6, k); camAt(3.4, lerp(2.0, 3.2, k) + kid.root.position.y, 7.0 + k * 1.5, .2, 1.3 + kid.root.position.y * .9, 0); },
  light(t, t0) { const S = SETS.tunnel, sp_ = MK('s10:speed'), st = 1 + .6 * ss(t0, sp_ + .3, t); S.streaks.forEach(m => { const u = m.userData, z = mod(u.z0 + (t - t0) * (40 + 120 * ss(t0, sp_, t)), 120) - 100;
      m.position.set(Math.cos(u.a) * u.rad, 1.5 + Math.sin(u.a) * u.rad, z); m.scale.z = 4 + 20 * ss(t0, sp_, t); });
    placeKid(0, .6, 0, .25); kid.root.scale.set(1 / Math.sqrt(st), 1 / Math.sqrt(st), st); pose(kid, 'run', t * 34); face(kid, { expr: 'shout', talk: talk('K', t) });
    stopB.visible = true; stopB.position.set(1.4, 3.3, -1); stopB.rotation.set(0, -.4, 0); stopB.userData.hand.rotation.z = -2.3;
    lightFor(0, 0, 0xcfe0ff, 2.2); hemi.intensity = .9; camAt(1.6, 2.0, 6.5, 0, 1.6, -2); },
  outro(t, t0) { const S = SETS.street; slide(S, 0); const tell = MK('s11:tell'); placeKid(-1.0, 0, 0, .5); pose(kid, 'cheer', t * 6, { jump: true }); face(kid, { expr: 'happy', talk: talk('X1', t) });
    x2.root.visible = true; x2.root.position.set(1.1, 0, 0); x2.root.rotation.y = -.5; pose(x2, t < tell ? 'cross' : 'argue', t * 5); face(x2, { expr: t < tell ? 'smug' : 'angry', talk: talk('X2', t) });
    QMARK.visible = t > tell; QMARK.position.set(0, 3.6, -.5); QMARK.scale.setScalar(backOut(clamp((t - tell) / .35))); QMARK.rotation.y = Math.sin(t * 2) * .3;
    lightFor(0, 0); camAt(0, 1.9, 7.4, 0, 1.5, 0); },
};
const SET_OF = { intro: 'street', rule: 'street', jog: 'park', track: 'track', highway: 'highway', smoke: 'desert', boom: 'street', meteor: 'dusk', escape: 'street2', light: 'tunnel', outro: 'street' };
let DOME, PUFFS, SPLATS, BUGS, CONE, RINGS, SHARDS, FIRE, GLOW, QMARK;
const SHAKE = { boom: [.35, .7], launch: [.15, .5], splat: [.05, .12], honk: [.04, .1] };

function draw(t) {
  let i = 0; for (let j = 0; j < EV.scenes.length; j++) if (t >= EV.scenes[j][1]) i = j;
  const [name, t0] = EV.scenes[i], t1 = EV.scenes[i + 1] ? EV.scenes[i + 1][1] : EV.duration;
  for (const k in SETS) SETS[k].root.visible = false; const set = SETS[SET_OF[name]]; set.root.visible = true; set.root.position.y = 0;
  scene.background = set.sky; scene.fog = set.fog ? new THREE.Fog(set.fog[0], set.fog[1], set.fog[2]) : null;
  for (const o of [sp, dr, n1, x2]) o.root.visible = false; for (const o of [DOME, stopA, stopB, CONE, GLOW, QMARK, ...PUFFS, ...SPLATS, ...BUGS, ...RINGS, ...SHARDS, ...FIRE]) o.visible = false;
  kid.root.visible = true; kid.root.rotation.set(0, 0, 0); kid.root.scale.setScalar(1); hemi.intensity = 1.25; HEADS = {};
  SCN[name](t, t0, t1);
  // camera: shake on big hits + a little rumble at speed + a gentle push-in per scene
  let sx = 0, sy = 0; for (const c of EV.cues) { const S_ = SHAKE[c.type]; if (!S_) continue; const a = t - c.t; if (a >= 0 && a < S_[1]) { const r = rng(Math.floor(t * 30) + Math.floor(c.t * 100)); const f = 1 - a / S_[1]; sx += (r() - .5) * 2 * S_[0] * f; sy += (r() - .5) * 2 * S_[0] * f; } }
  if (['highway', 'smoke', 'boom', 'meteor'].includes(name)) { const r = rng(Math.floor(t * 24)); sx += (r() - .5) * .04; sy += (r() - .5) * .04; }
  const push = 1 - .06 * ss(t0, t1, t) - .05 * (1 - ss(t0, t0 + .25, t)); const piv = cam.userData.look || new THREE.Vector3(0, 1.4, 0); const dir = cam.position.clone().sub(piv); cam.position.copy(piv.clone().add(dir.multiplyScalar(push))); cam.position.x += sx; cam.position.y += sy;
  R.render(scene, cam);
  headPos(kid, name === 'outro' ? 'X1' : 'K'); if (sp.root.visible) headPos(sp, 'SP'); if (dr.root.visible) headPos(dr, 'DR'); if (n1.root.visible) headPos(n1, 'N1'); if (x2.root.visible) headPos(x2, 'X2');
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  if (['track', 'highway', 'smoke', 'boom', 'meteor'].includes(name)) speedLines2D(t, name === 'track' ? 10 : 22, name === 'track' ? ss(MK('s4:passed') - .3, MK('s4:passed') + .2, t) * .7 : name === 'boom' && t > MK('s7:sound') ? 0 : 1, name === 'meteor' ? '#ffd08a' : '#ffffff', i * 7);
  { const g = ctx.createLinearGradient(0, 1100, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = g; ctx.fillRect(0, 1100, W, H - 1100); }
  if (name === 'rule') plusOnes(t);
  bubbles(t); banner(t); actionWords(t); captions(t);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, H - 12, W, 12); ctx.fillStyle = YEL; ctx.fillRect(0, H - 12, W * clamp(t / EV.duration), 12);
  const fl = 1 - clamp((t - t0) / .12); if (i > 0 && fl > 0) { ctx.fillStyle = `rgba(255,255,255,${.7 * fl})`; ctx.fillRect(0, 0, W, H); }
  if (name === 'light') { const sp_ = MK('s10:speed'), f = ss(sp_, sp_ + .5, t) * (1 - ss(sp_ + .6, sp_ + 1.6, t)); if (f > 0) { ctx.fillStyle = `rgba(255,255,255,${.85 * f})`; ctx.fillRect(0, 0, W, H); } }
}

async function init() {
  TL = await (await fetch('audio/timeline.json')).json(); EV = await (await fetch('events.json')).json();
  await Promise.all(['900 60px Montserrat', '80px Bangers'].map(f => document.fonts.load(f)));
  kid = makeChar(KID_O); scene.add(kid.root); for (let i = 0; i < 6; i++) { const g = ghostify(makeChar(KID_O), .2 - i * .03); g.root.visible = false; scene.add(g.root); ghosts.push(g); }
  sp = makeChar({ outfit: 'track', suit: '#23a39a', pants: '#1a1a1a', shoe: '#ffd23f', skin: SKINS.dark, hair: '#151010', hairStyle: 'curly', eye: '#3a2a1a', wrinkles: false, bib: '8' });
  dr = makeChar({ outfit: 'suit', suit: '#3a3a44', tie: '#d8262c', skin: SKINS.light, hair: '#7a4a22', hairStyle: 'side', eye: '#4f86c6' });
  n1 = makeChar({ outfit: 'suit', suit: '#1e2a55', tie: '#2f7fd8', skin: SKINS.pale, hair: '#9a9a9a', hairStyle: 'side', eye: '#4f86c6', belly: 1.25, glasses: true });
  x2 = makeChar({ outfit: 'hoodie', suit: '#7b4bc4', pants: '#2b2b33', shoe: '#2b2118', sole: '#f4f4f4', skin: SKINS.light, hair: '#c98a3a', hairStyle: 'short', cap: true, capCol: '#d8262c', capLogo: '#ffffff', eye: '#4f86c6', wrinkles: false });
  scene.add(sp.root, dr.root, n1.root, x2.root);
  SETS.street = streetSet(); SETS.street2 = streetSet(); SETS.park = parkSet(); SETS.track = trackSet(); SETS.highway = highwaySet(); SETS.desert = desertSet(SKY.desert); SETS.dusk = desertSet(SKY.dusk);
  SETS.space = spaceSet(); SETS.tunnel = tunnelSet();
  stopA = stopwatch(scene, [0, 0, 0], .9); stopB = stopwatch(scene, [0, 0, 0], .8);
  PUFFS = puffSet(scene, 14, '#c9c4bb');
  DOME = M_(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ map: SKY.day, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false }), scene, [0, 0, 0], null, null, false); DOME.renderOrder = -1;
  SPLATS = EV.splats.map((_, i) => { const r = rng(i * 17 + 3); return M_(SPH, mat('#9bd13a', .4), kid.H, [(r() - .5) * .4, (r() - .5) * .3 - .05, .42], [.06, .045, .02], null, false); });
  BUGS = EV.splats.map(() => M_(SPH, mat('#2a1a12', .5), scene, [0, 0, 0], [.07, .05, .05], null, false));
  CONE = M_(new THREE.ConeGeometry(1.4, 3.4, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false }), scene, [0, 0, 0], null, [0, 0, -Math.PI / 2], false);
  RINGS = [0, 1, 2, 3].map(() => M_(new THREE.TorusGeometry(1, .06, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }), scene, [0, 0, 0], null, [0, Math.PI / 2, 0], false));
  SHARDS = Array.from({ length: 40 }, () => M_(new THREE.TetrahedronGeometry(.12), mat('#cfe6f3', .1, .2), scene, [0, 0, 0], null, null, false));
  FIRE = [0, 1, 2].map(i => M_(new THREE.ConeGeometry(.9, 1, 24, 1, true), new THREE.MeshBasicMaterial({ color: ['#fff6c0', '#ffb030', '#ff5020'][i], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), scene, [0, 0, 0], null, [0, 0, Math.PI / 2], false));
  FIRE.forEach(f => f.geometry.translate(0, .5, 0));
  GLOW = new THREE.PointLight(0xff9a40, 0, 8, 1.5); scene.add(GLOW);
  QMARK = (() => { const g = G_(scene); const tq = canvasTex(256, 256, (c, w, h) => { c.font = '230px Bangers'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 20; c.strokeStyle = INK; c.strokeText('?', 128, 140); c.fillStyle = YEL; c.fillText('?', 128, 140); });
    M_(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: tq, transparent: true }), g, [0, 0, 0], null, null, false); return g; })();
  buildChunks(); window.DURATION = EV.duration;
  window.renderFrame = async t => { draw(t); };
  const q = new URLSearchParams(location.search); draw(parseFloat(q.get('t') || '0'));
  window.READY = true;
}
init();
