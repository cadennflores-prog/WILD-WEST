// fx.js - particles, tracers, on-screen toasts and banners.
import { THREE, scene, $, rand } from './core.js';
const T = THREE;

const pGeo = new T.BoxGeometry(.09, .09, .09), pMats = {};
const pmat = c => pMats[c] || (pMats[c] = new T.MeshBasicMaterial({ color: c }));
const parts = [], tracers = [];

export function burst(pos, color, n, spd) {
  for (let i = 0; i < n; i++) {
    const m = new T.Mesh(pGeo, pmat(color)); m.position.copy(pos); scene.add(m);
    parts.push({ m, v: new T.Vector3(rand(-1, 1), rand(.2, 1.4), rand(-1, 1)).multiplyScalar(spd * rand(.4, 1)), life: rand(.35, .7), max: .7 });
  }
}
export function tracer(a, b, color) {
  const geo = new T.BufferGeometry().setFromPoints([a, b]);
  const l = new T.Line(geo, new T.LineBasicMaterial({ color: color || 0xffe9a0, transparent: true, opacity: .9 }));
  scene.add(l); tracers.push({ l, life: .09 });
}
export function updateFX(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; p.v.y -= 9 * dt; p.m.position.addScaledVector(p.v, dt);
    if (p.m.position.y < .03) { p.m.position.y = .03; p.v.multiplyScalar(.5); }
    p.m.scale.setScalar(Math.max(.01, p.life / p.max));
    if (p.life <= 0) { scene.remove(p.m); parts.splice(i, 1); }
  }
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i]; t.life -= dt;
    if (t.life <= 0) { scene.remove(t.l); t.l.geometry.dispose(); t.l.material.dispose(); tracers.splice(i, 1); }
  }
}
export function clearFX() {
  for (const p of parts) scene.remove(p.m); parts.length = 0;
  for (const t of tracers) { scene.remove(t.l); t.l.geometry.dispose(); t.l.material.dispose(); } tracers.length = 0;
}

export function toast(txt, ms) {
  const b = document.createElement('div'); b.textContent = txt;
  b.style.cssText = 'position:absolute;left:50%;top:42%;transform:translate(-50%,0);font-family:Rye,Georgia,serif;color:#f2c95c;text-shadow:0 2px 3px #000;font-size:20px;transition:all .7s;opacity:1;pointer-events:none';
  $('hud').appendChild(b);
  requestAnimationFrame(() => { b.style.transform = 'translate(-50%,-40px)'; b.style.opacity = '0'; });
  setTimeout(() => b.remove(), ms || 700);
}
let bannerT = 0;
export function banner(txt, sub, ms) {
  const el = $('banner');
  el.innerHTML = txt + (sub ? '<small>' + sub + '</small>' : '');
  el.style.opacity = 1; clearTimeout(bannerT);
  bannerT = setTimeout(() => el.style.opacity = 0, ms || 2600);
}
