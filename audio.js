/* GrokBot Office audio: Web Audio synthesis (royalty-free). Exposes window.OfficeAudio. */
(function () {
'use strict';
var MUTE = new URLSearchParams(location.search).has('mute');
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

// ---- typing: mechanical keyboard, Cherry MX Blue-like clicky "カタカタ" ----
// one keystroke = sharp high click (2-4 kHz transient) + light low thock (bottom-out)
function keyClick(when, pan, vol, out) { out = out || master;
  var pv = 0.92 + Math.random() * 0.16; // per-key pitch variation
  var p = AC.createStereoPanner ? AC.createStereoPanner() : null;
  if (p) { p.pan.value = Math.max(-1, Math.min(1, pan || 0)); p.connect(out); }
  var dest = p || out;
  // 1) crisp click: short noise burst, narrow bandpass ~2.6-3.8 kHz
  var src = AC.createBufferSource(); src.buffer = noiseBuf;
  var bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = (2600 + Math.random() * 1200) * pv; bp.Q.value = 2.2;
  var g = AC.createGain();
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 0.0008); g.gain.exponentialRampToValueAtTime(0.0004, when + 0.022);
  src.connect(bp); bp.connect(g); g.connect(dest);
  src.start(when, Math.random() * 1.5, 0.03);
  // 2) the "tick" of the click jacket: tiny high sine ping
  var c = AC.createOscillator(), cg = AC.createGain(); c.type = 'sine';
  var cf = (3400 + Math.random() * 700) * pv; c.frequency.setValueAtTime(cf, when); c.frequency.exponentialRampToValueAtTime(cf * 0.75, when + 0.012);
  cg.gain.setValueAtTime(vol * 0.5, when); cg.gain.exponentialRampToValueAtTime(0.0004, when + 0.014);
  c.connect(cg); cg.connect(dest); c.start(when); c.stop(when + 0.02);
  // 3) light low thock, a few ms later (key bottoms out)
  var o = AC.createOscillator(), og = AC.createGain(); o.type = 'triangle';
  var tb = when + 0.004;
  o.frequency.setValueAtTime((170 + Math.random() * 40) * pv, tb); o.frequency.exponentialRampToValueAtTime(110, tb + 0.03);
  og.gain.setValueAtTime(0.0001, tb); og.gain.linearRampToValueAtTime(vol * 0.28, tb + 0.002); og.gain.exponentialRampToValueAtTime(0.0004, tb + 0.04);
  o.connect(og); og.connect(dest); o.start(tb); o.stop(tb + 0.045);
}
// typing bus: separate, moderate level so typing stays under the BGM/other SFX
var typeBus = null;
function getTypeBus() { if (!typeBus) { typeBus = AC.createGain(); typeBus.gain.value = 0.6; typeBus.connect(master); } return typeBus; }
// global voice limit 1: only one typing burst at a time, plus a silence gap between bursts
var typeBusyUntil = 0, TYPE_GAP = 5.0; // seconds of silence after a burst before the next may start
// a short burst of "カタカタ" (one short phrase), then silence
function typeBurst(pan, vol, out) {
  if (!AC) return false;
  var now = AC.currentTime;
  if (now < typeBusyUntil) return false;
  out = getTypeBus();
  var t = now + 0.02, n = 3 + Math.floor(Math.random() * 4); // 3-6 keystrokes
  for (var i = 0; i < n; i++) {
    // human rhythm: ~90-170 ms between keys, sometimes a small hesitation
    t += 0.09 + Math.random() * 0.08 + (Math.random() < 0.18 ? 0.10 + Math.random() * 0.10 : 0);
    keyClick(t, pan, vol * (0.8 + Math.random() * 0.35), out);
  }
  typeBusyUntil = t + 0.06 + TYPE_GAP + Math.random() * 4.0; // gap 5-9 s
  return true;
}
function phoneRing(pan, out) {
  out = out || master;
  var t = AC.currentTime + 0.05;
  var p = AC.createStereoPanner ? AC.createStereoPanner() : null; if (p) { p.pan.value = pan; p.connect(out); }
  for (var r = 0; r < 2; r++) {
    var o1 = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
    o1.frequency.value = 1300; o2.frequency.value = 1600; o1.type = o2.type = 'sine';
    lfo.frequency.value = 16; lfo.type = 'square'; lg.gain.value = 0.5;
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.02); g.gain.setValueAtTime(0.05, t + 1.0); g.gain.linearRampToValueAtTime(0, t + 1.05);
    var g2 = AC.createGain(); g2.gain.value = 0.5; lfo.connect(lg); lg.connect(g2.gain);
    o1.connect(g); o2.connect(g); g.connect(g2); g2.connect(p || out);
    [o1, o2, lfo].forEach(function (o) { o.start(t); o.stop(t + 1.1); });
    t += 2.2;
  }
}
function chime(pan, out) { out = out || master; // soft notification when a ♥ letter arrives
  var t = AC.currentTime + 0.02;
  [1318.5, 1760].forEach(function (f, i) {
    var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * 0.13); g.gain.linearRampToValueAtTime(0.06, t + i * 0.13 + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + i * 0.13 + 0.7);
    o.connect(g); g.connect(out); o.start(t + i * 0.13); o.stop(t + i * 0.13 + 0.8);
  });
}

