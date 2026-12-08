/* GrokBot Office — 3D wallpaper page. three.js r149 (global THREE). */
(function () {
'use strict';
var Q = new URLSearchParams(location.search);
var STATUS_URL = Q.get('status') || 'status.json';
var POLL_MS = 3 * 60 * 1000;
var FPS = Math.max(10, Math.min(60, +Q.get('fps') || 30));
var STILL = Q.has('still');           // screenshot / reduced motion
var MUTE = Q.has('mute');

var FALLBACK = {generated_at: null, interval_min: 30, muse: {name: 'パトラ', level: 1}, bots: [
  {key: 'grokbot', name: 'GrokBot', color: '#4a5bd8', state: 'working'},
  {key: 'keiri', name: '使用量節約経理', color: '#3fbf7f', state: 'idle'},
  {key: 'shohin', name: '商品探索リサーチ', color: '#27c3d6', state: 'idle'},
  {key: 'taisoseikei', name: '体組成計記録ヘルスケア', color: '#e05bb5', state: 'idle'},
  {key: 'voice', name: '音声操作PC福祉', color: '#c86ad8', state: 'idle'},
  {key: 'mail', name: 'GrokBotメール仕分け事務', color: '#8a93a6', state: 'idle'},
  {key: 'osiris', name: 'オシリス', color: '#e0473f', state: 'working'},
  {key: 'mimamori', name: 'オシリス見守り', color: '#f08a24', state: 'idle'},
  {key: 'nojiru', name: '脳汁ドパドパ開発', color: '#8b5cf6', state: 'idle'}]};

// ---------- renderer / scene ----------
var canvas = document.getElementById('c');
var renderer = new THREE.WebGLRenderer({canvas: canvas, antialias: true, alpha: false, powerPreference: 'low-power'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.outputEncoding = THREE.sRGBEncoding;
var scene = new THREE.Scene();
var camera = new THREE.PerspectiveCamera(34, 1, 0.5, 200);
var hemi = new THREE.HemisphereLight(0xffffff, 0xb9c7e6, 0.95);
scene.add(hemi);
var sun = new THREE.DirectionalLight(0xffffff, 0.75);
sun.position.set(-8, 18, 10);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xffffff, 0.15));

function mat(color, opts) {
  var m = new THREE.MeshStandardMaterial(Object.assign({color: color, roughness: 0.45, metalness: 0.05}, opts || {}));
  return m;
}
function glass(color, op) { return mat(color, {transparent: true, opacity: op, roughness: 0.1, metalness: 0.2, depthWrite: false}); }

// sky / day-night background
function jstHour() { var d = new Date(Date.now() + 9 * 3600e3); return d.getUTCHours() + d.getUTCMinutes() / 60; }
function skyColors(h) {
  if (h >= 6 && h < 16) return [0xdcecff, 0xf7fbff, 1.0];
  if (h >= 16 && h < 18.5) return [0xffd9c2, 0xfff1e6, 0.85];
  if (h >= 4.5 && h < 6) return [0xcfd6f2, 0xf3e8f2, 0.75];
  return [0x1d2647, 0x3a4677, 0.55];
}

// floor (glassy tiles)
var ROOM_W = 18, ROOM_D = 16;
var floor = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.3, ROOM_D), mat(0xe6eef9, {roughness: 0.25, metalness: 0.15}));
floor.position.y = -0.15; scene.add(floor);
var grid = new THREE.GridHelper(ROOM_W, 18, 0xc9d6ee, 0xdde6f5);
grid.scale.z = ROOM_D / ROOM_W; grid.position.y = 0.01; scene.add(grid);
var outside = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mat(0xcfe0f5, {roughness: 1}));
outside.rotation.x = -Math.PI / 2; outside.position.y = -0.32; scene.add(outside);

// glass walls (back + left + right); front open for the camera
function wall(w, h, x, z, ry) {
  var g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass(0xbfe3ff, 0.16));
  g.material.side = THREE.DoubleSide; g.position.set(x, h / 2, z); g.rotation.y = ry || 0; scene.add(g);
  var e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, 0.02)),
    new THREE.LineBasicMaterial({color: 0x9fc4ea, transparent: true, opacity: 0.7}));
  e.position.copy(g.position); e.rotation.y = g.rotation.y; scene.add(e);
  for (var i = 1; i < Math.floor(w / 3.6); i++) { // mullions
    var m = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.06), glass(0xa9cdf0, 0.5));
    var off = -w / 2 + i * w / Math.floor(w / 3.6);
    m.position.set(x + Math.cos(ry || 0) * off, h / 2, z - Math.sin(ry || 0) * off); scene.add(m);
  }
}
wall(ROOM_W, 3.2, 0, -ROOM_D / 2, 0);
wall(ROOM_D, 3.2, -ROOM_W / 2, 0, Math.PI / 2);

