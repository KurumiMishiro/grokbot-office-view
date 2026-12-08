/* GrokBot Office decor: colored glass partitions + office clutter.
   Static parts of each material are merged into one mesh (few draw calls). */
(function () {
'use strict';
window.buildOfficeDecor = function (scene) {
  var BGU = THREE.BufferGeometryUtils || {mergeBufferGeometries: merge};
  var geos = {};           // material key -> [geometries]
  var mats = {
    white: new THREE.MeshStandardMaterial({color: 0xf4f6fa, roughness: 0.5}),
    dark: new THREE.MeshStandardMaterial({color: 0x2b3142, roughness: 0.5}),
    gray: new THREE.MeshStandardMaterial({color: 0x9aa5b8, roughness: 0.4, metalness: 0.4}),
    paper: new THREE.MeshStandardMaterial({color: 0xfbf7ec, roughness: 0.9}),
    paper2: new THREE.MeshStandardMaterial({color: 0xdfe9f7, roughness: 0.9}),
    manila: new THREE.MeshStandardMaterial({color: 0xe9c98f, roughness: 0.9}),
    pink: new THREE.MeshStandardMaterial({color: 0xff9ec4, roughness: 0.6}),
    yellow: new THREE.MeshStandardMaterial({color: 0xffe07a, roughness: 0.6}),
    mint: new THREE.MeshStandardMaterial({color: 0x9fe3c4, roughness: 0.6}),
    lilac: new THREE.MeshStandardMaterial({color: 0xc7b1ff, roughness: 0.6}),
    leaf: new THREE.MeshStandardMaterial({color: 0x6cc58a, roughness: 0.7, flatShading: true}),
    pot: new THREE.MeshStandardMaterial({color: 0xf3e0cf, roughness: 0.7}),
    wood: new THREE.MeshStandardMaterial({color: 0xd8b48f, roughness: 0.7}),
    steel: new THREE.MeshStandardMaterial({color: 0xc9d2e0, roughness: 0.3, metalness: 0.5}),
    cable: new THREE.MeshStandardMaterial({color: 0x3a4056, roughness: 0.6}),
    led: new THREE.MeshBasicMaterial({color: 0x6dffb0})
  };

  // minimal geometry merge (non-indexed attributes present in all inputs)
  function merge(list) {
    var names = ['position', 'normal', 'uv'].filter(function (n) { return list[0].attributes[n]; });
    var out = new THREE.BufferGeometry(), total = 0;
    list.forEach(function (g) { if (g.index) g = g.toNonIndexed(); total += g.attributes.position.count; });
    var arr = {}, i;
    names.forEach(function (n) { arr[n] = new Float32Array(total * list[0].attributes[n].itemSize); });
    var off = {}; names.forEach(function (n) { off[n] = 0; });
    list.forEach(function (g) {
      if (g.index) g = g.toNonIndexed();
      names.forEach(function (n) { if (g.attributes[n]) { arr[n].set(g.attributes[n].array, off[n]); off[n] += g.attributes[n].array.length; } });
    });
    names.forEach(function (n) { out.setAttribute(n, new THREE.BufferAttribute(arr[n], list[0].attributes[n].itemSize)); });
    return out;
  }

  function add(mk, geo, x, y, z, ry, rx, rz, sx, sy, sz) {
    var m = new THREE.Matrix4();
    var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx || 1, sy || 1, sz || 1));
    geo = geo.clone(); geo.applyMatrix4(m);
    (geos[mk] = geos[mk] || []).push(geo);
  }
  var BOX = new THREE.BoxGeometry(1, 1, 1);
  function box(mk, w, h, d, x, y, z, ry, rx, rz) { add(mk, BOX, x, y, z, ry, rx, rz, w, h, d); }
  function cyl(mk, r1, r2, h, x, y, z, seg, rx, rz) {
    add(mk, new THREE.CylinderGeometry(r1, r2, h, seg || 10), x, y, z, 0, rx, rz);
  }

  // ---------- screen textures ----------
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function screenMat(cvv, op) { var t = new THREE.CanvasTexture(cvv); t.encoding = THREE.sRGBEncoding; return new THREE.MeshBasicMaterial({map: t, transparent: op < 1, opacity: op || 1, side: THREE.DoubleSide}); }
  var FONT = '"Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif';

  // second monitor: spreadsheet
  var sheet = cv(160, 96), sg = sheet.getContext('2d');
  sg.fillStyle = '#f7fbff'; sg.fillRect(0, 0, 160, 96);
  sg.fillStyle = '#d7e9d2'; sg.fillRect(0, 0, 160, 14); sg.fillRect(0, 0, 22, 96);
  sg.strokeStyle = '#b9c9e0'; sg.lineWidth = 1;
  for (var i = 0; i <= 8; i++) { sg.beginPath(); sg.moveTo(22, 14 + i * 10); sg.lineTo(160, 14 + i * 10); sg.stroke(); }
  for (i = 0; i <= 6; i++) { sg.beginPath(); sg.moveTo(22 + i * 23, 14); sg.lineTo(22 + i * 23, 96); sg.stroke(); }
  for (i = 0; i < 18; i++) { sg.fillStyle = ['#8fd3b3', '#f6c87a', '#9fc4f0', '#f2a3c2'][i % 4]; sg.fillRect(25 + (i * 7) % 6 * 23 + 3, 17 + (i * 3) % 8 * 10 + 2, 8 + (i % 3) * 3, 6); }
  var sheetMat = screenMat(sheet, 0.9);

  // laptop screens
  function laptopTex(kind) {
    var c = cv(128, 80), g = c.getContext('2d');
    if (kind === 0) {
      g.fillStyle = '#1b2540'; g.fillRect(0, 0, 128, 80);
      for (i = 0; i < 9; i++) { g.fillStyle = ['#7fe0ff', '#ffd37a', '#a7f3b7'][i % 3]; g.fillRect(8 + (i * 13) % 30, 8 + i * 8, 30 + (i * 17) % 60, 4); }
    } else if (kind === 1) {
      g.fillStyle = '#fff5fa'; g.fillRect(0, 0, 128, 80);
      g.strokeStyle = '#ff8fbf'; g.lineWidth = 3; g.beginPath(); g.moveTo(8, 64);
      for (i = 1; i <= 8; i++) g.lineTo(8 + i * 14, 64 - (i * 7 + (i % 3) * 9) % 50); g.stroke();
    } else {
      g.fillStyle = '#eaf6ff'; g.fillRect(0, 0, 128, 80);
      g.fillStyle = '#b9d8f2'; g.fillRect(8, 8, 112, 14);
      for (i = 0; i < 4; i++) { g.fillStyle = '#cfdcea'; g.fillRect(10, 32 + i * 11, 70 + (i * 9) % 30, 5); }
    }
    return screenMat(c, 0.92);
  }

  // whiteboard
  var wb = cv(256, 160), wg = wb.getContext('2d');
  wg.fillStyle = '#fbfcff'; wg.fillRect(0, 0, 256, 160);
  wg.strokeStyle = '#d6deee'; wg.lineWidth = 3; wg.strokeRect(2, 2, 252, 156);
  wg.fillStyle = '#3b4a70'; wg.font = 'bold 26px ' + FONT; wg.fillText('今週の予定', 14, 34);
  wg.font = '20px ' + FONT;
  ['□ 使用量チェック', '□ 商品リサーチ', '☑ 自動売買の見守り', '□ 名刺ループ'].forEach(function (t, i) { wg.fillText(t, 16, 66 + i * 22); });
  wg.strokeStyle = '#4f8cff'; wg.lineWidth = 3; wg.strokeRect(150, 50, 42, 30); wg.strokeRect(200, 110, 42, 30);
  wg.strokeStyle = '#ff6fae'; wg.beginPath(); wg.moveTo(192, 65); wg.lineTo(221, 110); wg.lineTo(200, 110); wg.stroke();
  wg.strokeStyle = '#f2b544'; wg.beginPath(); wg.moveTo(150, 120); wg.lineTo(196, 138); wg.stroke();
  var wbMat = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(wb)});

  // wall TV: dashboard
  var tv = cv(256, 144), tg = tv.getContext('2d');
  tg.fillStyle = '#14203a'; tg.fillRect(0, 0, 256, 144);
  tg.fillStyle = '#cfe0ff'; tg.font = 'bold 18px ' + FONT; tg.fillText('GrokBot Office', 12, 26);
  [['#4ade80', 55], ['#fbbf24', 34], ['#60a5fa', 70], ['#f472b6', 44], ['#a78bfa', 60]].forEach(function (b, i) { tg.fillStyle = b[0]; tg.fillRect(16 + i * 22, 125 - b[1], 14, b[1]); });
  tg.strokeStyle = '#7fe0ff'; tg.lineWidth = 2.5; tg.beginPath(); tg.moveTo(140, 100);
  for (i = 1; i <= 7; i++) tg.lineTo(140 + i * 15, 100 - (i * 11) % 55 - 5); tg.stroke();
  var tvMat = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(tv)});

  // world clock (animated hands, low rate)
  var ck = cv(128, 128), cg = ck.getContext('2d'), ckTex = new THREE.CanvasTexture(ck);
  function drawClock() {
    cg.clearRect(0, 0, 128, 128);
    cg.beginPath(); cg.arc(64, 64, 60, 0, Math.PI * 2); cg.fillStyle = '#ffffff'; cg.fill();
    cg.lineWidth = 6; cg.strokeStyle = '#8fa3c8'; cg.stroke();
    cg.fillStyle = '#4a5676';
    for (i = 0; i < 12; i++) { var a = i / 12 * Math.PI * 2; cg.fillRect(64 + Math.sin(a) * 50 - 2, 64 - Math.cos(a) * 50 - 2, 4, 4); }
    var d = new Date(Date.now() + 9 * 3600e3), h = d.getUTCHours() % 12 + d.getUTCMinutes() / 60, m = d.getUTCMinutes() + d.getUTCSeconds() / 60;
    function hand(ang, len, w, col) { cg.save(); cg.translate(64, 64); cg.rotate(ang); cg.fillStyle = col; cg.fillRect(-w / 2, -len, w, len + 6); cg.restore(); }
    hand(h / 12 * Math.PI * 2, 30, 5, '#2b3550'); hand(m / 60 * Math.PI * 2, 44, 3, '#2b3550');
    cg.beginPath(); cg.arc(64, 64, 4, 0, Math.PI * 2); cg.fillStyle = '#ff6fae'; cg.fill();
    ckTex.needsUpdate = true;
  }
  drawClock();

  // sticky notes on monitors
  function noteTex(col, text) {
    var c = cv(64, 64), g = c.getContext('2d');
    g.fillStyle = col; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 56, 64, 8);
    g.fillStyle = '#4a4560'; g.font = '13px ' + FONT; g.fillText(text, 6, 26); g.fillText('', 6, 42);
    return new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), side: THREE.DoubleSide});
  }

  // ---------- glass partitions ----------
  var tints = [0x9fd4ff, 0xffbcd8, 0xbdf0cf, 0xffe29a, 0xd2bfff, 0xffcda8];
  var glassMats = tints.map(function (c) { return new THREE.MeshStandardMaterial({color: c, transparent: true, opacity: 0.5, roughness: 0.08, metalness: 0.15, depthWrite: false, side: THREE.DoubleSide}); });
  var partitions = [];
  function partition(x, z, w, h, ry, tintIdx) {
    var p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), glassMats[tintIdx % tints.length]);
    p.position.set(x, h / 2 + 0.02, z); p.rotation.y = ry; scene.add(p);
    var e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, 0.05)), new THREE.LineBasicMaterial({color: 0x6f8fc0, transparent: true, opacity: 0.9}));
    p.add(e);
    box('steel', 0.08, h + 0.04, 0.08, x + Math.cos(ry) * w / 2, h / 2, z - Math.sin(ry) * w / 2);
    box('steel', 0.08, h + 0.04, 0.08, x - Math.cos(ry) * w / 2, h / 2, z + Math.sin(ry) * w / 2);
    partitions.push(p);
  }
  var D = Math.PI / 4;
  // between columns (running along the desk-row direction, local x of units = (1,0,-1))
  partition(-2.8, -7.6, 4.2, 1.35, Math.PI / 2, 0);
  partition(-2.8, -2.6, 4.6, 1.2, Math.PI / 2, 1);
  partition(-2.8, 2.6, 4.6, 1.25, Math.PI / 2, 2);
  partition(-2.8, 7.3, 3.2, 1.35, Math.PI / 2, 4);
  partition(2.8, -7.6, 4.2, 1.2, Math.PI / 2, 3);
  partition(2.8, -2.6, 4.6, 1.35, Math.PI / 2, 5);
  partition(2.8, 2.6, 4.6, 1.2, Math.PI / 2, 1);
  partition(2.8, 7.3, 3.2, 1.25, Math.PI / 2, 0);
  // between rows (perpendicular)
  partition(-7.4, -1.9, 4.0, 1.3, D, 2);
  partition(-2.4, -1.9, 3.8, 1.15, D, 5);
  partition(2.6, -1.9, 3.8, 1.3, D, 4);
  partition(-7.4, 2.9, 4.0, 1.15, D, 3);
  partition(-2.4, 2.9, 3.8, 1.3, D, 0);
  partition(2.6, 2.9, 3.8, 1.15, D, 2);

  // ---------- back-wall furniture (world coords; both back walls face the camera) ----------
  // whiteboard on left back wall (x = -9)
  box('steel', 0.06, 1.7, 3.2, -8.93, 1.75, -3.6);
  var wbp = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), wbMat); wbp.rotation.y = Math.PI / 2; wbp.position.set(-8.89, 1.75, -3.6); scene.add(wbp);
  box('steel', 0.16, 0.05, 2.4, -8.86, 0.93, -3.6);                   // marker tray
  box('dark', 0.06, 0.05, 0.2, -8.84, 0.97, -3.9); box('pink', 0.06, 0.05, 0.2, -8.84, 0.97, -3.4);
  // wall TV on back wall (z = -8)
  box('dark', 2.6, 1.5, 0.06, -4.2, 2.0, -7.94);
  var tvp = new THREE.Mesh(new THREE.PlaneGeometry(2.46, 1.36), tvMat); tvp.position.set(-4.2, 2.0, -7.9); scene.add(tvp);
  // clock on back wall
  var clk = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshBasicMaterial({map: ckTex, transparent: true}));
  clk.position.set(0.2, 2.25, -7.9); scene.add(clk);
  // small sticky notes around whiteboard
  var notes = [noteTex('#ffe58a', 'メモ'), noteTex('#ffb6d5', '♥'), noteTex('#b6f0d0', 'OK!')];
  [[-8.88, 2.95, -1.6, 0], [-8.88, 2.75, -1.25, 1], [-8.88, 3.0, -0.95, 2]].forEach(function (n) {
    var s = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), notes[n[3]]); s.rotation.y = Math.PI / 2; s.rotation.z = (n[3] - 1) * 0.12; s.position.set(n[0], n[1], n[2]); scene.add(s);
  });

  // ---------- floor clutter (far & side edges, and gaps) ----------
  function filing(x, z, ry, mk, drawers) {
    var g = new THREE.Group();
    box(mk || 'steel', 0.7, 1.25, 0.95, 0, 0, 0);
    g.position.set(x, 0, z); g.rotation.y = ry;
    // draw locally in group coords by composing via matrix on clone
    var local = [];
    function lb(mkk, w, h, d, lx, ly, lz) { local.push([mkk, w, h, d, lx, ly, lz]); }
    // cabinet body
    lb(mk || 'steel', 0.72, 1.3, 0.95, 0, 0.65, 0);
    for (var j = 0; j < (drawers || 4); j++) {
      lb('dark', 0.02, 0.02, 0.9, 0.37, 0.3 + j * 0.31, 0);
      lb('steel', 0.04, 0.05, 0.28, 0.38, 0.17 + j * 0.31, 0);
    }
    // folders on top
    lb('manila', 0.45, 0.3, 0.05, -0.1, 1.45, -0.25); lb('paper', 0.45, 0.3, 0.05, -0.1, 1.45, -0.17); lb('pink', 0.42, 0.28, 0.04, -0.1, 1.44, -0.1);
    lb('paper2', 0.5, 0.06, 0.36, 0.05, 1.33, 0.2);
    local.forEach(function (L) {
      var c = Math.cos(ry), s = Math.sin(ry);
      box(L[0], L[1], L[2], L[3], x + L[4] * c + L[6] * s, L[5], z - L[4] * s + L[6] * c, ry);
    });
  }
  filing(-8.3, 0.9, 0, 'steel');
  filing(-8.3, 2.1, 0, 'mint');
  filing(7.6, -7.4, -Math.PI / 2, 'lilac');

  function shelf(x, z, ry) {
    var local = [];
    function lb(mkk, w, h, d, lx, ly, lz) { local.push([mkk, w, h, d, lx, ly, lz]); }
    lb('wood', 0.06, 2.0, 1.8, -0.2, 1.0, 0);
    [-0.9, 0.9].forEach(function (lz) { lb('wood', 0.42, 2.0, 0.05, 0, 1.0, lz); });
    [0.06, 0.66, 1.26, 1.9].forEach(function (ly) { lb('wood', 0.42, 0.04, 1.8, 0, ly, 0); });
    var cols = ['pink', 'mint', 'lilac', 'yellow', 'paper2', 'manila'];
    [0.08, 0.68, 1.28].forEach(function (ly, r) {
      for (var j = 0; j < 7; j++) lb(cols[(j + r) % 6], 0.3, 0.42 + (j % 3) * 0.05, 0.16, 0.02, ly + 0.23, -0.78 + j * 0.24);
    });
    local.forEach(function (L) {
      var c = Math.cos(ry), s = Math.sin(ry);
      box(L[0], L[1], L[2], L[3], x + L[4] * c + L[6] * s, L[5], z - L[4] * s + L[6] * c, ry);
    });
  }
  shelf(-0.6, -7.6, 0);          // against back wall
  shelf(-8.6, -6.0, 0);

  // copier / printer
  (function (x, z, ry) {
    var local = [['white', 0.9, 1.0, 1.25, 0, 0.5, 0], ['dark', 0.7, 0.05, 0.95, 0.05, 1.02, 0],
      ['steel', 0.6, 0.04, 0.7, 0.25, 0.72, 0], ['paper', 0.5, 0.02, 0.6, 0.3, 0.75, 0],
      ['dark', 0.02, 0.2, 0.4, 0.46, 0.85, -0.35], ['mint', 0.03, 0.05, 0.08, 0.47, 0.9, -0.45],
      ['paper', 0.7, 0.18, 0.9, -0.1, 1.12, 0]];
    local.forEach(function (L) { var c = Math.cos(ry), s = Math.sin(ry); box(L[0], L[1], L[2], L[3], x + L[4] * c + L[6] * s, L[5], z - L[4] * s + L[6] * c, ry); });
  })(6.6, -7.3, 0);

  // extra water-server-ish boxes near cooler: cup stack + plant (cooler itself already exists)
  cyl('paper', 0.06, 0.06, 0.3, -8.05, 1.25, 0.2, 8);
  // meeting table in the middle-left gap? place lounge sofa near front-left edge
  (function (x, z) {
    box('lilac', 2.2, 0.45, 0.9, x, 0.25, z);
    box('lilac', 2.2, 0.6, 0.22, x - 0.34, 0.7, z - 0.34);
    box('yellow', 0.4, 0.12, 0.4, x - 0.6, 0.53, z + 0.05, 0.3);
    box('pink', 0.4, 0.12, 0.4, x + 0.5, 0.53, z + 0.0, -0.2);
    cyl('wood', 0.45, 0.45, 0.05, x + 1.7, 0.5, z + 0.9, 14);
    cyl('steel', 0.05, 0.05, 0.48, x + 1.7, 0.25, z + 0.9, 6);
    cyl('white', 0.08, 0.07, 0.14, x + 1.7, 0.6, z + 0.9, 8);
  })(-8.0, 5.0);

  // extra plants
  function plant(x, z, s) {
    cyl('pot', 0.26 * s, 0.2 * s, 0.42 * s, x, 0.21 * s, z, 10);
    add('leaf', new THREE.IcosahedronGeometry(0.48 * s, 0), x, 0.8 * s, z, 0, 0, 0, 1, 1.25, 1);
    add('leaf', new THREE.IcosahedronGeometry(0.3 * s, 0), x + 0.25 * s, 0.6 * s, z + 0.15 * s);
  }
  plant(-3.2, -7.4, 0.8); plant(-8.4, 7.3, 0.9); plant(8.2, 0.6, 0.8); plant(7.9, 4.5, 0.7); plant(0.6, -7.5, 0.7);

  // stacks of boxes / documents on floor
  function docStack(x, z, n, ry) {
    for (var j = 0; j < n; j++) box(j % 2 ? 'paper2' : 'paper', 0.42, 0.04, 0.58, x + (j % 2) * 0.03, 0.02 + j * 0.04, z, ry + (j % 3) * 0.08);
  }
  docStack(7.6, -3.2, 9, 0.2); docStack(-7.8, 3.1, 6, -0.3);
  box('manila', 0.7, 0.6, 0.6, 8.0, 0.3, -1.4, 0.15);
  box('manila', 0.65, 0.55, 0.55, 8.0, 0.88, -1.35, 0.3);
  box('white', 0.6, 0.5, 0.6, -8.2, 0.25, -4.6, 0.1);

  // cables on floor between desks (tubes)
  function cable(pts, mk) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], 0.03, p[1]); }));
    (geos[mk] = geos[mk] || []).push(new THREE.TubeGeometry(curve, 24, 0.025, 5, false));
  }
  cable([[-5.5, -3.0], [-4.2, -2.4], [-2.6, -3.3], [-0.4, -2.6]], 'cable');
  cable([[5.4, 1.2], [3.6, 1.8], [2.0, 1.0], [0.3, 1.7]], 'cable');
  cable([[-0.4, 5.8], [-2.0, 6.6], [-3.6, 5.9], [-5.4, 6.4]], 'cable');

  // ---------- per-desk extras (desk-local: +z toward the character, monitor at z≈-0.3) ----------
  var deskGeo = {}; // material -> list ; desk screen meshes separate
  function dbox(mk, w, h, d, x, y, z, ry) {
    var g = BOX.clone(); var m = new THREE.Matrix4();
    m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(w, h, d));
    g.applyMatrix4(m); (deskGeo[mk] = deskGeo[mk] || []).push(g);
  }
  function dcyl(mk, r1, r2, h, x, y, z, seg) {
    var g = new THREE.CylinderGeometry(r1, r2, h, seg || 8); g.translate(x, y, z); (deskGeo[mk] = deskGeo[mk] || []).push(g);
  }
  // second monitor (right side) — frame + glass
  dbox('dark', 0.78, 0.5, 0.03, 0.72, 1.36, -0.28, -0.28);
  dbox('gray', 0.06, 0.28, 0.05, 0.72, 1.12, -0.32);
  // PC tower under the desk (left)
  dbox('dark', 0.26, 0.6, 0.62, -0.72, 0.3, -0.05);
  dbox('led', 0.02, 0.03, 0.03, -0.585, 0.52, 0.18);
  // laptop (left)
  dbox('gray', 0.62, 0.025, 0.42, -0.58, 1.005, 0.2, 0.18);
  // desk clutter: paper stacks, sticky notes, mug already exists; cables
  for (var k = 0; k < 4; k++) dbox(k % 2 ? 'paper2' : 'paper', 0.34, 0.018, 0.44, 0.76, 1.0 + k * 0.018, 0.2, 0.1 * k);
  dbox('manila', 0.36, 0.015, 0.46, 0.78, 1.08, 0.19, -0.15);
  dbox('yellow', 0.12, 0.004, 0.12, -0.3, 0.995, 0.32, 0.2);
  dbox('pink', 0.12, 0.004, 0.12, -0.12, 0.995, 0.36, -0.1);
  dcyl('pink', 0.035, 0.035, 0.12, -0.85, 1.05, -0.05, 8);      // pen cup
  dbox('cable', 0.02, 0.015, 0.5, 0.2, 0.995, -0.3);
  dbox('cable', 0.4, 0.015, 0.02, 0.4, 0.995, -0.36);
  // keyboard already exists; mouse
  dbox('white', 0.08, 0.03, 0.12, 0.45, 1.005, 0.08);

  var deskExtras = new THREE.Group();
  Object.keys(deskGeo).forEach(function (mk) {
    var merged = BGU.mergeBufferGeometries(deskGeo[mk], false);
    deskExtras.add(new THREE.Mesh(merged, mats[mk] || mats.white));
  });
  // laptop screen (tilted up, facing the character at +z)
  var lap = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.38), laptopTex(Math.floor(Math.random() * 3)));
  lap.position.set(-0.58, 1.19, 0.02); lap.rotation.set(-0.25, 0.18, 0);
  var lapBack = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.42, 0.02), mats.gray);
  lapBack.position.set(-0.58, 1.19, 0.0); lapBack.rotation.set(-0.25, 0.18, 0);
  deskExtras.add(lap); deskExtras.add(lapBack);
  var mon2 = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.44), sheetMat);
  mon2.position.set(0.72, 1.36, -0.26); mon2.rotation.y = 0.28 + Math.PI; // face the character (+z)? screen front is +z local: rotate so normal points +z
  deskExtras.add(mon2);
  // sticky notes on the main monitor bezel
  var sn1 = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), notes[1]); sn1.position.set(-0.36, 1.6, -0.24); sn1.rotation.z = 0.1; deskExtras.add(sn1);
  var sn2 = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), notes[0]); sn2.position.set(-0.2, 1.66, -0.24); sn2.rotation.z = -0.15; deskExtras.add(sn2);

  // ---------- merge world static ----------
  Object.keys(geos).forEach(function (mk) {
    var merged = BGU.mergeBufferGeometries(geos[mk], false);
    var m = new THREE.Mesh(merged, mats[mk] || mats.white);
    scene.add(m);
  });

  var lastClock = 0;
  return {
    deskTemplate: deskExtras,
    tick: function (now) { if (now - lastClock > 15000) { lastClock = now; drawClock(); } }
  };
};
})();
