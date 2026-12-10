/* GrokBot Office v2 — isometric cut-away office (reference: "virtual office" style).
   three.js r149 (global THREE). Read-only viewer: no input changes anything. */
(function () {
'use strict';
var Q = new URLSearchParams(location.search);
var STATUS_URL = Q.get('status') || 'status.json';
var POLL_MS = 3 * 60 * 1000;
var FPS = Math.max(10, Math.min(60, +Q.get('fps') || 30));
var STILL = Q.has('still');
var HOUR_OVERRIDE = Q.has('hour') ? +Q.get('hour') : null;

var FALLBACK = {generated_at: null, interval_min: 30, muse: {name: 'パトラ', level: 1}, assets: null, activity: [], bots: [
  {key: 'grokbot', name: 'GrokBot', role: '開発・総合', state: 'working', avatar: {shape: 'blob', color: 'black'}},
  {key: 'keiri', name: '使用量節約経理', role: '経理', state: 'idle', avatar: {shape: 'tablet', color: 'green'}},
  {key: 'shohin', name: '商品探索リサーチ', role: 'リサーチ', state: 'sleeping', avatar: {shape: 'house', color: 'cyan'}},
  {key: 'voice', name: '音声操作PC福祉', role: '福祉・PC操作', state: 'idle', avatar: {shape: 'teardrop', color: 'magenta'}},
  {key: 'mail', name: 'GrokBotメール仕分け事務', role: '事務・メール', state: 'idle', avatar: {shape: 'square', color: 'gray'}},
  {key: 'osiris', name: 'オシリス', role: '金融マネージャー', state: 'working', avatar: {shape: 'sparkle', color: 'red'}},
  {key: 'mimamori', name: 'オシリス見守り', role: '金融オペレーター', state: 'idle', avatar: {shape: 'flower', color: 'orange'}},
  {key: 'nojiru', name: '脳汁ドパドパ開発', role: '開発', state: 'idle', avatar: {shape: 'wedge', color: 'violet'}}]};

var PALETTE = {black: '#2a2f3d', green: '#22c55e', cyan: '#06b6d4', magenta: '#d946ef', gray: '#94a3b8', red: '#ef4444',
  orange: '#f97316', violet: '#8b5cf6', blue: '#3b82f6', yellow: '#eab308', teal: '#14b8a6', pink: '#ec4899', purple: '#a855f7', indigo: '#6366f1'};
var STATE_COL = {working: '#8b7bff', walking: '#4ade80', idle: '#94a3b8', sleeping: '#475569', handoff: '#f472b6'};
var STATE_JP = {working: '作業中', walking: '移動中', idle: '待機', sleeping: '休止中', handoff: '連絡中'};

// ---------- renderer / scene ----------
var canvas = document.getElementById('c');
var stage = document.getElementById('stage');
var renderer = new THREE.WebGLRenderer({canvas: canvas, antialias: true, powerPreference: 'low-power'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
var scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1020);
var camera = new THREE.PerspectiveCamera(30, 1, 1, 200);
var hemi = new THREE.HemisphereLight(0xf4f1ff, 0x3a3346, 0.85);
scene.add(hemi);
var sun = new THREE.DirectionalLight(0xfff3e2, 0.9);
sun.position.set(9, 20, 14); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
var sc = sun.shadow.camera; sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 1; sc.far = 60;
sun.shadow.bias = -0.0008; sun.shadow.radius = 4;
scene.add(sun);
var fill = new THREE.DirectionalLight(0xbfd2ff, 0.25); fill.position.set(-12, 10, 6); scene.add(fill);

function jstHour() {
  if (HOUR_OVERRIDE !== null) return HOUR_OVERRIDE;
  var d = new Date(Date.now() + 9 * 3600e3); return d.getUTCHours() + d.getUTCMinutes() / 60;
}
function timeMode(h) { return h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'evening' : 'night'; }
var MODE_JP = {morning: '🌅 朝', day: '☀ 昼', evening: '🌇 夕方', night: '🌙 夜'};

// ---------- static geometry, merged per material ----------
var MATS = {}, GEOS = {};
function M(key, make) { if (!MATS[key]) MATS[key] = make(); return key; }
function std(color, o) { return new THREE.MeshStandardMaterial(Object.assign({color: color, roughness: 0.6, metalness: 0.05}, o || {})); }
function col(key, color, o) { return M(key, function () { return std(color, o); }); }
function add(mk, geo, x, y, z, ry, sx, sy, sz, rx, rz) {
  var m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
    new THREE.Vector3(sx || 1, sy || 1, sz || 1));
  var g = geo.clone(); g.applyMatrix4(m); if (g.index) g = g.toNonIndexed();
  (GEOS[mk] = GEOS[mk] || []).push(g);
}
var BOX = new THREE.BoxGeometry(1, 1, 1);
var CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
var CYL6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 7);
var SPH = new THREE.IcosahedronGeometry(0.5, 1);
var CONE = new THREE.ConeGeometry(0.5, 1, 7);
function box(mk, w, h, d, x, y, z, ry) { add(mk, BOX, x, y, z, ry, w, h, d); }
function cyl(mk, r, h, x, y, z, seg6) { add(mk, seg6 ? CYL6 : CYL, x, y, z, 0, r * 2, h, r * 2); }
function sph(mk, r, x, y, z, sy) { add(mk, SPH, x, y, z, 0, r * 2, r * 2 * (sy || 1), r * 2); }
function merge(list) {
  var names = ['position', 'normal', 'uv'].filter(function (n) { return list.every(function (g) { return g.attributes[n]; }); });
  var total = 0; list.forEach(function (g) { total += g.attributes.position.count; });
  var out = new THREE.BufferGeometry();
  names.forEach(function (n) {
    var size = list[0].attributes[n].itemSize, arr = new Float32Array(total * size), off = 0;
    list.forEach(function (g) { arr.set(g.attributes[n].array, off); off += g.attributes[n].array.length; });
    out.setAttribute(n, new THREE.BufferAttribute(arr, size));
  });
  return out;
}
function flushStatic() {
  Object.keys(GEOS).forEach(function (k) {
    var mesh = new THREE.Mesh(merge(GEOS[k]), MATS[k]);
    var m = MATS[k];
    mesh.castShadow = !m.transparent && !/^(floor|rug|glow)/.test(k);
    mesh.receiveShadow = !m.transparent;
    scene.add(mesh);
  });
  GEOS = {};
}

// ---------- canvas textures ----------
function tex(w, h, draw) {
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var g = c.getContext('2d'); draw(g, w, h);
  var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  t.userData = {canvas: c, ctx: g}; return t;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
var FONT = '"Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif';

// ---------- room ----------
var RX = 10, RZ = 8, WALL_H = 3.6;
// wooden plank floor
var floorTex = tex(1024, 1024, function (g, w, h) {
  var tones = ['#b98a5e', '#c4956a', '#ad7f55', '#bf9064', '#b48558', '#c99b70'];
  var ph = 64;
  for (var row = 0; row < h / ph; row++) {
    var x = -(row * 173 % 300);
    while (x < w) {
      var len = 260 + ((row * 37 + x) % 5) * 60;
      g.fillStyle = tones[(row * 7 + Math.floor(x / 97)) % tones.length + 0 ] || tones[0];
      g.fillRect(x, row * ph, len, ph);
      g.globalAlpha = 0.08; g.fillStyle = '#000';
      for (var k = 0; k < 6; k++) g.fillRect(x, row * ph + 8 + k * 9 + (x % 5), len, 1.5);
      g.globalAlpha = 0.35; g.fillRect(x, row * ph, 2, ph); g.globalAlpha = 1;
      x += len;
    }
    g.fillStyle = 'rgba(60,35,15,0.45)'; g.fillRect(0, row * ph, w, 2);
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2.5, 2);
MATS.floor = std(0xffffff, {map: floorTex, roughness: 0.55});
box('floor', RX * 2, 0.3, RZ * 2, 0, -0.15, 0);
col('base', 0x1a2033); box('base', RX * 2 + 0.6, 0.5, RZ * 2 + 0.6, 0.2, -0.55, 0.2);
// walls: left (x-) solid dark gray, back (z-) window wall
col('wall', 0x3b4150, {roughness: 0.85});
col('wallEdge', 0x2a2f3b);
box('wall', 0.3, WALL_H, RZ * 2 + 0.3, -RX - 0.15, WALL_H / 2, 0);
box('wallEdge', 0.32, 0.12, RZ * 2 + 0.3, -RX - 0.15, WALL_H + 0.06, 0);
col('frame', 0x262b36, {roughness: 0.5, metalness: 0.3});
box('wall', RX * 2 + 0.3, 0.45, 0.3, 0, 0.225, -RZ - 0.15);
box('frame', RX * 2 + 0.3, 0.25, 0.3, 0, WALL_H - 0.125, -RZ - 0.15);
for (var wx = -RX; wx <= RX + 0.01; wx += 2.5) box('frame', 0.14, WALL_H, 0.3, wx, WALL_H / 2, -RZ - 0.15);
box('frame', RX * 2, 0.07, 0.12, 0, 2.25, -RZ - 0.1);
M('glassWin', function () { return new THREE.MeshPhysicalMaterial({color: 0xcfe6ff, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1, depthWrite: false}); });
box('glassWin', RX * 2, WALL_H - 0.7, 0.04, 0, 0.45 + (WALL_H - 0.7) / 2, -RZ - 0.15);
// sky + city outside the window wall
var skyTex = tex(1024, 256, function () {});
function drawSky(h) {
  var g = skyTex.userData.ctx, w = 1024, H = 256, mode = timeMode(h);
  var top = {morning: '#8fb7e8', day: '#5aa7f0', evening: '#e88a5a', night: '#0d1533'}[mode];
  var bot = {morning: '#f6d6b8', day: '#cfe8ff', evening: '#f7c27a', night: '#273566'}[mode];
  var grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, top); grd.addColorStop(1, bot);
  g.fillStyle = grd; g.fillRect(0, 0, w, H);
  if (mode === 'night') { g.fillStyle = '#fff'; for (var i = 0; i < 60; i++) g.fillRect((i * 97) % w, (i * 53) % 120, 2, 2);
    g.fillStyle = '#f5f0d0'; g.beginPath(); g.arc(800, 50, 18, 0, 7); g.fill(); }
  else { g.fillStyle = mode === 'evening' ? '#ffcf80' : '#fff6d8'; g.beginPath(); g.arc(mode === 'morning' ? 160 : mode === 'day' ? 520 : 860, mode === 'day' ? 45 : 110, 24, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)'; [[120, 70], [420, 100], [700, 60]].forEach(function (c) { g.beginPath(); g.ellipse(c[0], c[1], 60, 14, 0, 0, 7); g.fill(); }); }
  // skyline
  for (var x = 0, k = 0; x < w; k++) {
    var bw = 30 + (k * 37) % 50, bh = 60 + (k * 71) % 110;
    g.fillStyle = mode === 'night' ? '#18203f' : mode === 'evening' ? '#7c5a6b' : '#8aa0c0';
    g.fillRect(x, H - bh, bw, bh);
    g.fillStyle = mode === 'night' ? 'rgba(255,214,120,0.85)' : 'rgba(255,255,255,0.35)';
    for (var yy = H - bh + 8; yy < H - 6; yy += 12) for (var xx = x + 5; xx < x + bw - 6; xx += 9) if ((xx * 7 + yy * 3 + k) % 5 < (mode === 'night' ? 2 : 3)) g.fillRect(xx, yy, 4, 5);
    x += bw + 4;
  }
  var fade = g.createLinearGradient(0, 0, 0, H * 0.45); fade.addColorStop(0, '#0b1020'); fade.addColorStop(1, 'rgba(11,16,32,0)');
  g.fillStyle = fade; g.fillRect(0, 0, w, H * 0.45);
  ['l', 'r'].forEach(function (side) {
    var x0 = side === 'l' ? 0 : w, sf = g.createLinearGradient(x0, 0, side === 'l' ? w * 0.12 : w * 0.88, 0);
    sf.addColorStop(0, '#0b1020'); sf.addColorStop(1, 'rgba(11,16,32,0)'); g.fillStyle = sf; g.fillRect(side === 'l' ? 0 : w * 0.88, 0, w * 0.12, H);
  });
  skyTex.needsUpdate = true;
}
var sky = new THREE.Mesh(new THREE.PlaneGeometry(34, 5.6), new THREE.MeshBasicMaterial({map: skyTex}));
sky.position.set(0, 1.9, -RZ - 3.2); scene.add(sky);
var skyFloor = new THREE.Mesh(new THREE.PlaneGeometry(34, 3.2), new THREE.MeshBasicMaterial({color: 0x23304d}));
skyFloor.rotation.x = -Math.PI / 2; skyFloor.position.set(0, -0.6, -RZ - 1.6); scene.add(skyFloor);

// ---------- furniture (static) ----------
col('white', 0xeef1f6, {roughness: 0.4});
col('dark', 0x232733, {roughness: 0.5, metalness: 0.2});
col('wood', 0x8a5a36, {roughness: 0.6});
col('woodL', 0xc89b6c, {roughness: 0.55});
col('sofa', 0x8f96a3, {roughness: 0.9});
col('sofaD', 0x7a808c, {roughness: 0.9});
col('leaf', 0x3f9e55, {roughness: 0.8});
col('leafD', 0x2f7d45, {roughness: 0.8});
col('pot', 0xe9e2d6, {roughness: 0.7});
col('steel', 0xa9b2bf, {roughness: 0.35, metalness: 0.6});
col('rugG', 0x5f8f5a, {roughness: 1});
col('chairM', 0x2e3442, {roughness: 0.6});
M('glassP', function () { return new THREE.MeshPhysicalMaterial({color: 0xbfe0ff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide}); });
M('glow', function () { return new THREE.MeshBasicMaterial({color: 0x46f08a}); });
M('glowB', function () { return new THREE.MeshBasicMaterial({color: 0x5bc8ff}); });
var BOOKC = [0xe05a4f, 0x4f8be0, 0xf2c14e, 0x5bbf7a, 0x9b6ee0, 0xf08a4b, 0x3fb8c4];
BOOKC.forEach(function (c, i) { col('book' + i, c, {roughness: 0.7}); });

function plant(x, z, s) {
  s = s || 1;
  cyl('pot', 0.28 * s, 0.5 * s, x, 0.25 * s, z);
  sph('leaf', 0.42 * s, x, 0.85 * s, z, 1.2); sph('leafD', 0.3 * s, x + 0.18 * s, 1.15 * s, z - 0.1 * s);
  sph('leaf', 0.25 * s, x - 0.15 * s, 1.3 * s, z + 0.1 * s);
}
function shelfBooks(x, z, len, along, y0, rows, ry) {
  for (var r = 0; r < rows; r++) {
    var y = y0 + r * 0.42, p = -len / 2 + 0.06, k = r * 3;
    while (p < len / 2 - 0.1) {
      var bw = 0.07 + ((k * 13) % 5) * 0.015, bh = 0.24 + ((k * 7) % 4) * 0.03;
      if (along === 'z') box('book' + (k % BOOKC.length), 0.22, bh, bw, x, y + bh / 2, z + p);
      else box('book' + (k % BOOKC.length), bw, bh, 0.22, x + p, y + bh / 2, z);
      p += bw + 0.012; k++; if (k % 9 === 0) p += 0.15;
    }
  }
}
function chair(x, z, ry, mk) {
  mk = mk || 'chairM';
  box(mk, 0.48, 0.08, 0.46, x, 0.46, z, ry);
  var bx = Math.sin(ry) * 0.22, bz = Math.cos(ry) * 0.22;
  box(mk, 0.48, 0.5, 0.07, x + bx, 0.76, z + bz, ry);
  cyl('dark', 0.03, 0.42, x, 0.22, z); cyl('dark', 0.24, 0.03, x, 0.03, z, true);
}

// executive glass office (back-left corner) — the owner's room
var EX0 = -6.2, EZ0 = -4.8;
box('glassP', 0.05, WALL_H - 0.4, RZ + EZ0, EX0, (WALL_H - 0.4) / 2, (-RZ + EZ0) / 2);
box('glassP', RX + EX0, WALL_H - 0.4, 0.05, (-RX + EX0) / 2, (WALL_H - 0.4) / 2, EZ0);
[[EX0, EZ0], [EX0, -RZ], [-RX, EZ0]].forEach(function (p) { box('frame', 0.08, WALL_H - 0.4, 0.08, p[0], (WALL_H - 0.4) / 2, p[1]); });
box('frame', 0.08, 0.06, RZ + EZ0, EX0, WALL_H - 0.4, (-RZ + EZ0) / 2);
box('frame', RX + EX0, 0.06, 0.08, (-RX + EX0) / 2, WALL_H - 0.4, EZ0);
box('wood', 0.4, 2.3, 2.8, -RX + 0.22, 1.15, -6.4);
for (var sy = 0; sy < 5; sy++) box('woodL', 0.42, 0.04, 2.76, -RX + 0.24, 0.1 + sy * 0.42 + 0.3, -6.4);
shelfBooks(-RX + 0.3, -6.4, 2.6, 'z', 0.42, 4);
box('wood', 1.7, 0.07, 0.8, -7.7, 0.76, -6.9); box('dark', 1.5, 0.7, 0.06, -7.7, 0.38, -7.25);
box('dark', 0.9, 0.55, 0.05, -7.7, 1.12, -7.15); box('glowB', 0.82, 0.47, 0.01, -7.7, 1.12, -7.12);
chair(-7.7, -6.1, 0, 'dark');
plant(-6.7, -7.5, 0.9);
cyl('wood', 0.3, 0.05, -8.6, 0.55, -5.6); cyl('dark', 0.04, 0.5, -8.6, 0.27, -5.6);

// kitchen / coffee counter along the left wall
box('dark', 0.85, 0.88, 3.6, -RX + 0.45, 0.44, 2.8);
box('white', 0.95, 0.06, 3.7, -RX + 0.47, 0.91, 2.8);
box('white', 0.45, 0.7, 3.4, -RX + 0.25, 2.55, 2.8);
box('frame', 0.8, 1.95, 0.8, -RX + 0.42, 0.98, 5.05);
box('steel', 0.03, 0.9, 0.03, -RX + 0.84, 1.3, 4.8);
box('dark', 0.36, 0.45, 0.32, -RX + 0.35, 1.17, 1.4); box('glowB', 0.02, 0.06, 0.06, -RX + 0.54, 1.3, 1.4);
cyl('white', 0.07, 0.12, -RX + 0.6, 1.0, 1.75); cyl('white', 0.07, 0.12, -RX + 0.65, 1.0, 1.95);
cyl('woodL', 0.22, 0.08, -RX + 0.45, 0.98, 3.4);
sph('book2', 0.08, -RX + 0.42, 1.06, 3.36); sph('book0', 0.08, -RX + 0.52, 1.06, 3.46); sph('book3', 0.07, -RX + 0.4, 1.05, 3.5);
cyl('steel', 0.1, 0.25, -RX + 0.45, 1.06, 2.4);
[1.9, 3.0, 4.0].forEach(function (z) { cyl('dark', 0.03, 0.7, -8.55, 0.35, z); cyl('wood', 0.2, 0.06, -8.55, 0.72, z); });
// water cooler
cyl('white', 0.2, 0.9, -RX + 0.35, 0.45, 0.3); cyl('glowB', 0.17, 0.4, -RX + 0.35, 1.1, 0.3);
// door + exit sign
box('wood', 0.06, 2.2, 1.1, -RX + 0.02, 1.1, 6.6); box('steel', 0.05, 0.05, 0.2, -RX + 0.07, 1.05, 6.25);
box('glow', 0.03, 0.18, 0.45, -RX + 0.02, 2.45, 6.6);
// meeting table (front-left)
var MT = [-5.4, 4.7];
cyl('white', 1.0, 0.07, MT[0], 0.76, MT[1]); cyl('dark', 0.06, 0.72, MT[0], 0.37, MT[1]); cyl('dark', 0.4, 0.04, MT[0], 0.02, MT[1]);
var MEET = [];
for (var mi = 0; mi < 5; mi++) {
  var ma = mi / 5 * Math.PI * 2 + 0.3, mx = MT[0] + Math.sin(ma) * 1.35, mz = MT[1] + Math.cos(ma) * 1.35;
  chair(mx, mz, ma, 'white'); MEET.push({x: mx, z: mz, sit: true, text: 'ミーティング中'});
}
box('white', 0.5, 0.02, 0.35, MT[0] + 0.2, 0.8, MT[1] - 0.1, 0.4); box('dark', 0.4, 0.02, 0.28, MT[0] - 0.3, 0.8, MT[1] + 0.25, -0.3);
// lounge: green round rug, gray sectional, coffee table
var LG = [1.8, 5.2];
cyl('rugG', 2.5, 0.02, LG[0], 0.012, LG[1]);
box('sofa', 3.6, 0.42, 0.9, LG[0], 0.21, LG[1] - 1.1); box('sofaD', 3.6, 0.55, 0.25, LG[0], 0.55, LG[1] - 1.5);
box('sofa', 0.9, 0.42, 2.2, LG[0] - 1.35, 0.21, LG[1] + 0.25); box('sofaD', 0.25, 0.55, 2.2, LG[0] - 1.75, 0.55, LG[1] + 0.25);
[-1, 0, 1].forEach(function (i) { box('sofaD', 0.95, 0.12, 0.7, LG[0] + i * 1.05 + 0.25, 0.48, LG[1] - 1.05); });
box('book4', 0.4, 0.3, 0.12, LG[0] + 1.2, 0.6, LG[1] - 1.35); box('book1', 0.35, 0.28, 0.12, LG[0] - 0.6, 0.6, LG[1] - 1.35);
box('wood', 1.3, 0.08, 0.75, LG[0] + 0.3, 0.42, LG[1] + 0.2); box('dark', 1.1, 0.38, 0.55, LG[0] + 0.3, 0.19, LG[1] + 0.2);
cyl('white', 0.07, 0.1, LG[0] + 0.1, 0.5, LG[1] + 0.1); box('book6', 0.3, 0.04, 0.22, LG[0] + 0.6, 0.48, LG[1] + 0.3);
var LOUNGE = [
  {x: LG[0] - 0.8, z: LG[1] - 0.85, sit: true, text: 'ラウンジでひと息'},
  {x: LG[0] + 0.3, z: LG[1] - 0.85, sit: true, text: 'ラウンジでひと息'},
  {x: LG[0] + 1.3, z: LG[1] - 0.85, sit: true, text: 'ソファでまったり'},
  {x: LG[0] - 1.25, z: LG[1] + 0.6, sit: true, text: 'ラウンジで雑談中'}];
var SOFA_BED = {x: LG[0] + 1.3, z: LG[1] - 0.85, sit: true, text: 'ソファでぐっすり'};
// whiteboard on an easel (front-right), facing the camera
(function () {
  var x = 8.7, z = 2.2, ry = Math.PI / 4;
  box('steel', 1.9, 1.15, 0.05, x, 1.45, z, ry);
  box('dark', 0.05, 1.0, 0.05, x - 0.55, 0.5, z + 0.55); box('dark', 0.05, 1.0, 0.05, x + 0.55, 0.5, z - 0.55);
})();
// server rack + router (window corner)
box('dark', 0.7, 2.0, 0.7, 9.4, 1.0, -7.45);
for (var li = 0; li < 7; li++) box(li % 3 ? 'glowB' : 'glow', 0.4, 0.03, 0.02, 9.25, 0.4 + li * 0.22, -7.08);
// plants
plant(-9.4, 7.4, 1.1); plant(9.4, 7.4, 1.0); plant(9.4, -3.6, 0.9); plant(-0.6, -7.45, 0.8); plant(-3.3, 2.9, 0.7);
// printer + filing
box('white', 0.7, 0.75, 0.55, -2.6, 0.38, -7.6); box('dark', 0.6, 0.05, 0.4, -2.6, 0.77, -7.55);
box('steel', 0.5, 1.1, 0.55, 3.0, 0.55, -7.6); box('steel', 0.5, 1.1, 0.55, 3.55, 0.55, -7.6);
var WINDOW_SPOT = {x: -1.6, z: -7.2, sit: false, text: '窓の外を眺め中'};
var KITCHEN = [{x: -8.25, z: 1.45, sit: false, text: 'コーヒー休憩中'}, {x: -8.15, z: 2.45, sit: false, text: 'キッチンでおやつ中'},
  {x: -8.5, z: 0.4, sit: false, text: 'ウォーターサーバーで給水中'}];
var BOARD_SPOT = {x: 8.0, z: 2.9, sit: false, text: 'ホワイトボードで整理中'};
flushStatic();

// ---------- wall displays (dynamic textures) ----------
function wallPlane(t, w, h, x, y, z, ry, frameCol) {
  var g = new THREE.Group();
  if (frameCol !== null) {
    var fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.06), std(frameCol || 0x1c1f27, {roughness: 0.4, metalness: 0.5}));
    fr.position.z = -0.04; g.add(fr);
  }
  var p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: t, toneMapped: false}));
  g.add(p); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g;
}
// KPI frame: bitFlyer total assets
var kpiTex = tex(768, 432, function () {});
var ASSETS = null;
function drawKpi() {
  var g = kpiTex.userData.ctx, w = 768, h = 432;
  var grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#101828'); grd.addColorStop(1, '#162238');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = '#8ea0c8'; g.font = '600 34px ' + FONT; g.fillText('bitFlyer 総資産', 40, 70);
  g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(w - 60, 58, 14, 0, 7); g.fill();
  var a = ASSETS;
  if (a && typeof a.jpy === 'number') {
    g.fillStyle = '#4ade80'; g.font = '800 120px ' + FONT;
    g.fillText('¥' + a.jpy.toLocaleString('ja-JP'), 40, 215);
    g.fillStyle = '#cdd6f4'; g.font = '600 36px ' + FONT; g.fillText('現在 ' + a.pct.toFixed(1) + '%', 40, 290);
  } else if (a && typeof a.pct === 'number') {
    // public / phone view (no amount): two lines  「現在」 / 「○○.○%」, auto-fit so "100.0%" stays inside with margin
    var maxW = w - 40 - 48;
    g.fillStyle = '#cdd6f4'; g.font = '700 66px ' + FONT;
    g.fillText('現在', 40, 150);
    var txt = a.pct.toFixed(1) + '%', size = 124;
    do { g.font = '800 ' + size + 'px ' + FONT; if (g.measureText(txt).width <= maxW) break; size -= 4; } while (size > 60);
    g.fillStyle = '#4ade80';
    g.fillText(txt, 40, 286);
  } else {
    g.fillStyle = '#6b7aa0'; g.font = '700 70px ' + FONT; g.fillText('— 集計待ち —', 40, 210);
  }
  if (a && typeof a.pct === 'number') {
    rr(g, 40, 320, w - 80, 26, 13); g.fillStyle = '#26324d'; g.fill();
    rr(g, 40, 320, Math.max(26, (w - 80) * Math.min(1, a.pct / 100)), 26, 13); g.fillStyle = '#4ade80'; g.fill();
  }
  g.fillStyle = '#6b7aa0'; g.font = '500 26px ' + FONT;
  g.fillText(a && a.at ? '更新 ' + String(a.at).replace(/^\d{4}-/, '').replace(' JST', '') : 'オシリス班 金融', 40, 395);
  kpiTex.needsUpdate = true;
}
drawKpi();
wallPlane(kpiTex, 3.0, 1.69, -RX + 0.06, 2.05, -2.4, Math.PI / 2, 0xb08a3e);
// clock
var clockTex = tex(256, 256, function () {});
function drawClock() {
  var g = clockTex.userData.ctx, d = new Date(Date.now() + 9 * 3600e3), hh = d.getUTCHours() % 12, mm = d.getUTCMinutes();
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#f7f7f2'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill();
  g.lineWidth = 10; g.strokeStyle = '#222'; g.stroke();
  for (var i = 0; i < 12; i++) { var a = i / 12 * Math.PI * 2; g.fillStyle = '#333'; g.fillRect(128 + Math.sin(a) * 96 - 3, 128 - Math.cos(a) * 96 - 3, 6, 6); }
  function hand(a, l, w) { g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); }
  g.strokeStyle = '#222'; hand((hh + mm / 60) / 12 * Math.PI * 2, 58, 9); hand(mm / 60 * Math.PI * 2, 88, 6);
  clockTex.needsUpdate = true;
}
drawClock();
var clockMesh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({map: clockTex, transparent: true}));
clockMesh.position.set(-RX + 0.05, 2.6, -0.2); clockMesh.rotation.y = Math.PI / 2; scene.add(clockMesh);
// whiteboard text
var wbTex = tex(512, 310, function (g, w, h) {
  g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1f2937'; g.font = '700 34px ' + FONT; g.fillText('今週の予定', 24, 50);
  var items = [['#ef4444', '金融 監視・改善'], ['#3b82f6', 'オフィス壁紙 v2'], ['#22c55e', '使用量の節約チェック'], ['#a855f7', 'ガチャ演出の追加']];
  g.font = '500 26px ' + FONT;
  items.forEach(function (it, i) { g.fillStyle = it[0]; g.fillRect(28, 82 + i * 52, 16, 16); g.fillStyle = '#334155'; g.fillText(it[1], 56, 98 + i * 52); });
  g.strokeStyle = '#ef4444'; g.lineWidth = 4; g.beginPath(); g.arc(440, 110, 34, 0, 7); g.stroke();
  g.fillStyle = '#ef4444'; g.font = '700 22px ' + FONT; g.fillText('目標!', 412, 118);
});
var wb = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.07), new THREE.MeshBasicMaterial({map: wbTex}));
wb.position.set(8.7 + Math.sin(Math.PI / 4) * 0.03, 1.45, 2.2 + Math.cos(Math.PI / 4) * 0.03); wb.rotation.y = Math.PI / 4; scene.add(wb);