// plants & shelf for coziness
function plant(x, z) {
  var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.45, 12), mat(0xf4f4f4));
  pot.position.set(x, 0.22, z); scene.add(pot);
  var leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), mat(0x6cc58a, {flatShading: true}));
  leaf.position.set(x, 0.85, z); leaf.scale.y = 1.25; scene.add(leaf);
}
plant(-8.2, -7.2); plant(8.2, -7.2); plant(-8.2, 7.2); plant(-2.8, -7.4);
var cooler = new THREE.Group();
var cb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.6), mat(0xf7f9fc)); cb.position.y = 0.55; cooler.add(cb);
var cw = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.55, 14), glass(0x8fd0ff, 0.55)); cw.position.y = 1.38; cooler.add(cw);
cooler.position.set(-8.3, 0, -2.4); scene.add(cooler);
var decor = (typeof window.buildOfficeDecor === 'function') ? window.buildOfficeDecor(scene) : null;


// ---------- textures ----------
function makeCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// shared "code" screen (animated at a low rate)
var codeCv = makeCanvas(128, 80), codeG = codeCv.getContext('2d'), codeTex = new THREE.CanvasTexture(codeCv);
var codeLines = [];
for (var i = 0; i < 12; i++) codeLines.push([Math.random() * 30, 20 + Math.random() * 80, Math.random()]);
function drawCode(t) {
  codeG.fillStyle = '#10213f'; codeG.fillRect(0, 0, 128, 80);
  var shift = Math.floor(t * 2) % 12;
  for (var i = 0; i < 9; i++) {
    var L = codeLines[(i + shift) % 12];
    codeG.fillStyle = L[2] > 0.66 ? '#7fe0ff' : (L[2] > 0.33 ? '#ffd37a' : '#a7f3b7');
    codeG.fillRect(6 + L[0] * 0.6, 6 + i * 8, L[1], 4);
  }
  codeTex.needsUpdate = true;
}
// chart screen for オシリス
var chartCv = makeCanvas(128, 80), chartG = chartCv.getContext('2d'), chartTex = new THREE.CanvasTexture(chartCv);
var candles = []; var px = 40;
for (i = 0; i < 18; i++) { var o = px; px += (Math.random() - 0.48) * 8; candles.push([o, px]); }
var tradingStopped = false;
function drawChart(t) {
  chartG.fillStyle = '#0d1a2e'; chartG.fillRect(0, 0, 128, 80);
  if (Math.random() < 0.3) { var last = candles[candles.length - 1][1]; candles.shift(); candles.push([last, last + (Math.random() - 0.48) * 8]); }
  var mn = 1e9, mx = -1e9; candles.forEach(function (c) { mn = Math.min(mn, c[0], c[1]); mx = Math.max(mx, c[0], c[1]); });
  candles.forEach(function (c, i) {
    var y0 = 70 - (c[0] - mn) / (mx - mn + 1e-6) * 60, y1 = 70 - (c[1] - mn) / (mx - mn + 1e-6) * 60;
    chartG.fillStyle = c[1] >= c[0] ? '#4ade80' : '#f87171';
    chartG.fillRect(6 + i * 6.6, Math.min(y0, y1), 4, Math.max(2, Math.abs(y1 - y0)));
  });
  if (tradingStopped) { chartG.fillStyle = 'rgba(0,0,0,.45)'; chartG.fillRect(0, 0, 128, 80); chartG.fillStyle = '#ffb4b4'; chartG.font = 'bold 18px sans-serif'; chartG.fillText('STOP', 40, 46); }
  chartTex.needsUpdate = true;
}
drawCode(0); drawChart(0);

function tagTexture(name, state, color, note) {
  var cv = makeCanvas(512, 128), g = cv.getContext('2d');
  g.clearRect(0, 0, 512, 128);
  roundRect(g, 6, 10, 500, 100, 40);
  g.fillStyle = state === 'sleeping' ? 'rgba(90,100,130,.55)' : 'rgba(255,255,255,.82)'; g.fill();
  g.lineWidth = 6; g.strokeStyle = color; g.stroke();
  var label = state === 'working' ? '⌨ 作業中' : (state === 'sleeping' ? '💤 休止中' : '☕ 待機中');
  if (note) label += ' · ' + note;
  g.fillStyle = state === 'sleeping' ? '#eef' : '#24304d';
  var fs = name.length > 9 ? 34 : 40;
  g.font = 'bold ' + fs + 'px "Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif';
  g.textAlign = 'center'; g.fillText(name, 256, 58);
  g.font = '26px "Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif';
  g.fillStyle = state === 'working' ? '#1f8a4c' : (state === 'sleeping' ? '#cfd6ff' : '#6b7690');
  g.fillText(label, 256, 94);
  var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
}
function textSprite(text, color, size) {
  var cv = makeCanvas(128, 128), g = cv.getContext('2d');
  g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, 64, 68);
  var s = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false}));
  s.scale.set(size, size, 1); return s;
}
function blobShadow() {
  var cv = makeCanvas(64, 64), g = cv.getContext('2d');
  var gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(60,80,130,.35)'); gr.addColorStop(1, 'rgba(60,80,130,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  var m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false}));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; return m;
}
function envelopeTexture() {
  var cv = makeCanvas(128, 96), g = cv.getContext('2d');
  roundRect(g, 8, 14, 112, 72, 10); g.fillStyle = '#ffe3ef'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#ff5fa2'; g.stroke();
  g.beginPath(); g.moveTo(10, 18); g.lineTo(64, 58); g.lineTo(118, 18); g.stroke();
  g.fillStyle = '#ff3d8b'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText('♥', 64, 80);
  return new THREE.CanvasTexture(cv);
}
var ENV_TEX = envelopeTexture();

