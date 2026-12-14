// audio.js - tiny synthesized sound effects (no audio files needed).
let AC = null, master = null;
export function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = .55; master.connect(AC.destination);
      wind();
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') { try { AC.resume(); } catch (e) {} }
}
function nbuf(dur) {
  const b = AC.createBuffer(1, Math.max(1, (AC.sampleRate * dur) | 0), AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function wind() {
  const s = AC.createBufferSource(); s.buffer = nbuf(4); s.loop = true;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 450; f.Q.value = .6;
  const g = AC.createGain(); g.gain.value = .05;
  const lfo = AC.createOscillator(); lfo.frequency.value = .12;
  const lg = AC.createGain(); lg.gain.value = .035; lfo.connect(lg); lg.connect(g.gain);
  s.connect(f); f.connect(g); g.connect(master); s.start(); lfo.start();
}
export function sfxShot(vol, low) {
  if (!AC) return; const t = AC.currentTime;
  const n = AC.createBufferSource(); n.buffer = nbuf(.4);
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(low * 3, t); f.frequency.exponentialRampToValueAtTime(180, t + .32);
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .38);
  n.connect(f); f.connect(g); g.connect(master); n.start(t);
  const o = AC.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(38, t + .16);
  const og = AC.createGain(); og.gain.setValueAtTime(vol * .9, t); og.gain.exponentialRampToValueAtTime(.001, t + .22);
  o.connect(og); og.connect(master); o.start(t); o.stop(t + .25);
}
export function sfxBoom(vol) {
  if (!AC) return; const t = AC.currentTime;
  const n = AC.createBufferSource(); n.buffer = nbuf(1);
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(70, t + .9);
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .95);
  n.connect(f); f.connect(g); g.connect(master); n.start(t);
  const o = AC.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(25, t + .5);
  const og = AC.createGain(); og.gain.setValueAtTime(vol, t); og.gain.exponentialRampToValueAtTime(.001, t + .6);
  o.connect(og); og.connect(master); o.start(t); o.stop(t + .65);
}
export function sfxTick(freq, vol) {
  if (!AC) return; const t = AC.currentTime;
  const o = AC.createOscillator(); o.type = 'square'; o.frequency.value = freq || 1200;
  const g = AC.createGain(); g.gain.setValueAtTime(vol || .12, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + .06);
}
export function sfxHit(head) { sfxTick(head ? 1800 : 700, .18); }
export function sfxHurt() {
  if (!AC) return; const t = AC.currentTime;
  const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(50, t + .25);
  const g = AC.createGain(); g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .3);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + .32);
}