// ---------- avatars (round ● icons in the Grok Bot style) ----------
function hexMix(a, b, t) {
  var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  var r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t), gg = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t), bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return '#' + ((1 << 24) + (r << 16) + (gg << 8) + bl).toString(16).slice(1);
}
function avatarColor(b) { var c = (b.avatar && b.avatar.color) || ''; return PALETTE[c] || (c.charAt(0) === '#' ? c : PALETTE.teal); }
function shapePath(g, shape, cx, cy, s) {
  g.beginPath();
  switch (shape) {
    case 'tablet': rr(g, cx - s * 0.7, cy - s * 0.95, s * 1.4, s * 1.9, s * 0.35); break;
    case 'square': rr(g, cx - s * 0.9, cy - s * 0.9, s * 1.8, s * 1.8, s * 0.3); break;
    case 'house': g.moveTo(cx, cy - s); g.lineTo(cx + s * 0.95, cy - s * 0.15); g.lineTo(cx + s * 0.8, cy + s * 0.9); g.lineTo(cx - s * 0.8, cy + s * 0.9); g.lineTo(cx - s * 0.95, cy - s * 0.15); g.closePath(); break;
    case 'teardrop': g.moveTo(cx, cy - s * 1.05); g.bezierCurveTo(cx + s * 0.4, cy - s * 0.5, cx + s * 0.95, cy - s * 0.1, cx + s * 0.95, cy + s * 0.25); g.arc(cx, cy + s * 0.25, s * 0.95, 0, Math.PI); g.bezierCurveTo(cx - s * 0.95, cy - s * 0.1, cx - s * 0.4, cy - s * 0.5, cx, cy - s * 1.05); break;
    case 'sparkle': for (var i = 0; i < 8; i++) { var a = i / 8 * Math.PI * 2, r = i % 2 ? s * 0.5 : s * 1.05; g[i ? 'lineTo' : 'moveTo'](cx + Math.sin(a) * r, cy - Math.cos(a) * r); } g.closePath(); break;
    case 'flower': for (var j = 0; j < 5; j++) { var b = j / 5 * Math.PI * 2; g.moveTo(cx + Math.sin(b) * s * 0.5 + s * 0.48, cy - Math.cos(b) * s * 0.5); g.arc(cx + Math.sin(b) * s * 0.5, cy - Math.cos(b) * s * 0.5, s * 0.48, 0, 7); } g.moveTo(cx + s * 0.6, cy); g.arc(cx, cy, s * 0.6, 0, 7); break;
    case 'wedge': g.moveTo(cx - s * 0.9, cy - s * 0.8); g.lineTo(cx + s * 0.95, cy - s * 0.2); g.lineTo(cx + s * 0.4, cy + s * 0.95); g.lineTo(cx - s * 0.8, cy + s * 0.7); g.closePath(); break;
    case 'heart': g.moveTo(cx, cy + s * 0.9); g.bezierCurveTo(cx - s * 1.3, cy, cx - s * 0.8, cy - s * 1.1, cx, cy - s * 0.4); g.bezierCurveTo(cx + s * 0.8, cy - s * 1.1, cx + s * 1.3, cy, cx, cy + s * 0.9); break;
    default: // blob
      for (var k = 0; k <= 24; k++) { var c = k / 24 * Math.PI * 2, rb = s * (0.92 + 0.08 * Math.sin(c * 3 + 0.6)); g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(c) * rb * 1.05, cy + Math.sin(c) * rb * 0.95); }
      g.closePath();
  }
}
function drawIcon(g, S, shape, color, sleepy) {
  g.clearRect(0, 0, S, S);
  var bg = color === PALETTE.black ? '#bfeee6' : hexMix(color, '#ffffff', 0.78);
  g.fillStyle = bg; g.beginPath(); g.arc(S / 2, S / 2, S * 0.47, 0, 7); g.fill();
  g.lineWidth = S * 0.04; g.strokeStyle = '#ffffff'; g.stroke();
  g.fillStyle = color; shapePath(g, shape, S / 2, S / 2 + S * 0.02, S * 0.3); g.fill();
  var ey = S / 2 + S * 0.0, ex = S * 0.1;
  [-1, 1].forEach(function (d) {
    if (sleepy) { g.strokeStyle = '#fff'; g.lineWidth = S * 0.03; g.beginPath(); g.arc(S / 2 + d * ex, ey, S * 0.045, 0.2, Math.PI - 0.2); g.stroke(); return; }
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(S / 2 + d * ex, ey, S * 0.055, S * 0.075, 0, 0, 7); g.fill();
    g.fillStyle = '#1b1e28'; g.beginPath(); g.ellipse(S / 2 + d * ex + S * 0.012, ey + S * 0.012, S * 0.03, S * 0.042, 0, 0, 7); g.fill();
  });
}
function iconURL(shape, color) { var c = document.createElement('canvas'); c.width = c.height = 96; drawIcon(c.getContext('2d'), 96, shape, color); return c.toDataURL(); }