// ---------- characters ----------
var bodyGeo = new THREE.CapsuleGeometry(0.34, 0.5, 4, 10);
var headGeo = new THREE.SphereGeometry(0.36, 18, 14);
var armGeo = new THREE.CapsuleGeometry(0.09, 0.38, 3, 6);
var eyeGeo = new THREE.SphereGeometry(0.05, 8, 6);
var black = mat(0x1d2233), skin = mat(0xfff1e6);

function makeCharacter(color) {
  var c = new THREE.Group();
  var bm = mat(color, {roughness: 0.35, metalness: 0.05, transparent: true, opacity: 0.92});
  var body = new THREE.Mesh(bodyGeo, bm); body.position.y = 0.78; c.add(body);
  var headPivot = new THREE.Group(); headPivot.position.y = 1.32; c.add(headPivot);
  var head = new THREE.Mesh(headGeo, skin); head.position.y = 0.2; headPivot.add(head);
  var hair = new THREE.Mesh(new THREE.SphereGeometry(0.375, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), bm);
  hair.position.y = 0.26; hair.rotation.x = 0.38; headPivot.add(hair);
  var eyes = [];
  [-0.12, 0.12].forEach(function (x) { var e = new THREE.Mesh(eyeGeo, black); e.position.set(x, 0.2, 0.33); headPivot.add(e); eyes.push(e); });
  var arms = [];
  [-0.42, 0.42].forEach(function (x) {
    var p = new THREE.Group(); p.position.set(x, 1.08, 0); c.add(p);
    var a = new THREE.Mesh(armGeo, bm); a.position.y = -0.25; p.add(a); arms.push(p);
  });
  var sh = blobShadow(); sh.scale.set(1.3, 1.3, 1); c.add(sh);
  return {group: c, body: body, headPivot: headPivot, eyes: eyes, arms: arms, mat: bm};
}

// desk with monitor, chair, phone
var deskTopMat = glass(0xa9d4ff, 0.78);
var legMat = mat(0xb9c6dc, {metalness: 0.5, roughness: 0.3});
function makeDesk() {
  var d = new THREE.Group();
  var top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.0), deskTopMat); top.position.y = 0.95; d.add(top);
  [[-0.88, -0.42], [0.88, -0.42], [-0.88, 0.42], [0.88, 0.42]].forEach(function (p) {
    var l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), legMat); l.position.set(p[0], 0.47, p[1]); d.add(l);
  });
  var mon = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.62, 0.03), glass(0x9fc4ea, 0.25)); mon.position.set(0, 1.42, -0.3); d.add(mon);
  var stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.06), legMat); stand.position.set(0, 1.12, -0.33); d.add(stand);
  var screenMat = new THREE.MeshBasicMaterial({color: 0x334466, transparent: true, opacity: 0.82, side: THREE.DoubleSide});
  var screen = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.54), screenMat); screen.position.set(0, 1.42, -0.25); d.add(screen);
  var kb = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.2), mat(0xf2f5fa)); kb.position.set(0, 1.0, 0.05); d.add(kb);
  var phone = new THREE.Group();
  var pb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.2), mat(0xf7f7fa)); phone.add(pb);
  var ph = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), mat(0x3b4256)); ph.position.set(0, 0.07, -0.03); phone.add(ph);
  phone.position.set(0.72, 1.03, -0.15); d.add(phone);
  var mug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.15, 10), mat(0xffffff)); mug.position.set(-0.72, 1.07, 0.05); d.add(mug);
  var chair = new THREE.Group();
  var seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.65), mat(0x6a7896)); seat.position.y = 0.55; chair.add(seat);
  var back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.08), mat(0x6a7896)); back.position.set(0, 0.95, 0.32); chair.add(back);
  var post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), legMat); post.position.y = 0.27; chair.add(post);
  chair.position.set(0, 0, 0.95); d.add(chair);
  return {group: d, screen: screen, screenMat: screenMat, phone: phone, chair: chair};
}

// ---------- layout ----------
var SLOTS = [[-5.5, -4.2], [0, -4.2], [5.5, -4.2], [-5.5, 0.6], [0, 0.6], [5.5, 0.6], [-5.5, 5.2], [0, 5.2], [5.5, 5.2]];
// オシリス (slot 2) and オシリス見守り (slot 5) share the right-side team pod
var PREFERRED = {osiris: 2, mimamori: 5, grokbot: 1, nojiru: 0, voice: 3, mail: 4, keiri: 6, shohin: 7};
var agents = {};       // key -> agent
var state = FALLBACK;

