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

window.OfficeAudio = {
  init: initAudio, resume: resumeAudio,
  ok: function () { return audioOk; },
  typeBurst: function (pan, vol) { if (audioOk) typeBurst(pan, vol); },
  ring: function (pan) { if (audioOk) phoneRing(pan); },
  chime: function (pan) { if (audioOk) chime(pan); }
};
})();