// ---------- zones (rugs with neon borders) by job ----------
var LAYOUT = {
  grokbot: {x: -3.6, z: -5.6, w: 3.6, d: 2.6, label: 'DEVELOPMENT AND TOOLS'},
  nojiru: {x: 0.6, z: -5.6, w: 3.6, d: 2.6, label: 'GACHA DEVELOPMENT'},
  osiris: {x: 5.6, z: -5.6, w: 5.6, d: 2.6, label: 'OSIRIS FINANCE TEAM', team: ['osiris', 'mimamori']},
  keiri: {x: -5.6, z: -1.0, w: 3.4, d: 2.4, label: 'ACCOUNTING AND USAGE'},
  mail: {x: -1.6, z: -1.0, w: 3.4, d: 2.4, label: 'MAIL AND ADMIN'},
  voice: {x: 2.4, z: -1.0, w: 3.4, d: 2.4, label: 'WELFARE AND PC CONTROL'},
  shohin: {x: 6.4, z: -1.0, w: 3.4, d: 2.4, label: 'RESEARCH AND SHOPPING'}
};
var EXTRA = [{x: 6.8, z: 4.1, w: 3.0, d: 2.2}, {x: 6.8, z: 6.6, w: 3.0, d: 2.0}];
var zoneMeshes = {}, desks = {};
function zoneTex(w, d, color, label) {
  var W = 512, H = Math.round(512 * d / w);
  return tex(W, H, function (g) {
    rr(g, 6, 6, W - 12, H - 12, 18); g.fillStyle = '#1a1f30'; g.fill();
    g.save(); g.shadowColor = color; g.shadowBlur = 16; g.lineWidth = 6; g.strokeStyle = color; rr(g, 12, 12, W - 24, H - 24, 14); g.stroke(); g.restore();
    g.fillStyle = color; g.font = '800 ' + Math.round(W / 17) + 'px ' + FONT; g.textAlign = 'center';
    g.fillText(label, W / 2, H - 28, W - 60);
  });
}
function makeZone(id, z, color, label) {
  var t = zoneTex(z.w, z.d, color, label);
  var m = new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.d), new THREE.MeshStandardMaterial({map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.95}));
  m.rotation.x = -Math.PI / 2; m.position.set(z.x, 0.015, z.z); m.receiveShadow = true; scene.add(m);
  zoneMeshes[id] = m; return m;
}
var deskTopM = std(0xe9e4dc, {roughness: 0.45}), deskLegM = std(0x2a2f3b, {roughness: 0.4, metalness: 0.4}), monM = std(0x15171d, {roughness: 0.4});
var DESK_TOP = new THREE.BoxGeometry(1.7, 0.06, 0.75), LEG = new THREE.BoxGeometry(0.05, 0.72, 0.6), MON = new THREE.BoxGeometry(0.62, 0.4, 0.04);
var SCREEN = new THREE.PlaneGeometry(0.56, 0.34);
function screenTex() { return tex(256, 160, function (g) { g.fillStyle = '#0d1220'; g.fillRect(0, 0, 256, 160); }); }
function makeDesk(x, z, accent) {
  var gp = new THREE.Group(); gp.position.set(x, 0, z);
  var top = new THREE.Mesh(DESK_TOP, deskTopM); top.position.y = 0.75; gp.add(top);
  [-0.8, 0.8].forEach(function (lx) { var l = new THREE.Mesh(LEG, deskLegM); l.position.set(lx, 0.36, 0); gp.add(l); });
  var screens = [];
  [-0.33, 0.33].forEach(function (mx, i) {
    var mon = new THREE.Mesh(MON, monM); mon.position.set(mx, 1.12, -0.24); mon.rotation.y = -i * 0.12 + 0.06; gp.add(mon);
    var st = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.05), deskLegM); st.position.set(mx, 0.9, -0.26); gp.add(st);
    var t = screenTex(); var sm = new THREE.Mesh(SCREEN, new THREE.MeshBasicMaterial({map: t, toneMapped: false}));
    sm.position.set(mx, 1.12, -0.215); sm.rotation.y = mon.rotation.y; gp.add(sm); screens.push(t);
  });
  var kb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.15), monM); kb.position.set(0, 0.79, 0.12); gp.add(kb);
  var mug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10), std(accent)); mug.position.set(0.65, 0.83, 0.1); gp.add(mug);
  // chair
  var seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.46), std(0x2e3442)); seat.position.set(0, 0.46, 0.72); gp.add(seat);
  var back = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.07), std(0x2e3442)); back.position.set(0, 0.78, 0.97); gp.add(back);
  var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), deskLegM); pole.position.set(0, 0.22, 0.72); gp.add(pole);
  gp.traverse(function (o) { if (o.isMesh && o.material !== undefined && !o.material.map) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(gp);
  return {group: gp, screens: screens, seat: {x: x, z: z + 0.62}, mode: '', frame: 0};
}
// screens: code / idle / off / chart / chat
var CODE_COL = ['#7dd3fc', '#c4b5fd', '#86efac', '#fda4af', '#fde68a'];
function drawScreen(t, kind, f, accent) {
  var g = t.userData.ctx;
  g.fillStyle = kind === 'off' ? '#05060a' : '#0d1220'; g.fillRect(0, 0, 256, 160);
  if (kind === 'off') { t.needsUpdate = true; return; }
  if (kind === 'idle') {
    var grd = g.createLinearGradient(0, 0, 256, 160); grd.addColorStop(0, hexMix(accent, '#0d1220', 0.55)); grd.addColorStop(1, '#0d1220');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 160);
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = '600 26px ' + FONT; g.textAlign = 'center'; g.fillText('☕ 休憩中', 128, 92); g.textAlign = 'left';
  } else if (kind === 'chart') {
    g.strokeStyle = '#26324d'; g.lineWidth = 1; for (var y = 20; y < 160; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    for (var i = 0; i < 22; i++) {
      var v = Math.sin((i + f) * 0.55) * 22 + Math.sin((i + f) * 0.21) * 18, o = 80 - v, c = 80 - Math.sin((i + f + 1) * 0.55) * 22 - Math.sin((i + f + 1) * 0.21) * 18;
      g.fillStyle = c < o ? '#22c55e' : '#ef4444'; g.fillRect(8 + i * 11, Math.min(o, c), 7, Math.max(3, Math.abs(c - o))); g.fillRect(11 + i * 11, Math.min(o, c) - 6, 1, Math.abs(c - o) + 12);
    }
    if (STOPPED) { g.fillStyle = 'rgba(200,0,0,0.75)'; g.fillRect(0, 56, 256, 48); g.fillStyle = '#fff'; g.font = '800 34px ' + FONT; g.textAlign = 'center'; g.fillText('STOP', 128, 92); g.textAlign = 'left'; }
  } else if (kind === 'chat') {
    g.fillStyle = '#1e2740'; g.fillRect(0, 0, 256, 26); g.fillStyle = '#ffb3d1'; g.font = '600 16px ' + FONT; g.fillText('♥ パトラ ⇄ オシリス', 10, 19);
    for (var k = 0; k < 4; k++) {
      var left = (k + Math.floor(f / 3)) % 2 === 0; g.fillStyle = left ? '#ff6fae' : '#4f8be0';
      rr(g, left ? 10 : 96, 36 + k * 30, 150, 22, 10); g.fill();
    }
  } else {
    g.font = '15px monospace';
    for (var r = 0; r < 9; r++) {
      var n = (r + f) * 7919 % 97;
      g.fillStyle = CODE_COL[n % 5]; g.fillRect(10 + (n % 4) * 14, 12 + r * 16, 40 + (n * 13) % 150, 7);
    }
    g.fillStyle = '#e5e7eb'; g.fillRect(10 + ((f * 5) % 180), 12 + 8 * 16, 8, 9);
  }
  t.needsUpdate = true;
}
var STOPPED = false;

// ---------- characters ----------
var CAPS = new THREE.CapsuleGeometry(0.2, 0.3, 4, 10);
var SHADOW_TEX = tex(64, 64, function (g) { var r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(0,0,0,0.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
function labelTex() { return tex(512, 96, function () {}); }
function drawLabel(t, name, dot) {
  var g = t.userData.ctx; g.clearRect(0, 0, 512, 96);
  g.font = '600 40px ' + FONT; var tw = Math.min(430, g.measureText(name).width), W = tw + 80, x0 = (512 - W) / 2;
  rr(g, x0, 14, W, 64, 32); g.fillStyle = 'rgba(14,19,34,0.88)'; g.fill();
  g.fillStyle = dot; g.beginPath(); g.arc(x0 + 34, 46, 11, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.fillText(name, x0 + 56, 60, 430); t.needsUpdate = true;
}
function zzzTex() { return tex(128, 128, function (g) { g.fillStyle = '#c7d2fe'; g.font = '800 44px ' + FONT; g.fillText('z', 20, 110); g.font = '800 58px ' + FONT; g.fillText('Z', 56, 70); }); }
var ZZZ = zzzTex(), PHONE = tex(128, 128, function (g) { g.font = '84px sans-serif'; g.fillText('📞', 14, 100); });
var agents = {};
function makeAgent(b) {
  var color = avatarColor(b), shape = (b.avatar && b.avatar.shape) || 'blob';
  var g = new THREE.Group();
  var body = new THREE.Mesh(CAPS, std(color, {roughness: 0.5})); body.position.y = 0.4; body.castShadow = true; g.add(body);
  var shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({map: SHADOW_TEX, transparent: true, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; g.add(shadow);
  var iconT = tex(128, 128, function (gg) { drawIcon(gg, 128, shape, color); });
  var head = new THREE.Sprite(new THREE.SpriteMaterial({map: iconT})); head.scale.set(1.0, 1.0, 1); head.position.y = 1.1; g.add(head);
  var lt = labelTex();
  var label = new THREE.Sprite(new THREE.SpriteMaterial({map: lt, depthTest: false, transparent: true})); label.scale.set(2.9, 0.54, 1); label.position.y = 1.72; label.renderOrder = 10; g.add(label);
  var zzz = new THREE.Sprite(new THREE.SpriteMaterial({map: ZZZ, transparent: true, depthTest: false})); zzz.scale.set(0.5, 0.5, 1); zzz.position.set(0.45, 1.45, 0); zzz.visible = false; zzz.renderOrder = 11; g.add(zzz);
  var ph = new THREE.Sprite(new THREE.SpriteMaterial({map: PHONE, transparent: true, depthTest: false})); ph.scale.set(0.45, 0.45, 1); ph.position.set(-0.45, 1.4, 0); ph.visible = false; ph.renderOrder = 11; g.add(ph);
  scene.add(g);
  var a = {key: b.key, b: b, color: color, shape: shape, g: g, body: body, head: head, iconT: iconT, label: label, lt: lt, zzz: zzz, phone: ph,
    pos: new THREE.Vector3(), path: [], mode: 'new', spot: null, until: 0, sit: false, text: '', dotState: '', sleepyIcon: false, phase: Math.random() * 6};
  agents[b.key] = a;
  return a;
}

// ---------- layout assignment ----------
var SPOTS = [].concat(KITCHEN, LOUNGE, MEET, [WINDOW_SPOT, BOARD_SPOT]);
var layoutSig = '', freeDesks = 0, STATUS = FALLBACK;
function neon(c) { return c === PALETTE.black ? '#5eead4' : hexMix(c, '#ffffff', 0.15); }
function clearLayout() {
  Object.keys(zoneMeshes).forEach(function (k) { scene.remove(zoneMeshes[k]); }); zoneMeshes = {};
  Object.keys(desks).forEach(function (k) { scene.remove(desks[k].group); }); desks = {};
}
function buildLayout(bots) {
  var byKey = {}; bots.forEach(function (b) { byKey[b.key] = b; });
  var sig = bots.map(function (b) { return b.key + ':' + (b.avatar && b.avatar.color) + ':' + (b.zone || ''); }).join('|');
  if (sig === layoutSig) return; layoutSig = sig;
  clearLayout(); freeDesks = 0;
  var placed = {};
  Object.keys(LAYOUT).forEach(function (k) {
    var z = LAYOUT[k];
    if (z.team) {
      var present = z.team.filter(function (t) { return byKey[t]; });
      if (!present.length) { makeZone(k, z, '#4b5563', 'FREE DESK'); freeDesks++; return; }
      makeZone(k, z, '#ff6b6b', (byKey[k] && byKey[k].zone) || z.label);
      z.team.forEach(function (t, i) {
        if (!byKey[t]) return;
        desks[t] = makeDesk(z.x + (i ? 1.35 : -1.35), z.z - 0.35, avatarColor(byKey[t])); placed[t] = true;
      });
      return;
    }
    if (placed[k]) return;
    var b = byKey[k];
    if (!b) { makeZone(k, z, '#4b5563', 'FREE DESK'); freeDesks++; return; }
    makeZone(k, z, neon(avatarColor(b)), b.zone || z.label);
    desks[k] = makeDesk(z.x, z.z - 0.35, avatarColor(b)); placed[k] = true;
  });
  var ei = 0;
  bots.forEach(function (b) {
    if (placed[b.key]) return;
    var z = EXTRA[ei++]; if (!z) return;
    makeZone('x' + ei, z, neon(avatarColor(b)), (b.zone || b.role || 'NEW DESK').toUpperCase());
    desks[b.key] = makeDesk(z.x, z.z - 0.3, avatarColor(b)); placed[b.key] = true;
  });
  for (; ei < EXTRA.length; ei++) { makeZone('x' + (ei + 1), EXTRA[ei], '#4b5563', 'FREE DESK'); freeDesks++; }
  Object.keys(desks).forEach(function (k) { desks[k].mode = ''; });
  renderer.shadowMap.needsUpdate = true;
}

// ---------- movement ----------
var AISLES = [-3.25, 1.75], GAPS = [-8.6, -3.6, 0.4, 4.4, 8.6];
function nearest(arr, v) { return arr.reduce(function (p, c) { return Math.abs(c - v) < Math.abs(p - v) ? c : p; }); }
function route(from, to) {
  var pts = [], a = nearest(AISLES, from.z), b = nearest(AISLES, to.z);
  if (Math.abs(from.x - to.x) < 1.4 && Math.abs(from.z - to.z) < 1.4) return [new THREE.Vector3(to.x, 0, to.z)];
  pts.push([from.x, a]);
  if (a !== b) { var gx = nearest(GAPS, (from.x + to.x) / 2); pts.push([gx, a]); pts.push([gx, b]); }
  pts.push([to.x, b]); pts.push([to.x, to.z]);
  return pts.map(function (p) { return new THREE.Vector3(p[0], 0, p[1]); });
}
function seatSpot(a, working) {
  var d = desks[a.key]; if (!d) return LOUNGE[0];
  return {x: d.seat.x, z: d.seat.z, sit: true, desk: true, text: working ? 'デスクで作業中' : 'デスクでひと休み'};
}
function freeSpot(a, idx) {
  var free = SPOTS.filter(function (s) { return !s.owner || s.owner === a; });
  if (!free.length) return seatSpot(a, false);
  return free[(idx !== undefined ? idx : Math.floor(Math.random() * free.length)) % free.length];
}
function setGoal(a, s) {
  if (a.goal === s) return;
  if (a.goal && a.goal.owner === a) a.goal.owner = null;
  a.goal = s; if (!s.desk && s !== SOFA_BED) s.owner = a;
  if (STILL || a.mode === 'new') { a.pos.set(s.x, 0, s.z); a.path = []; }
  else a.path = route(a.pos, s);
  a.mode = 'go';
}
var stillIdx = 0;
function decide(a, now) {
  var st = a.b.state;
  if (a.handoff) return;
  if (st === 'sleeping') { setGoal(a, (a.key === 'shohin' || !desks[a.key]) ? SOFA_BED : seatSpot(a, false)); return; }
  if (st === 'working') {
    if (!a.goal || !a.goal.desk) setGoal(a, seatSpot(a, true)); else a.goal.text = 'デスクで作業中';
    return;
  }
  // idle: wander between kitchen, lounge, meeting table, window, own desk
  if (!a.goal || a.goal === SOFA_BED || (now > a.until && !a.path.length)) {
    a.until = now + (STILL ? 1e12 : 12000 + Math.random() * 16000);
    if (STILL) setGoal(a, freeSpot(a, [4, 0, 6, 12, 3][stillIdx++ % 5]));
    else setGoal(a, Math.random() < 0.25 ? seatSpot(a, false) : freeSpot(a));
  }
}
var tmpV = new THREE.Vector3();
function step(a, now, dt, t) {
  decide(a, now);
  var walking = a.path.length > 0;
  if (walking) {
    var tgt = a.path[0]; tmpV.subVectors(tgt, a.pos); var dist = tmpV.length(), sp = 1.6 * dt;
    if (dist <= sp) { a.pos.copy(tgt); a.path.shift(); } else a.pos.addScaledVector(tmpV, sp / dist);
    if (!a.path.length && a.handoff && a.handoff.phase === 'go') { a.handoff.phase = 'wait'; a.handoff.until = now + 2200; }
  }
  if (a.handoff && a.handoff.phase === 'wait' && now > a.handoff.until) {
    var m = agents.mimamori; if (m) flyLetter(a.g.position.clone().setY(1.6), m, null, 0.9, 'オシリス', '見守りに引き継ぎ');
    a.handoff = null; a.goal = null; a.until = 0;
  }
  var g = a.goal || {};
  var sitting = !walking && g.sit, sleeping = a.b.state === 'sleeping' && !walking && !a.handoff;
  var typing = !walking && a.b.state === 'working' && g.desk;
  a.g.position.copy(a.pos);
  var by = sitting ? 0.68 : 0.42, hy = sitting ? 1.38 : 1.15;
  if (walking) { var bob = Math.abs(Math.sin(t * 9 + a.phase)) * 0.07; by += bob; hy += bob; }
  if (typing) { var tb = Math.sin(t * 15 + a.phase) * 0.012; hy += tb; }
  if (sleeping) { hy -= 0.1; }
  a.body.position.y = by; a.head.position.y = hy; a.label.position.y = hy + 0.8;
  a.head.material.rotation = sleeping ? 0.45 : walking ? Math.sin(t * 9 + a.phase) * 0.08 : 0;
  a.zzz.visible = sleeping; if (sleeping) { a.zzz.position.y = hy + 0.35 + Math.sin(t * 1.5 + a.phase) * 0.08; a.zzz.material.opacity = 0.65 + 0.35 * Math.sin(t * 2 + a.phase); }
  if (sleeping !== a.sleepyIcon) { a.sleepyIcon = sleeping; drawIcon(a.iconT.userData.ctx, 128, a.shape, a.color, sleeping); a.iconT.needsUpdate = true; }
  var ds = a.handoff ? 'handoff' : walking ? 'walking' : a.b.state;
  if (ds !== a.dotState) { a.dotState = ds; drawLabel(a.lt, a.b.name, STATE_COL[ds]); }
  a.text = a.handoff ? '見守りへ連絡を届け中' : walking ? '移動中' : sleeping ? (g === SOFA_BED ? 'ソファでぐっすり' : 'デスクでうとうと') : (g.text || '');
  if (a.key === 'osiris' && !walking && a.b.state === 'working' && g.desk) a.text = 'パトラとやり取り中';
  if (a.key === 'mimamori' && !walking && g.desk && a.b.note) a.text = cleanWording(a.b.note);
  a.phone.visible = !!(ringing && ringing.a === a && now < ringing.until);
  if (walking && !STILL && window.OfficeAudio && OfficeAudio.ok() && now - (a.lastStep || 0) > 380) { a.lastStep = now; OfficeAudio.sfx('step', Math.max(-1, Math.min(1, a.pos.x / 10))); }
}

// ---------- Muse / パトラ outside the window ----------
var PATRA_POS = new THREE.Vector3(6.4, 1.7, -RZ - 1.4);
var patra = makeAgent({key: '_patra', name: '♥ パトラ（Muse）', avatar: {shape: 'heart', color: 'pink'}, state: 'idle'});
delete agents._patra;
patra.body.material = std(0xff6fae, {emissive: 0xff6fae, emissiveIntensity: 0.25});
patra.pos.copy(PATRA_POS); patra.g.position.copy(PATRA_POS);
drawLabel(patra.lt, '♥ パトラ（Muse）', '#ff6fae');
var halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 32), new THREE.MeshBasicMaterial({color: 0xffb3d1, transparent: true, opacity: 0.8, side: THREE.DoubleSide}));
halo.rotation.x = -Math.PI / 2; halo.position.y = 1.62; patra.g.add(halo);
patra.g.remove(patra.g.children[1]);

var ENV_TEX = tex(128, 96, function (g) { rr(g, 8, 12, 112, 72, 10); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#ff6fae'; g.lineWidth = 5; g.stroke();
  g.beginPath(); g.moveTo(12, 18); g.lineTo(64, 56); g.lineTo(116, 18); g.stroke(); g.fillStyle = '#ff3d8b'; g.font = '30px sans-serif'; g.fillText('♥', 52, 80); });
var letters = [];
function flyLetter(from, toAgent, then, dur, who, text) {
  var s = new THREE.Sprite(new THREE.SpriteMaterial({map: ENV_TEX, depthTest: false, transparent: true})); s.scale.set(0.5, 0.38, 1); s.renderOrder = 12; scene.add(s);
  letters.push({s: s, from: from.clone(), to: toAgent, t: 0, dur: dur || 3.2, then: then, who: who, text: text});
}
function sendLetter() {
  var o = agents.osiris; if (!o) return;
  flyLetter(PATRA_POS.clone().setY(1.9), o, function () {
    pushLocal('パトラ', 'からオシリスに連絡');
    if (window.OfficeAudio) OfficeAudio.chime(0.4);
    var m = agents.mimamori;
    if (m && o.b.state !== 'sleeping' && !STILL) {
      o.handoff = {phase: 'go'}; if (o.goal && o.goal.owner === o) o.goal.owner = null; o.goal = {};
      o.path = route(o.pos, {x: m.pos.x - 0.75, z: m.pos.z + 0.5}); if (!o.path.length) { o.handoff.phase = 'wait'; o.handoff.until = performance.now() + 1500; }
    } else if (m) flyLetter(o.g.position.clone().setY(1.6), m, null, 1.0, 'オシリス', '見守りに引き継ぎ');
  });
}
function tickLetters(dt) {
  for (var i = letters.length - 1; i >= 0; i--) {
    var L = letters[i]; if (!STILL) L.t += dt / L.dur;
    var to = L.to.g.position.clone().setY(1.7), k = Math.min(1, L.t);
    L.s.position.lerpVectors(L.from, to, k); L.s.position.y += Math.sin(k * Math.PI) * 1.6;
    if (L.t >= 1) { scene.remove(L.s); letters.splice(i, 1); if (L.who) pushLocal(L.who, L.text); if (L.then) L.then(); }
  }
}

// ---------- phone rings ----------
var ringing = null;
function startRing() {
  var ks = Object.keys(agents).filter(function (k) { return agents[k].b.state !== 'sleeping'; });
  if (!ks.length) return;
  var a = agents[ks[Math.floor(Math.random() * ks.length)]];
  ringing = {a: a, until: performance.now() + 4200};
  if (window.OfficeAudio) OfficeAudio.ring(Math.max(-1, Math.min(1, a.pos.x / 10)));
}

// ---------- side panel / HUD ----------
var localEv = [];
var FEED_MAX = 10, FEED_MAX_AGE_MS = 3 * 3600e3;   // rolling feed: newest FEED_MAX entries within the last 3 h
var LEGACY_WORDS = {'自動売買中': '運用中'};
function cleanWording(s) { s = String(s == null ? '' : s); Object.keys(LEGACY_WORDS).forEach(function (k) { s = s.split(k).join(LEGACY_WORDS[k]); }); return s; }
function hhmm(d) { d = new Date(d.getTime() + 9 * 3600e3); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
function pushLocal(who, text) {
  var now = Date.now();
  // the letter animation repeats every minute or so; keep only the latest of each animation line
  localEv = localEv.filter(function (e) { return !(e.who === who && e.text === text); });
  localEv.push({t: hhmm(new Date(now)), ts: now, who: who, text: text, local: true});
  if (localEv.length > 4) localEv.shift();
  renderFeed();
}
// server lines only carry HH:MM (legacy) -> assume today JST, or yesterday if that would be in the future
function serverTs(e) {
  if (e.ts) { var p = Date.parse(e.ts); if (!isNaN(p)) return p; }
  var m = /^(\d{1,2}):(\d{2})$/.exec(String(e.t || '')); if (!m) return null;
  var now = Date.now(), j = new Date(now + 9 * 3600e3);
  var d = Date.UTC(j.getUTCFullYear(), j.getUTCMonth(), j.getUTCDate(), +m[1], +m[2]) - 9 * 3600e3;
  if (d > now + 5 * 60e3) d -= 86400e3;
  return d;
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
function renderFeed() {
  var now = Date.now();
  var list = (STATUS.activity || []).map(function (e) { return {t: e.t, ts: serverTs(e), who: e.who, text: cleanWording(e.text)}; }).concat(localEv);
  list = list.filter(function (e) { return e.ts == null || now - e.ts <= FEED_MAX_AGE_MS; });
  list.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });   // oldest -> newest, regardless of source
  var dd = [];
  list.forEach(function (e) { var p = dd[dd.length - 1]; if (!(p && p.who === e.who && p.text === e.text)) dd.push(e); });
  list = dd.slice(-FEED_MAX).reverse();
  document.getElementById('feedList').innerHTML = list.length ? list.map(function (e) {
    return '<div class="ev"><span class="t">' + esc(e.t) + '</span><span><span class="w">' + esc(e.who) + '</span> ' + esc(e.text) + '</span></div>';
  }).join('') : '<div class="ev">まだ動きはありません</div>';
}
// ---------- owner usage + team order ----------
var MAIN = 'grokbot', LOCAL_ORDER_KEY = 'office.teamOrder.v1';
var WD = ['日', '月', '火', '水', '木', '金', '土'];
function usageText(u) {
  if (!u || typeof u.percent !== 'number') return '使用量 —｜リセット —';
  var chk = u.checked ? Date.parse(u.checked) : NaN;
  if (!isNaN(chk) && Date.now() - chk > 24 * 3600e3) return '使用量 —｜リセット —';
  var r = '—';
  if (u.reset) {
    var d = new Date(u.reset);
    if (!isNaN(d.getTime())) {
      var j = new Date(d.getTime() + 9 * 3600e3);
      r = (j.getUTCMonth() + 1) + '/' + j.getUTCDate() + '(' + WD[j.getUTCDay()] + ') ' + j.getUTCHours() + ':' + ('0' + j.getUTCMinutes()).slice(-2);
    }
  }
  var p = Math.round(u.percent * 10) / 10;
  return '使用量 ' + p.toFixed(1) + '%｜リセット ' + r;
}
function parseOrderTxt(txt) {
  var byName = {}; (STATUS.bots || []).forEach(function (b) { byName[b.name] = b.key; byName[b.key] = b.key; });
  return String(txt).replace(/^\uFEFF/, '').split(/\r?\n/).map(function (l) { return l.replace(/#.*$/, '').trim(); })
    .filter(function (l) { return l; }).map(function (l) { return byName[l]; }).filter(function (k) { return k; });
}
var pcOrder = null;
function loadPcOrder() {
  fetch('order.txt?t=' + Date.now(), {cache: 'no-store'}).then(function (r) { return r.ok ? r.text() : ''; })
    .then(function (t) { var o = t ? parseOrderTxt(t) : null; var sig = JSON.stringify(o); if (sig !== JSON.stringify(pcOrder)) { pcOrder = o && o.length ? o : null; renderTeam(); } })
    .catch(function () {});
}
function localOrder() { try { var v = JSON.parse(localStorage.getItem(LOCAL_ORDER_KEY) || 'null'); return Array.isArray(v) ? v : null; } catch (e) { return null; } }
function saveLocalOrder(o) { try { if (o) localStorage.setItem(LOCAL_ORDER_KEY, JSON.stringify(o)); else localStorage.removeItem(LOCAL_ORDER_KEY); } catch (e) {} }
function orderedBots() {
  var bots = (STATUS.bots || []).slice(), pref = localOrder() || pcOrder || STATUS.order || [], rank = {};
  pref.forEach(function (k, i) { if (!(k in rank)) rank[k] = i; });
  bots.sort(function (a, b) {
    if (a.key === MAIN) return -1; if (b.key === MAIN) return 1;
    var ra = a.key in rank ? rank[a.key] : 1e6, rb = b.key in rank ? rank[b.key] : 1e6;
    return ra - rb;
  });
  return bots;
}
var NO_INPUT_VIEW = Q.has('wallpaper'); // PC wallpaper: no reorder controls
function moveBot(key, dir) {
  var list = orderedBots().map(function (b) { return b.key; });
  var i = list.indexOf(key), j = i + dir;
  if (key === MAIN || i < 1 || j < 1 || j >= list.length) return;
  var t = list[i]; list[i] = list[j]; list[j] = t;
  saveLocalOrder(list); renderTeam();
}
function dragReorder(fromKey, toKey) {
  if (fromKey === MAIN || toKey === MAIN || fromKey === toKey) return;
  var list = orderedBots().map(function (b) { return b.key; });
  var i = list.indexOf(fromKey); list.splice(i, 1);
  list.splice(list.indexOf(toKey), 0, fromKey);
  saveLocalOrder(list); renderTeam();
}
var teamRows = {};
function renderTeam() {
  var bots = orderedBots();
  document.getElementById('teamTitle').textContent = 'Team ' + bots.length;
  var html = bots.map(function (b) {
    var c = avatarColor(b);
    var movable = !NO_INPUT_VIEW && b.key !== MAIN;
    return '<div class="member' + (b.key === MAIN ? ' fixed' : '') + '" id="m_' + esc(b.key) + '" data-key="' + esc(b.key) + '"' + (movable ? ' draggable="true"' : '') + '><img alt="" src="' + iconURL((b.avatar && b.avatar.shape) || 'blob', c) + '">' +
      '<div class="info"><div class="nm">' + esc(b.name) + '<span class="rl">' + esc(b.role || '') + '</span></div><div class="act"></div></div>' +
      '<div class="st"><span class="dot"></span><span class="sl"></span></div>' +
      (NO_INPUT_VIEW ? '' : '<div class="mv"><button data-mv="-1" title="上へ">▲</button><button data-mv="1" title="下へ">▼</button></div>') + '</div>';
  }).join('');
  document.getElementById('teamList').innerHTML = html;
  teamRows = {};
  var list = document.getElementById('teamList');
  bots.forEach(function (b, idx) {
    var el = document.getElementById('m_' + b.key);
    if (!el) return;
    teamRows[b.key] = {act: el.querySelector('.act'), dot: el.querySelector('.dot'), sl: el.querySelector('.sl')};
    el.querySelectorAll('.mv button').forEach(function (btn) {
      var dir = +btn.getAttribute('data-mv');
      btn.disabled = b.key === MAIN || (dir < 0 && idx <= 1) || (dir > 0 && idx === bots.length - 1);
      btn.addEventListener('click', function (e) { e.stopPropagation(); moveBot(b.key, dir); });
    });
    if (!NO_INPUT_VIEW && b.key !== MAIN) {
      el.addEventListener('dragstart', function (e) { dragKey = b.key; el.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', b.key); e.dataTransfer.effectAllowed = 'move'; } catch (x) {} });
      el.addEventListener('dragend', function () { dragKey = null; list.querySelectorAll('.dragging,.dropt').forEach(function (x) { x.classList.remove('dragging', 'dropt'); }); });
      el.addEventListener('dragover', function (e) { if (dragKey) { e.preventDefault(); el.classList.add('dropt'); } });
      el.addEventListener('dragleave', function () { el.classList.remove('dropt'); });
      el.addEventListener('drop', function (e) { e.preventDefault(); if (dragKey) dragReorder(dragKey, b.key); });
    }
  });
  var rb = document.getElementById('ordReset'); rb.hidden = NO_INPUT_VIEW || !localOrder();
}
var dragKey = null;
document.getElementById('ordReset').addEventListener('click', function () { saveLocalOrder(null); renderTeam(); });
function updatePanel() {
  var c = {working: 0, idle: 0, sleeping: 0};
  Object.keys(agents).forEach(function (k) {
    var a = agents[k], r = teamRows[k]; c[a.b.state] = (c[a.b.state] || 0) + 1;
    if (!r) return;
    var ds = a.dotState || a.b.state;
    if (r.act.textContent !== a.text) r.act.textContent = a.text;
    r.dot.style.background = STATE_COL[ds]; if (r.sl.textContent !== STATE_JP[ds]) r.sl.textContent = STATE_JP[ds];
  });
  var chips = [['#8b7bff', '作業中', c.working], ['#94a3b8', '待機', c.idle], ['#475569', '休止', c.sleeping], ['#4ade80', '空きデスク', freeDesks]];
  if (STATUS.assets && typeof STATUS.assets.pct === 'number') chips.push(['#f2c14e', '総資産', '現在 ' + STATUS.assets.pct.toFixed(1) + '%']);
  var h = chips.map(function (x) { return '<span class="chip"><span class="dot" style="background:' + x[0] + '"></span>' + x[1] + ' <b>' + x[2] + '</b></span>'; }).join('');
  var el = document.getElementById('chips'); if (el.innerHTML !== h) el.innerHTML = h;
  var mode = MODE_JP[timeMode(jstHour())] + ' · ' + hhmm(new Date()) + ' JST';
  var mc = document.getElementById('modeChip'); if (mc.textContent !== mode) mc.textContent = mode;
}
document.getElementById('legend').innerHTML = ['working', 'walking', 'idle', 'sleeping', 'handoff'].map(function (k) {
  return '<span><span class="dot" style="background:' + STATE_COL[k] + '"></span>' + STATE_JP[k] + '</span>'; }).join('');

// ---------- status ----------
function applyStatus(st, ok) {
  if (!st || !st.bots) return;
  STATUS = st;
  buildLayout(st.bots);
  var keep = {};
  st.bots.forEach(function (b) {
    keep[b.key] = true;
    var a = agents[b.key];
    if (a && (a.color !== avatarColor(b) || a.shape !== ((b.avatar && b.avatar.shape) || 'blob'))) { scene.remove(a.g); delete agents[b.key]; a = null; }
    if (!a) { a = makeAgent(b); a.pos.set(-8.6, 0, 6.6); }
    if (a.b.state !== b.state) { a.until = 0; if (a.goal && a.goal.owner === a) a.goal.owner = null; a.goal = null; }
    a.b = b; a.dotState = '';
    if (b.key === 'mimamori') STOPPED = /停止中/.test(b.note || '');
    if (b.key === 'osiris' && b.note) STOPPED = STOPPED || /停止中/.test(b.note);
  });
  Object.keys(agents).forEach(function (k) { if (!keep[k]) { var a = agents[k]; if (a.goal && a.goal.owner === a) a.goal.owner = null; scene.remove(a.g); delete agents[k]; } });
  ASSETS = st.assets || null; drawKpi();
  renderTeam(); renderFeed(); updatePanel();
  document.getElementById('usage').textContent = usageText(st.usage);
  document.getElementById('upd').textContent = st.generated_at ? '更新 ' + hhmm(new Date(st.generated_at)) : 'オフライン表示';
  document.getElementById('feedNote').textContent = (st.interval_min || 30) + '分ごと同期';
}
var firstLoad = true;
function poll() {
  fetch(STATUS_URL + (STATUS_URL.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), {cache: 'no-store'})
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (j) { applyStatus(j, true); })
    .catch(function () { if (firstLoad) applyStatus(FALLBACK, false); })
    .then(function () { firstLoad = false; });
}
poll(); setInterval(poll, POLL_MS);

// ---------- camera / resize ----------
var camDist = 30, portrait = false, TARGET = new THREE.Vector3(0.2, 0, 0.6);
function resize() {
  var w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  portrait = h > w * 1.05;
  camera.fov = 30; camera.updateProjectionMatrix();
  var tanV = Math.tan(camera.fov * Math.PI / 360), halfW = portrait ? 12.6 : 13.6, halfH = 10.2;
  camDist = Math.max(halfW / (tanV * camera.aspect), halfH / tanV);
  TARGET.set(portrait ? 0.4 : 0.2, portrait ? 0.4 : 0, portrait ? 0.8 : 0.6);
}
window.addEventListener('resize', resize); resize();

// ---------- time of day lighting ----------
var lastMode = '', lastMin = -1;
var lamp1 = new THREE.PointLight(0xffc98a, 0, 16, 1.6); lamp1.position.set(-4, 3.2, 0); scene.add(lamp1);
var lamp2 = new THREE.PointLight(0xffc98a, 0, 16, 1.6); lamp2.position.set(4, 3.2, 2); scene.add(lamp2);
function applyTime() {
  var h = jstHour(), mode = timeMode(h);
  if (mode === lastMode) return; lastMode = mode; drawSky(h);
  var L = {morning: [0.85, 0.85, 0xffe2c4, 0], day: [0.95, 0.95, 0xfff6e8, 0], evening: [0.7, 0.6, 0xffb27a, 0.4], night: [0.45, 0.35, 0x9fb4ff, 0.9]}[mode];
  hemi.intensity = L[0]; sun.intensity = L[1]; sun.color.set(L[2]); lamp1.intensity = lamp2.intensity = L[3];
  renderer.shadowMap.needsUpdate = true;
}

// ---------- animation ----------
var lastFrame = 0, t0 = performance.now(), prev = performance.now(), lastScreen = 0, lastPanel = 0, frameNo = 0;
var nextLetter = performance.now() + 5000, nextRing = performance.now() + 25000 + Math.random() * 40000, nextType = 0;
function animate(now) {
  requestAnimationFrame(animate);
  if (document.hidden) { prev = now; return; }
  if (now - lastFrame < 1000 / FPS - 2) return;
  lastFrame = now; frameNo++;
  var dt = Math.min(0.1, (now - prev) / 1000); prev = now;
  var t = STILL ? 3.3 : (now - t0) / 1000;
  applyTime();
  var ang = Math.PI / 4 + (STILL ? 0 : Math.sin(t * 0.04) * 0.05), el = 0.68;
  camera.position.set(TARGET.x + Math.sin(ang) * Math.cos(el) * camDist, TARGET.y + Math.sin(el) * camDist, TARGET.z + Math.cos(ang) * Math.cos(el) * camDist);
  camera.lookAt(TARGET);
  Object.keys(agents).forEach(function (k) { step(agents[k], now, dt, t); });
  patra.g.position.y = PATRA_POS.y + Math.sin(t * 1.3) * 0.12; halo.rotation.z = t * 0.6;
  tickLetters(dt);
  if (now - lastScreen > 500) {
    lastScreen = now;
    Object.keys(desks).forEach(function (k) {
      var d = desks[k], a = agents[k]; if (!a) return;
      var working = a.b.state === 'working', kind = a.b.state === 'sleeping' ? 'off' : working ? 'code' : 'idle';
      var kinds = k === 'mimamori' ? ['chart', 'chart'] : k === 'osiris' ? ['chat', working ? 'code' : kind] : [kind, kind === 'code' ? 'code' : kind];
      var key = kinds.join(',') + (STOPPED ? 's' : '');
      var live = kinds.some(function (x) { return x === 'code' || x === 'chart' || x === 'chat'; });
      if (key !== d.mode || live) { d.mode = key; d.frame++; d.screens.forEach(function (s, i) { drawScreen(s, kinds[i], d.frame + i * 5, a.color); }); }
    });
    var mn = Math.floor(Date.now() / 60000); if (mn !== lastMin) { lastMin = mn; drawClock(); }
  }
  if (now - lastPanel > 1000) { lastPanel = now; updatePanel(); }
  if (!STILL) {
    var lvl = (STATUS.muse && STATUS.muse.level) || 0;
    if (now >= nextLetter) { sendLetter(); nextLetter = now + (lvl >= 2 ? 25000 : lvl === 1 ? 60000 : 150000) * (0.7 + Math.random() * 0.6); }
    if (now >= nextRing) { startRing(); nextRing = now + 30000 + Math.random() * 45000; }
    if (window.OfficeAudio && OfficeAudio.ok() && now >= nextType) {
      var ws = Object.keys(agents).filter(function (k) { return agents[k].b.state === 'working' && agents[k].goal && agents[k].goal.desk && !agents[k].path.length; });
      var who = ws.length ? agents[ws[Math.floor(Math.random() * ws.length)]] : null;
      OfficeAudio.typeBurst(Math.max(-1, Math.min(1, (who ? who.pos.x : (Math.random() * 2 - 1) * 6) / 10)), who ? 0.22 : 0.09);
      nextType = now + (ws.length ? 2600 / Math.sqrt(ws.length) : 5200) * (0.5 + Math.random());
    }
  } else if (!letters.length && agents.osiris && frameNo === 2) { sendLetter(); letters[0] && (letters[0].t = 0.55); }
  if (frameNo % 3 === 0 || STILL) renderer.shadowMap.needsUpdate = true;
  if (!STILL && window.OfficeAudio && OfficeAudio.tick) OfficeAudio.tick();
  renderer.render(scene, camera);
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) lastFrame = 0; });
if (window.OfficeAudio) {
  OfficeAudio.scene(function () {
    var walking = Object.keys(agents).filter(function (k) { return agents[k].path && agents[k].path.length; });
    var printer = Object.keys(agents).some(function (k) { return agents[k].b.state === 'working'; });
    var kitchen = Object.keys(agents).some(function (k) { var a = agents[k]; return a.goal && !a.path.length && KITCHEN.indexOf(a.goal) >= 0; });
    return {walking: walking.length > 0, walkPan: walking.length ? Math.max(-1, Math.min(1, agents[walking[0]].pos.x / 10)) : 0, printer: printer, kitchen: kitchen};
  });
  OfficeAudio.init();
}
loadPcOrder(); setInterval(loadPcOrder, 3 * 60 * 1000);
requestAnimationFrame(animate);
window.__office = {agents: agents, applyStatus: applyStatus};
})();