function slotFor(key, used) {
  var s = PREFERRED[key];
  if (s !== undefined && !used[s]) return s;
  for (var i = 0; i < 30; i++) if (!used[i]) return i;
  return 0;
}
var TEAM = {2: [5.5, -3.9], 5: [5.5, 0.9]};
function slotPos(i) {
  if (TEAM[i]) return TEAM[i];
  if (i < SLOTS.length) return SLOTS[i];
  return [-9 + (i - 9) * 3, 6.6];
}

function ensureAgents(bots) {
  var used = {};
  Object.keys(agents).forEach(function (k) { used[agents[k].slot] = true; });
  var present = {};
  bots.forEach(function (b) {
    present[b.key] = true;
    var a = agents[b.key];
    if (!a) {
      var slot = slotFor(b.key, used); used[slot] = true;
      var desk = makeDesk(), ch = makeCharacter(b.color || '#7f8ca3');
      var p = slotPos(slot);
      var unit = new THREE.Group(); unit.position.set(p[0], 0, p[1]); unit.rotation.y = -3 * Math.PI / 4; scene.add(unit);
      unit.add(desk.group);
      if (decor) unit.add(decor.deskTemplate.clone(true));
      ch.group.position.set(0, 0, 0.95); ch.group.rotation.y = Math.PI; unit.add(ch.group);
      var tag = new THREE.Sprite(new THREE.SpriteMaterial({transparent: true, depthWrite: false, depthTest: false}));
      tag.scale.set(3.0, 0.75, 1); tag.position.set(p[0] - 0.62, 3.05, p[1] - 0.62); tag.renderOrder = 10; scene.add(tag);
      var zz = []; for (var j = 0; j < 3; j++) { var z = textSprite('Z', '#7b8cff', 0.35); z.visible = false; scene.add(z); zz.push(z); }
      var lamp = new THREE.PointLight(new THREE.Color(b.color || '#7f8ca3'), 0, 3.2); lamp.position.set(p[0] - 0.3, 1.9, p[1] - 0.3); scene.add(lamp);
      if (b.key === 'mimamori') { desk.screenMat.map = chartTex; }
      if (b.key === 'osiris') { desk.screenMat.map = chatTex; }
      a = agents[b.key] = {key: b.key, slot: slot, unit: unit, desk: desk, ch: ch, tag: tag, zz: zz, lamp: lamp, phase: Math.random() * 10, base: p, st: null};
    }
    if (a.st !== b.state || a.note !== b.note || a.name !== b.name) {
      if (a.tag.material.map) a.tag.material.map.dispose();
      a.tag.material.map = tagTexture(b.name, b.state, b.color || '#7f8ca3', b.note || '');
      a.tag.material.needsUpdate = true;
      a.st = b.state; a.note = b.note; a.name = b.name;
      var sm = a.desk.screenMat;
      if (b.key !== 'osiris') sm.map = b.state === 'working' ? codeTex : null;
      var lit = (b.key === 'mimamori' || b.key === 'osiris');
      sm.color.set(b.state === 'working' || lit ? 0xffffff : (b.state === 'sleeping' ? 0x111522 : 0x5a78b8));
      if (lit && b.state === 'sleeping') sm.color.set(0x111522);
      sm.needsUpdate = true;
      a.ch.mat.opacity = b.state === 'sleeping' ? 0.72 : 0.92;
      a.lamp.intensity = b.state === 'working' ? 0.9 : 0;
      a.zz.forEach(function (z) { z.visible = b.state === 'sleeping'; });
    }
    if (b.key === 'osiris') tradingStopped = b.note === '取引停止中';
  });
  updateTeam();
  Object.keys(agents).forEach(function (k) {   // removed bots
    if (present[k]) return;
    var a = agents[k];
    [a.unit, a.tag, a.lamp].concat(a.zz).forEach(function (o) { scene.remove(o); });
    delete agents[k];
  });
}


// オシリス's screen: chat with パトラ (Muse) — the contact window
var chatCv = makeCanvas(128, 80), chatG = chatCv.getContext('2d'), chatTex = new THREE.CanvasTexture(chatCv);
var chatStep = 0;
function drawChat(t) {
  chatG.fillStyle = '#fff4f9'; chatG.fillRect(0, 0, 128, 80);
  chatG.fillStyle = '#ffd6e8'; chatG.fillRect(0, 0, 128, 13);
  chatG.fillStyle = '#c2185b'; chatG.font = 'bold 9px sans-serif'; chatG.fillText('♥ パトラ (Muse)', 5, 10);
  var n = 3 + (Math.floor(t / 4) % 3);
  for (var i = 0; i < n; i++) {
    var left = i % 2 === 0, y = 18 + i * 12;
    chatG.fillStyle = left ? '#ffffff' : '#ffc2dc';
    var w = 40 + (i * 17) % 30, x = left ? 6 : 122 - w;
    roundRect(chatG, x, y, w, 9, 4); chatG.fill();
    chatG.fillStyle = left ? '#d8c3cf' : '#e88fb4';
    chatG.fillRect(x + 5, y + 3, w - 12, 3);
  }
  chatTex.needsUpdate = true;
}
drawChat(0);

