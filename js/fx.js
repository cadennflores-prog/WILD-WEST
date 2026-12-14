// fx.js - pooled particles and tracers, plus on-screen toasts and banners.
// Nothing here allocates meshes, geometries or vectors while the game runs: everything is pre-built
// and recycled. Positions are passed as plain numbers (x, y, z) instead of Vector3 objects.
import { THREE, scene, $, rand } from './core.js';
const T = THREE;

/* ---------- particle pool ---------- */
const MAXP = 160;
const pGeo = new T.BoxGeometry(.09, .09, .09), pMats = {};
const pmat = c => pMats[c] || (pMats[c] = new T.MeshBasicMaterial({ color: c }));
const pool = [], active = [];
for (let i = 0; i < MAXP; i++) {
  const m = new T.Mesh(pGeo, pmat(0xffffff)); m.visible = false; m.frustumCulled = false; scene.add(m);
  pool.push({ m, vx: 0, vy: 0, vz: 0, life: 0 });
}
const FREE = [];                      // indices of idle particles
for (let i = MAXP - 1; i >= 0; i--) FREE.push(i);
const PMAX = .7;

export function burst(x, y, z, color, n, spd) {
  const mat = pmat(color);
  for (let i = 0; i < n && FREE.length; i++) {
    const idx = FREE.pop(), p = pool[idx], k = spd * rand(.4, 1);
    p.m.material = mat; p.m.position.set(x, y, z); p.m.scale.setScalar(1); p.m.visible = true;
    p.vx = rand(-1, 1) * k; p.vy = rand(.2, 1.4) * k; p.vz = rand(-1, 1) * k; p.life = rand(.35, PMAX); p.idx = idx;
    active.push(p);
  }
}

/* ---------- tracer pool ---------- */
const MAXT = 24, tracePool = [], traceActive = [], TFREE = [];
for (let i = 0; i < MAXT; i++) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
  const l = new T.Line(geo, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9 }));
  l.visible = false; l.frustumCulled = false; scene.add(l);
  tracePool.push({ l, life: 0, idx: i }); TFREE.push(i);
}
export function tracer(ax, ay, az, bx, by, bz, color) {
  if (!TFREE.length) return;
  const t = tracePool[TFREE.pop()], a = t.l.geometry.attributes.position;
  a.setXYZ(0, ax, ay, az); a.setXYZ(1, bx, by, bz); a.needsUpdate = true;
  t.l.material.color.setHex(color || 0xffe9a0); t.l.visible = true; t.life = .09; traceActive.push(t);
}

export function updateFX(dt) {
  for (let i = active.length - 1; i >= 0; i--) {
    const p = active[i], m = p.m; p.life -= dt; p.vy -= 9 * dt;
    m.position.x += p.vx * dt; m.position.y += p.vy * dt; m.position.z += p.vz * dt;
    if (m.position.y < .03) { m.position.y = .03; p.vx *= .5; p.vy *= .5; p.vz *= .5; }
    m.scale.setScalar(Math.max(.01, p.life / PMAX));
    if (p.life <= 0) { m.visible = false; FREE.push(p.idx); active[i] = active[active.length - 1]; active.pop(); }
  }
  for (let i = traceActive.length - 1; i >= 0; i--) {
    const t = traceActive[i]; t.life -= dt;
    if (t.life <= 0) { t.l.visible = false; TFREE.push(t.idx); traceActive[i] = traceActive[traceActive.length - 1]; traceActive.pop(); }
  }
}
export function clearFX() {
  for (const p of active) { p.m.visible = false; FREE.push(p.idx); } active.length = 0;
  for (const t of traceActive) { t.l.visible = false; TFREE.push(t.idx); } traceActive.length = 0;
}

/* ---------- toasts & banners (DOM; only on events, never per frame) ---------- */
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