// ================= v2.1: office BGM (lo-fi / jazzy, synthesized) + lively office SFX =================
var bgmBus = null, sfxBus = null;
function setupBuses() {
  if (bgmBus) return;
  bgmBus = AC.createGain(); bgmBus.gain.value = 0.34;
  var bl = AC.createBiquadFilter(); bl.type = 'lowpass'; bl.frequency.value = 3200;
  bgmBus.connect(bl); bl.connect(master);
  sfxBus = AC.createGain(); sfxBus.gain.value = 1.0; sfxBus.connect(master);
  // simple stereo-ish space for the music
  var dl = AC.createDelay(1); dl.delayTime.value = 0.27; var dg = AC.createGain(); dg.gain.value = 0.18;
  bl.connect(dl); dl.connect(dg); dg.connect(master);
  startCrackle(); startBgm();
}
var _origInit = initAudio;
initAudio = function () {
  var had = !!AC; _origInit();
  if (AC && !had) setupBuses();
};
// tape hiss / vinyl crackle, quiet
function startCrackle() {
  var src = AC.createBufferSource(), b = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate), d = b.getChannelData(0);
  for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.02 + (Math.random() < 0.0006 ? (Math.random() - 0.5) * 0.9 : 0);
  src.buffer = b; src.loop = true;
  var hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
  var g = AC.createGain(); g.gain.value = 0.35;
  src.connect(hp); hp.connect(g); g.connect(bgmBus); src.start();
}
function mf(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function epiano(t, midi, dur, vol) { // soft FM electric piano
  var car = AC.createOscillator(), mod = AC.createOscillator(), mg = AC.createGain(), g = AC.createGain();
  car.type = 'sine'; mod.type = 'sine'; car.frequency.value = mf(midi); mod.frequency.value = mf(midi);
  mg.gain.setValueAtTime(mf(midi) * 0.5, t); mg.gain.exponentialRampToValueAtTime(1, t + dur * 0.8);
  mod.connect(mg); mg.connect(car.frequency);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
  car.connect(g); g.connect(bgmBus);
  [car, mod].forEach(function (o) { o.start(t); o.stop(t + dur + 0.05); });
}
function ebass(t, midi, dur, vol) {
  var o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
  o.type = 'triangle'; o.frequency.value = mf(midi); f.type = 'lowpass'; f.frequency.value = 500;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(f); f.connect(g); g.connect(bgmBus); o.start(t); o.stop(t + dur + 0.05);
}
function kick(t, vol) {
  var o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + 0.22);
  o.connect(g); g.connect(bgmBus); o.start(t); o.stop(t + 0.25);
}
function hat(t, vol, snare) {
  var s = AC.createBufferSource(); s.buffer = noiseBuf; var f = AC.createBiquadFilter();
  f.type = snare ? 'bandpass' : 'highpass'; f.frequency.value = snare ? 1800 : 7000; var g = AC.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + (snare ? 0.12 : 0.04));
  s.connect(f); f.connect(g); g.connect(bgmBus); s.start(t, Math.random()); s.stop(t + 0.15);
}
// progression in F major: Fmaj7, Dm7, Gm7, C7  (loops seamlessly forever; 4-bar loop)
var PROG = [[53, [57, 60, 64, 69]], [50, [53, 57, 60, 64]], [43, [58, 62, 65, 69]], [48, [58, 62, 64, 69]]];
var BEAT = 60 / 74, nextBar = 0, barIdx = 0;
function startBgm() { nextBar = AC.currentTime + 0.2; bgmTick(); setInterval(bgmTick, 250); }
function bgmTick() {
  if (!AC) return;
  while (nextBar < AC.currentTime + 4.0) {
    var ch = PROG[barIdx % 4], t0 = nextBar, human = function () { return (Math.random() - 0.5) * 0.025; };
    ebass(t0 + human(), ch[0] - 12, BEAT * 1.6, 0.16);
    ebass(t0 + BEAT * 2.5 + human(), ch[0] - 5, BEAT * 1.2, 0.11);
    ch[1].forEach(function (m, i) { epiano(t0 + human() * 1.5, m, BEAT * 2.2, 0.055); });
    if (barIdx % 2 === 1) ch[1].forEach(function (m) { epiano(t0 + BEAT * 2.5 + human(), m + 12, BEAT * 1.3, 0.028); });
    kick(t0, 0.16); kick(t0 + BEAT * 2.5, 0.11);
    hat(t0 + BEAT, 0.035, true); hat(t0 + BEAT * 3, 0.035, true);
    for (var h = 0; h < 8; h++) hat(t0 + h * BEAT / 2 + (h % 2 ? 0.03 : 0), h % 2 ? 0.012 : 0.018, false);
    nextBar += BEAT * 4; barIdx++;
  }
}