// ---------- オシリス班 team pod ----------
var team = {sign: null, built: false};
function teamSignTexture() {
  var cv = makeCanvas(512, 128), g = cv.getContext('2d');
  roundRect(g, 6, 10, 500, 100, 40);
  var gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, 'rgba(255,226,200,.92)'); gr.addColorStop(1, 'rgba(255,214,232,.92)');
  g.fillStyle = gr; g.fill(); g.lineWidth = 6; g.strokeStyle = '#e0473f'; g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#a3261f'; g.font = 'bold 50px "Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif';
  g.fillText('⚑ オシリス班', 256, 76);
  var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
}
function buildTeamPod() {
  if (team.built) return;
  team.built = true;
  var D = Math.PI / 4;
  // shared tinted glass partition behind the pair (runs along the diagonal between the two desks)
  var px = 5.5 - 1.55, pz = -1.5;
  var p = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.25, 0.05), new THREE.MeshStandardMaterial({color: 0xffb38a, transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.15, depthWrite: false, side: THREE.DoubleSide}));
  p.position.set(px, 0.65, pz); p.rotation.y = Math.PI / 2; scene.add(p);
  var e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(6.2, 1.25, 0.05)), new THREE.LineBasicMaterial({color: 0xd9644a, transparent: true, opacity: 0.9}));
  p.add(e);
  team.sign = new THREE.Sprite(new THREE.SpriteMaterial({map: teamSignTexture(), transparent: true, depthTest: false}));
  team.sign.scale.set(2.2, 0.55, 1); team.sign.renderOrder = 11; scene.add(team.sign);
}
function updateTeam() {
  var o = agents.osiris, m = agents.mimamori;
  if (!o || !m) { if (team.sign) team.sign.visible = false; return; }
  buildTeamPod();
  team.sign.visible = true;
  team.sign.position.set((o.base[0] + m.base[0]) / 2 - 1.55, 1.95, (o.base[1] + m.base[1]) / 2);
}