// ---- office sound effects ----
function noiseBurst(t, dur, type, freq, vol, pan, q) {
  var s = AC.createBufferSource(); s.buffer = noiseBuf;
  var f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
  var g = AC.createGain(), p = AC.createStereoPanner ? AC.createStereoPanner() : null;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  s.connect(f); f.connect(g);
  if (p) { p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p); p.connect(sfxBus); } else g.connect(sfxBus);
  s.start(t, Math.random() * 1.5, dur + 0.05);
}
function tone(t, f0, f1, dur, vol, type, pan) {
  var o = AC.createOscillator(), g = AC.createGain(), p = AC.createStereoPanner ? AC.createStereoPanner() : null;
  o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g);
  if (p) { p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p); p.connect(sfxBus); } else g.connect(sfxBus);
  o.start(t); o.stop(t + dur + 0.05);
}
var SFX = {
  mouse: function (p) { var t = AC.currentTime + 0.02; for (var i = 0; i < (Math.random() < 0.5 ? 2 : 1); i++) { noiseBurst(t + i * 0.11, 0.025, 'bandpass', 3800, 0.16, p, 2); tone(t + i * 0.11, 900, 500, 0.025, 0.05, 'triangle', p); } },
  printer: function (p) { // copier: motor hum + rhythmic head sweeps
    var t = AC.currentTime + 0.02; tone(t, 95, 95, 2.4, 0.035, 'sawtooth', p);
    for (var i = 0; i < 5; i++) { var s = t + 0.15 + i * 0.42; noiseBurst(s, 0.3, 'bandpass', 1400 + i * 80, 0.06, p, 3); }
    tone(t + 2.3, 1100, 1100, 0.25, 0.025, 'sine', p);
  },
  coffee: function (p) { // grinder + steam
    var t = AC.currentTime + 0.02; for (var i = 0; i < 12; i++) noiseBurst(t + i * 0.07, 0.05, 'bandpass', 500 + Math.random() * 300, 0.07, p, 1.5);
    for (var j = 0; j < 10; j++) noiseBurst(t + 1.0 + j * 0.12, 0.12, 'highpass', 4000, 0.035, p);
  },
  door: function (p) { // open creak + close click
    var t = AC.currentTime + 0.02; tone(t, 420, 300, 0.5, 0.02, 'sawtooth', p); tone(t + 1.3, 140, 60, 0.12, 0.16, 'sine', p); noiseBurst(t + 1.3, 0.06, 'bandpass', 1800, 0.08, p);
  },
  chair: function (p) { var t = AC.currentTime + 0.02; tone(t, 300, 520, 0.28, 0.025, 'sawtooth', p); tone(t + 0.3, 520, 340, 0.22, 0.02, 'sawtooth', p); },
  paper: function (p) { var t = AC.currentTime + 0.02; for (var i = 0; i < 5 + Math.floor(Math.random() * 4); i++) noiseBurst(t + i * (0.05 + Math.random() * 0.06), 0.07, 'highpass', 2500 + Math.random() * 2000, 0.07, p); },
  chatter: function (p) { // indistinct office murmurs (formant-ish bandpassed noise-modulated saw)
    var t = AC.currentTime + 0.02, n = 4 + Math.floor(Math.random() * 4), pitch = Math.random() < 0.5 ? 170 : 230;
    for (var i = 0; i < n; i++) {
      var s = t + i * (0.16 + Math.random() * 0.1), dur = 0.12 + Math.random() * 0.1;
      tone(s, pitch * (0.9 + Math.random() * 0.25), pitch * (0.8 + Math.random() * 0.4), dur, 0.022, 'sawtooth', p);
      noiseBurst(s, dur, 'bandpass', 1100 + Math.random() * 600, 0.02, p, 4);
    }
  },
  steps: function (p) { var t = AC.currentTime + 0.02, n = 3 + Math.floor(Math.random() * 3);
    for (var i = 0; i < n; i++) { noiseBurst(t + i * 0.34, 0.06, 'lowpass', 700, 0.09, p); tone(t + i * 0.34, 160, 80, 0.06, 0.04, 'sine', p); } },
  step: function (p) { var t = AC.currentTime + 0.01; noiseBurst(t, 0.05, 'lowpass', 650, 0.05, p); tone(t, 150, 80, 0.05, 0.025, 'sine', p); },
  keys: function (p) { typeBurst(p, 0.18); },
  ring: function (p) { phoneRing(p, sfxBus); },
  chime: function (p) { chime(p, sfxBus); }
};
// hook for the scene: positions of walking bots etc.
var getScene = function () { return {}; };
var sfxLog = [], lastPump = 0;
function sfxPump() {
  if (!audioOk || document.hidden || !sfxBus) return;
  var sc = getScene() || {};
  var pool = [['keys', 3], ['mouse', 3], ['paper', 2], ['chatter', 3], ['chair', 1]];
  if (sc.printer) pool.push(['printer', 0.5]);
  if (sc.kitchen) pool.push(['coffee', 1]);
  if (sc.walking) pool.push(['steps', 3]);
  pool.push(['door', 0.4]);
  var total = 0; pool.forEach(function (x) { total += x[1]; });
  // ~ one sound every 1.5-3 s => several per 10 s
  if (Math.random() < 0.42) {
    var r = Math.random() * total, k = pool[0][0];
    for (var i = 0; i < pool.length; i++) { r -= pool[i][1]; if (r <= 0) { k = pool[i][0]; break; } }
    var pan = k === 'steps' ? (sc.walkPan || 0) : (Math.random() * 2 - 1) * 0.7;
    SFX[k](pan); sfxLog.push([k, Math.round(performance.now() / 100) / 10]); if (sfxLog.length > 30) sfxLog.shift();
  }
  if (Math.random() < 0.02) SFX.ring((Math.random() * 2 - 1) * 0.7);
}
// the wallpaper can't be touched, so keep checking that audio is running (autoplay flag on the exe)
setInterval(function () { if (AC && AC.state !== 'running') AC.resume().then(checkAudio, checkAudio); }, 5000);

window.OfficeAudio = {
  init: initAudio, resume: resumeAudio,
  ok: function () { return audioOk; },
  typeBurst: function (pan, vol) { if (audioOk) typeBurst(pan, vol); },
  ring: function (pan) { if (audioOk) phoneRing(pan); },
  chime: function (pan) { if (audioOk) chime(pan, sfxBus); },
  sfx: function (name, pan) { if (audioOk && SFX[name]) SFX[name](pan || 0); },
  scene: function (fn) { getScene = fn; },
  tick: function () { if (AC) { bgmTick(); if (performance.now() - lastPump > 900) { lastPump = performance.now(); sfxPump(); } } },
  log: function () { return sfxLog; }
};
})();