// ---------- Muse / パトラ outside ----------
var patra = makeCharacter('#ff6fae');
var heartMesh = textSprite('♥', '#ff2f86', 0.55); heartMesh.position.set(0, 0.85, 0.42); patra.group.add(heartMesh);
var halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 28), new THREE.MeshBasicMaterial({color: 0xff9cc8}));
halo.rotation.x = Math.PI / 2; halo.position.y = 2.05; patra.group.add(halo);
var PATRA_BASE = new THREE.Vector3(4.5, 1.7, -ROOM_D / 2 - 2.2);
patra.group.position.copy(PATRA_BASE); patra.group.rotation.y = 0.5; scene.add(patra.group);
var ptag = new THREE.Sprite(new THREE.SpriteMaterial({map: tagTexture('Muse パトラ ♥', 'idle', '#ff6fae', ''), transparent: true, depthTest: false}));
ptag.scale.set(2.4, 0.6, 1); ptag.renderOrder = 10; scene.add(ptag);
var patraLight = new THREE.PointLight(0xff7fb6, 0.9, 5); scene.add(patraLight);
function patraTag(m) {
  var sub = 'Muse';
  if (m && m.last_sent) { var d = new Date(m.last_sent); sub = '最終連絡 ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  var cv = makeCanvas(512, 128), g = cv.getContext('2d');
  roundRect(g, 6, 10, 500, 100, 40); g.fillStyle = 'rgba(255,236,245,.9)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#ff6fae'; g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#c2185b'; g.font = 'bold 40px "Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif'; g.fillText('♥ パトラ (Muse)', 256, 58);
  g.font = '26px "Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif'; g.fillStyle = '#d0407f'; g.fillText(sub, 256, 94);
  if (ptag.material.map) ptag.material.map.dispose();
  ptag.material.map = new THREE.CanvasTexture(cv); ptag.material.needsUpdate = true;
}

var letters = [];
var handoffTurn = 0;
function sendLetter() {
  var target = agents.osiris;
  if (!target) return;
  var s = new THREE.Sprite(new THREE.SpriteMaterial({map: ENV_TEX, transparent: true, depthWrite: false}));
  s.scale.set(0.95, 0.7, 1); s.renderOrder = 5; scene.add(s);
  var from = patra.group.position.clone().add(new THREE.Vector3(-0.4, 1.2, 0));
  var to = new THREE.Vector3(target.base[0] - 0.35, 1.45, target.base[1] - 0.35);
  var mid = from.clone().lerp(to, 0.5); mid.y += 3.2;
  letters.push({s: s, from: from, mid: mid, to: to, t: 0, pop: 0});
  ringNotify();
}
var pops = [];
function popHearts(p) {
  for (var i = 0; i < 5; i++) {
    var h = textSprite('♥', '#ff4f9a', 0.28); h.position.copy(p); scene.add(h);
    pops.push({s: h, v: new THREE.Vector3((Math.random() - 0.5) * 1.2, 1 + Math.random(), (Math.random() - 0.5) * 1.2), life: 1.4});
  }
}

// ---------- audio (Web Audio synthesis, royalty-free) ----------
var AC = null, master = null, noiseBuf = null, audioOk = false;
var sndBtn = document.getElementById('snd');
function initAudio() {
  if (AC || MUTE) return;
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = 0.55; master.connect(AC.destination);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
  var d = noiseBuf.getChannelData(0), last = 0;
  for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // room tone: brown noise, very quiet
  var bn = AC.createBuffer(1, AC.sampleRate * 4, AC.sampleRate), bd = bn.getChannelData(0);
  for (i = 0; i < bd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.2; }
  var rt = AC.createBufferSource(); rt.buffer = bn; rt.loop = true;
  var lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
  var rg = AC.createGain(); rg.gain.value = 0.12;
  rt.connect(lp); lp.connect(rg); rg.connect(master); rt.start();
  checkAudio();
}
function checkAudio() {
  if (!AC) return;
  audioOk = AC.state === 'running';
  sndBtn.style.display = (!audioOk && !MUTE) ? 'block' : 'none';
}
function resumeAudio() { initAudio(); if (AC && AC.state !== 'running') AC.resume().then(checkAudio, checkAudio); }
sndBtn.addEventListener('click', resumeAudio);
window.addEventListener('pointerdown', resumeAudio, {passive: true});
window.addEventListener('keydown', resumeAudio);

function keyClick(when, pan, vol) {
  var src = AC.createBufferSource(); src.buffer = noiseBuf;
  var bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200 + Math.random() * 2600; bp.Q.value = 1.2;
  var g = AC.createGain(); var p = AC.createStereoPanner ? AC.createStereoPanner() : null;
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + 0.002); g.gain.exponentialRampToValueAtTime(0.0008, when + 0.045);
  src.connect(bp); bp.connect(g);
  if (p) { p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
  src.start(when, Math.random() * 1.5, 0.06);
  // low thock
  var o = AC.createOscillator(), og = AC.createGain(); o.frequency.value = 180 + Math.random() * 90; o.type = 'triangle';
  og.gain.setValueAtTime(vol * 0.35, when); og.gain.exponentialRampToValueAtTime(0.0005, when + 0.03);
  o.connect(og); og.connect(p || master); o.start(when); o.stop(when + 0.04);
}
// a burst of typing (one "sentence")
function typeBurst(pan, vol) {
  var t = AC.currentTime + 0.02, n = 6 + Math.floor(Math.random() * 18);
  for (var i = 0; i < n; i++) { t += 0.06 + Math.random() * 0.12 + (Math.random() < 0.1 ? 0.25 : 0); keyClick(t, pan, vol * (0.7 + Math.random() * 0.5)); }
  if (Math.random() < 0.3) keyClick(t + 0.18, pan, vol * 1.3); // enter
}
function phoneRing(pan) {
  var t = AC.currentTime + 0.05;
  var p = AC.createStereoPanner ? AC.createStereoPanner() : null; if (p) { p.pan.value = pan; p.connect(master); }
  for (var r = 0; r < 2; r++) {
    var o1 = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
    o1.frequency.value = 1300; o2.frequency.value = 1600; o1.type = o2.type = 'sine';
    lfo.frequency.value = 16; lfo.type = 'square'; lg.gain.value = 0.5;
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.02); g.gain.setValueAtTime(0.05, t + 1.0); g.gain.linearRampToValueAtTime(0, t + 1.05);
    var g2 = AC.createGain(); g2.gain.value = 0.5; lfo.connect(lg); lg.connect(g2.gain);
    o1.connect(g); o2.connect(g); g.connect(g2); g2.connect(p || master);
    [o1, o2, lfo].forEach(function (o) { o.start(t); o.stop(t + 1.1); });
    t += 2.2;
  }
}
function chime(pan) { // soft notification when a ♥ letter arrives
  var t = AC.currentTime + 0.02;
  [1318.5, 1760].forEach(function (f, i) {
    var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * 0.13); g.gain.linearRampToValueAtTime(0.06, t + i * 0.13 + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + i * 0.13 + 0.7);
    o.connect(g); g.connect(master); o.start(t + i * 0.13); o.stop(t + i * 0.13 + 0.8);
  });
}

// ---------- events: phone rings, typing schedule ----------
var ringing = null; // {agent, until}
function ringNotify() { /* hook for letter arrival sounds */ }
function startRing() {
  var keys = Object.keys(agents).filter(function (k) { return agents[k].st !== 'sleeping'; });
  if (!keys.length) keys = Object.keys(agents);
  if (!keys.length) return;
  var a = agents[keys[Math.floor(Math.random() * keys.length)]];
  ringing = {a: a, until: performance.now() + 4200};
  if (audioOk) phoneRing(Math.max(-1, Math.min(1, a.base[0] / 9)));
}
var nextType = 0, nextRing = performance.now() + 25000 + Math.random() * 40000, nextLetter = performance.now() + 6000;
function scheduleSounds(now) {
  if (!audioOk || document.hidden) return;
  if (now >= nextType) {
    var working = Object.keys(agents).filter(function (k) { return agents[k].st === 'working'; });
    var who = working.length ? agents[working[Math.floor(Math.random() * working.length)]] : null;
    var pan = who ? who.base[0] / 9 : (Math.random() * 2 - 1) * 0.6;
    typeBurst(Math.max(-1, Math.min(1, pan)), who ? 0.22 : 0.09);
    // more working bots -> denser typing; always some background typing
    var gap = working.length ? 2600 / Math.sqrt(working.length) : 5200;
    nextType = now + gap * (0.5 + Math.random());
  }
}

// ---------- status ----------
function fmtTime(iso) { if (!iso) return '—'; var d = new Date(iso); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function updateHud(st, ok) {
  var c = {working: 0, idle: 0, sleeping: 0};
  st.bots.forEach(function (b) { c[b.state] = (c[b.state] || 0) + 1; });
  var m = st.muse || {};
  document.getElementById('hudBody').innerHTML =
    '<div class="row"><span>⌨ 作業中 ' + c.working + '</span><span>☕ 待機 ' + c.idle + '</span><span>💤 休止 ' + c.sleeping + '</span></div>' +
    '<div class="muse">♥ パトラ最終連絡 ' + fmtTime(m.last_sent) + '</div>' +
    '<div class="dim">更新 ' + fmtTime(st.generated_at) + '（' + (st.interval_min || 30) + '分ごと）' + (ok ? '' : ' ・オフライン表示') + '</div>';
}
function applyStatus(st, ok) {
  if (!st || !st.bots) return;
  state = st; ensureAgents(st.bots); patraTag(st.muse); updateHud(st, ok);
}
function poll() {
  fetch(STATUS_URL + (STATUS_URL.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), {cache: 'no-store'})
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (j) { applyStatus(j, true); })
    .catch(function () { if (!agents.grokbot && !Object.keys(agents).length) applyStatus(FALLBACK, false); });
}
applyStatus(FALLBACK, false);
poll(); setInterval(poll, POLL_MS);

// ---------- camera / resize ----------
function resize() {
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  var portrait = h > w;
  camera.fov = portrait ? 66 : 40;
  camera.updateProjectionMatrix();
  camDist = portrait ? 32 : 26;
}
var camDist = 26;
window.addEventListener('resize', resize); resize();

// ---------- animation ----------
var lastFrame = 0, t0 = performance.now(), lastScreen = 0, lastSky = -1;
var ZERO = new THREE.Vector3(0, 0, 0);
function animate(now) {
  requestAnimationFrame(animate);
  if (document.hidden) return;
  if (now - lastFrame < 1000 / FPS - 2) return;
  lastFrame = now;
  var t = STILL ? 3.3 : (now - t0) / 1000;

  // sky (once a minute)
  var hr = Math.floor(jstHour() * 6);
  if (hr !== lastSky) {
    lastSky = hr; var sc = skyColors(jstHour());
    scene.background = new THREE.Color(sc[0]); scene.fog = new THREE.Fog(sc[1], 45, 95);
    outside.material.color.set(sc[1]); hemi.intensity = 0.55 + 0.45 * sc[2]; sun.intensity = 0.25 + 0.55 * sc[2];
  }

  // gentle camera sway, high angle
  var ang = Math.PI / 4 + Math.sin(t * 0.05) * 0.12;
  camera.position.set(ZERO.x + Math.sin(ang) * camDist * 0.7, camDist * 0.78, ZERO.z + Math.cos(ang) * camDist * 0.7);
  camera.lookAt(ZERO);

  if (now - lastScreen > 200) { lastScreen = now; drawCode(t); drawChat(t); if (Math.random() < 0.5) drawChart(t); if (decor) decor.tick(now); }

  Object.keys(agents).forEach(function (k) {
    var a = agents[k], c = a.ch, ph = t + a.phase;
    c.group.position.y = 0;
    if (a.st === 'working') {
      c.arms[0].rotation.x = -1.15 + Math.sin(ph * 14) * 0.18;
      c.arms[1].rotation.x = -1.15 + Math.sin(ph * 14 + 1.7) * 0.18;
      c.headPivot.rotation.x = 0.12 + Math.sin(ph * 2) * 0.03; c.headPivot.rotation.z = 0;
      c.body.position.y = 0.78 + Math.abs(Math.sin(ph * 7)) * 0.015;
      c.eyes.forEach(function (e) { e.scale.y = 1; });
      a.lamp.intensity = 0.7 + Math.sin(ph * 3) * 0.15;
    } else if (a.st === 'sleeping') {
      c.arms[0].rotation.x = c.arms[1].rotation.x = -1.4;
      c.headPivot.rotation.x = 0.75 + Math.sin(ph * 0.9) * 0.04; c.headPivot.rotation.z = 0.25;
      c.body.position.y = 0.74 + Math.sin(ph * 0.9) * 0.02;
      c.eyes.forEach(function (e) { e.scale.y = 0.15; });
      a.zz.forEach(function (z, i) {
        var u = ((ph * 0.35 + i / 3) % 1);
        z.position.set(a.base[0] - 0.3 + u * 0.5, 2.0 + u * 1.1, a.base[1] - 0.75 - u * 0.3);
        z.material.opacity = 1 - u; z.scale.setScalar(0.22 + u * 0.25);
      });
    } else { // idle: relaxed, looks around, sips coffee now and then
      var sip = Math.max(0, Math.sin(ph * 0.35)) > 0.97;
      c.arms[0].rotation.x = -0.25 + Math.sin(ph * 0.8) * 0.05;
      c.arms[1].rotation.x = sip ? -2.2 : -0.25 + Math.sin(ph * 0.8 + 1) * 0.05;
      c.headPivot.rotation.x = -0.05; c.headPivot.rotation.z = 0;
      c.headPivot.rotation.y = Math.sin(ph * 0.4) * 0.5;
      c.body.position.y = 0.78 + Math.sin(ph * 1.2) * 0.01;
      var blink = (ph % 4) < 0.12; c.eyes.forEach(function (e) { e.scale.y = blink ? 0.2 : 1; });
      c.group.rotation.y = Math.PI + Math.sin(ph * 0.25) * 0.25;
    }
    if (a.st !== 'idle') c.group.rotation.y = Math.PI;
    if (handoffTurn && now < handoffTurn && (k === 'osiris' || k === 'mimamori')) {
      c.group.rotation.y = Math.PI + (k === 'osiris' ? 1.1 : -1.1);   // turn toward teammate
    }
    if (a.st !== 'idle') c.headPivot.rotation.y = 0;
    a.desk.phone.rotation.z = 0; a.desk.phone.position.y = 1.03;
  });
  if (ringing) {
    if (now > ringing.until) ringing = null;
    else { var pp = ringing.a.desk.phone; pp.rotation.z = Math.sin(now / 18) * 0.12; pp.position.y = 1.03 + Math.abs(Math.sin(now / 30)) * 0.03; }
  }

  // パトラ floats outside the glass
  patra.group.position.set(PATRA_BASE.x + Math.sin(t * 0.3) * 0.4, PATRA_BASE.y + Math.sin(t * 1.4) * 0.18, PATRA_BASE.z + Math.cos(t * 0.25) * 0.8);
  patra.arms[1].rotation.x = -1.6 + Math.sin(t * 5) * 0.5; // waving
  patra.arms[0].rotation.x = -0.2;
  halo.rotation.z = t * 0.6;
  ptag.position.set(patra.group.position.x, patra.group.position.y + 2.55, patra.group.position.z);
  patraLight.position.set(patra.group.position.x - 0.8, 2.2, patra.group.position.z);

  // letters
  for (var i = letters.length - 1; i >= 0; i--) {
    var L = letters[i]; if (!STILL) L.t += 1 / FPS / 3.2;
    var u = Math.min(1, L.t), a1 = L.from.clone().lerp(L.mid, u), a2 = L.mid.clone().lerp(L.to, u);
    L.s.position.copy(a1.lerp(a2, u)); L.s.material.rotation = Math.sin(u * 12) * 0.2;
    if (u >= 1) {
      if (!L.hop) { popHearts(L.to); if (audioOk) chime(0.6); }
      var m = agents.mimamori;
      if (!L.hop && agents.osiris && m) {   // オシリス forwards it to オシリス見守り
        var f2 = L.to.clone(); f2.y += 0.2;
        var t2 = new THREE.Vector3(m.base[0] - 0.35, 1.45, m.base[1] - 0.35);
        var m2 = f2.clone().lerp(t2, 0.5); m2.y += 1.6;
        letters.push({s: L.s, from: f2, mid: m2, to: t2, t: 0, hop: true});
        handoffTurn = performance.now() + 2500;
      } else { scene.remove(L.s); L.s.material.dispose(); }
      letters.splice(i, 1);
    }
  }
  for (i = pops.length - 1; i >= 0; i--) {
    var P = pops[i]; P.life -= 1 / FPS; P.s.position.addScaledVector(P.v, 1 / FPS); P.v.y -= 0.6 / FPS; P.s.material.opacity = Math.max(0, P.life / 1.4);
    if (P.life <= 0) { scene.remove(P.s); P.s.material.map.dispose(); P.s.material.dispose(); pops.splice(i, 1); }
  }

  if (!STILL) {
    var lvl = (state.muse && state.muse.level) || 0;
    if (now >= nextLetter) { sendLetter(); nextLetter = now + (lvl >= 2 ? 12000 : lvl === 1 ? 45000 : 120000) * (0.7 + Math.random() * 0.6); }
    if (now >= nextRing) { startRing(); nextRing = now + 70000 + Math.random() * 110000; }
    scheduleSounds(now);
  } else if (!letters.length && agents.osiris) { sendLetter(); if (letters.length) letters[0].t = 0.55; }

  renderer.render(scene, camera);
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) lastFrame = 0; });
initAudio();
requestAnimationFrame(animate);
window.__office = {agents: agents, applyStatus: applyStatus};
})();
