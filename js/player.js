// player.js - input, movement, and the weapon system.
// Mods add guns with registerWeapon(def). See mods/weapons.js for examples.
import { THREE, camera, canvas, $, rand, P, G, keys, enemies, solids, hooks, ray, resolve, lm } from './core.js';
import { burst } from './fx.js';
import { audio, sfxShot, sfxTick, sfxHit } from './audio.js';
import { damageEnemy } from './combat.js';
const T = THREE;

/* ---------- weapon registry ---------- */
export const weapons = [];
let cur = 0;
export const getWeapon = () => weapons[cur];
export function registerWeapon(w) {
  w.model = w.build(); w.model.visible = false; gunRoot.add(w.model);
  w.mag = w.magSize; w.reserve = w.startReserve;
  weapons.push(w); weapons.sort((a, b) => a.slot - b.slot);
  showWeapon();
}
function showWeapon() { weapons.forEach((w, i) => w.model.visible = i === cur); flash.position.z = -(weapons[cur] ? weapons[cur].muzzle : .4); }
export function setWeapon(i) {
  if (P.lockWeapon || i === cur || !weapons[i]) return;
  cur = i; P.reload = 0; showWeapon();
}
export function resetWeapons() { for (const w of weapons) { w.mag = w.magSize; w.reserve = w.startReserve; } cur = 0; showWeapon(); }
hooks.ammo.push(() => { for (const w of weapons) w.reserve = Math.min(w.reserveMax, w.reserve + w.pickup); });

/* arm + hand for any gun model */
export function addArm(group, x, y, z) {
  const hand = new T.Mesh(new T.BoxGeometry(.06, .07, .1), lm(0xd9a77a)); hand.position.set(x, y, z); group.add(hand);
  const sleeve = new T.Mesh(new T.BoxGeometry(.08, .09, .3), lm(0x7a4a2a)); sleeve.position.set(x + .02, y - .02, z + .2); group.add(sleeve);
}

/* ---------- first-person gun root ---------- */
export const gunRoot = new T.Group();
const GUNBASE = new T.Vector3(.2, -.2, -.42);
gunRoot.position.copy(GUNBASE); camera.add(gunRoot);
const flashLight = new T.PointLight(0xffc060, 0, 12); flashLight.position.set(.2, -.1, -.9); camera.add(flashLight);
const flash = new T.Mesh(new T.SphereGeometry(.05, 5, 5), new T.MeshBasicMaterial({ color: 0xffe090, transparent: true, opacity: .95, fog: false }));
flash.position.set(0, .02, -.4); flash.visible = false; gunRoot.add(flash);
let flashT = 0, recoil = 0;

/* ---------- default weapon: the six-shooter ---------- */
registerWeapon({
  id: 'revolver', name: 'Six-Shooter', slot: 1, magSize: 6, startReserve: 30, reserveMax: 60, pickup: 12,
  cd: .3, reloadTime: 1.8, pellets: 1, spread: .003, damage: 22, headDamage: 60, kick: 1, muzzle: .42, sound: [1, 900],
  build() {
    const g = new T.Group(), metal = lm(0x555a60), wood = lm(0x5a3418), brass = lm(0xb8903a);
    const add = (geo, m, x, y, z, rx) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; g.add(o); return o; };
    add(new T.CylinderGeometry(.018, .02, .34, 6), metal, 0, .02, -.2, Math.PI / 2);
    g.userData.drum = add(new T.CylinderGeometry(.036, .036, .09, 6), metal, 0, 0, -.02, Math.PI / 2);
    add(new T.BoxGeometry(.04, .06, .14), metal, 0, 0, .03);
    add(new T.BoxGeometry(.04, .12, .06), wood, 0, -.08, .1, .4);
    add(new T.BoxGeometry(.015, .04, .03), metal, 0, .045, .08, -.4);
    add(new T.BoxGeometry(.01, .02, .01), brass, 0, .04, -.36);
    addArm(g, 0, -.08, .11);
    return g;
  }
});

/* ---------- input ---------- */
let mouseDown = false, lockMode = false, rightDown = false;
export const isLocked = () => lockMode;
export function tryLock() { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
export function setPaused(v) { G.paused = v; $('pause').classList.toggle('on', v); if (!v && !lockMode) tryLock(); }
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (G.state !== 'play') return;
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyQ' && G.deadeye <= 0 && G.charge >= 100) { G.deadeye = 4; G.charge = 0; }
  if ($('settings').classList.contains('on')) return;
  if (e.code === 'KeyP' || (e.code === 'Escape' && !lockMode)) setPaused(!G.paused);
  if (/^Digit[1-9]$/.test(e.code)) { const n = +e.code.slice(5) - 1; setWeapon(weapons.findIndex(w => w.slot === n + 1)); }
  hooks.key.forEach(f => f(e.code));
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('wheel', e => {
  if (G.state !== 'play' || G.paused || weapons.length < 2) return;
  setWeapon((cur + (e.deltaY > 0 ? 1 : weapons.length - 1)) % weapons.length);
});
canvas.addEventListener('mousedown', e => {
  if (G.state !== 'play' || G.paused) return;
  audio();
  if (e.button === 2) { rightDown = true; return; }
  if (e.button === 0) { mouseDown = true; if (!lockMode) tryLock(); }
});
addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; if (e.button === 2) rightDown = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (G.state !== 'play' || G.paused) return;
  if (lockMode || rightDown) { P.yaw -= e.movementX * .0022; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - e.movementY * .0022)); }
});
document.addEventListener('pointerlockchange', () => {
  const was = lockMode; lockMode = document.pointerLockElement === canvas;
  if (was && !lockMode && G.state === 'play' && !G.paused) setPaused(true);
});
export function releaseTrigger() { mouseDown = false; }

/* ---------- shooting ---------- */
export function startReload() {
  const w = getWeapon();
  if (P.reload > 0 || w.mag >= w.magSize || w.reserve <= 0) return;
  P.reload = w.reloadTime; sfxTick(500, .15);
}
// reusable scratch objects: nothing is allocated per shot
const _o = new T.Vector3(), _d = new T.Vector3(), _base = new T.Vector3(), targets = [];
const hitEl = $('hit'); let hitT = 0;
function shoot() {
  const w = getWeapon();
  if (P.cd > 0 || P.reload > 0) return;
  if (w.mag <= 0) { sfxTick(900, .12); P.cd = .3; if (w.reserve > 0) startReload(); return; }
  for (const f of hooks.beforeFire) if (f(w) === false) return;
  w.mag--; P.cd = w.cd; recoil = w.kick; flashT = .06; G.shake = Math.min(1, G.shake + .15 * w.kick);
  if (w.sound) sfxShot(w.sound[0], w.sound[1]);
  if (w.fire) w.fire(w); else hitscan(w);
  if (w.mag === 0 && w.reserve > 0) setTimeout(() => { if (G.state === 'play' && getWeapon() === w) startReload(); }, 350);
}
function hitscan(w) {
  const spread = w.spread + (P.speed > .5 ? .01 : 0) + (P.ground ? 0 : .02) + (P.mount && P.speed > .5 ? .012 : 0);
  camera.getWorldPosition(_o); camera.getWorldDirection(_base);
  targets.length = 0;
  for (let i = 0; i < solids.length; i++) targets.push(solids[i]);
  for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (!e.dead) for (let j = 0; j < e.parts.length; j++) targets.push(e.parts[j]); }
  let marker = null;
  for (let i = 0; i < w.pellets; i++) {
    _d.copy(_base); _d.x += rand(-spread, spread); _d.y += rand(-spread, spread); _d.z += rand(-spread, spread); _d.normalize();
    ray.set(_o, _d); ray.far = w.range || 140;
    const hits = ray.intersectObjects(targets, false);
    if (!hits.length) continue;
    const h = hits[0], en = h.object.userData.enemy;
    if (en && !en.dead) {
      const head = h.object.userData.tag === 'head';
      const fall = w.falloff ? Math.max(.15, 1 - h.distance / w.falloff) : 1;
      burst(h.point.x, h.point.y, h.point.z, 0xa01818, 4, 2.5);
      damageEnemy(en, (head ? w.headDamage : w.damage) * fall * (en.cfg.boss && head ? .7 : 1), head);
      marker = marker === 'head' ? 'head' : (head ? 'head' : 'body');
    } else burst(h.point.x, h.point.y, h.point.z, 0xe8c48a, 3, 2.5);
  }
  if (marker) {
    sfxHit(marker === 'head');
    hitEl.className = 'on' + (marker === 'head' ? ' head' : ''); hitT = .09;
  }
}

/* ---------- per-frame ---------- */
export function updatePlayer(dt) {
  const w = getWeapon(), m = P.mount;
  if (keys.ArrowLeft) P.yaw += 1.9 * dt; if (keys.ArrowRight) P.yaw -= 1.9 * dt;
  if (keys.ArrowUp) P.pitch = Math.min(1.45, P.pitch + 1.5 * dt); if (keys.ArrowDown) P.pitch = Math.max(-1.45, P.pitch - 1.5 * dt);
  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const shift = keys.ShiftLeft || keys.ShiftRight;
  const sp = P.frozen ? 0 : (m ? (shift ? m.speed * 1.35 : m.speed) : (shift ? 8.2 : 5));
  let mx = -Math.sin(P.yaw) * f + Math.cos(P.yaw) * s, mz = -Math.cos(P.yaw) * f - Math.sin(P.yaw) * s;
  const l = Math.hypot(mx, mz); if (l > 0) { mx /= l; mz /= l; }
  P.speed = (l > 0 && !P.frozen) ? sp : 0;
  P.pos.x += mx * sp * dt; P.pos.z += mz * sp * dt;
  if (keys.Space && P.ground && !P.frozen && !m) { P.vy = 6.2; P.ground = false; }
  P.vy -= 18 * dt; P.pos.y += P.vy * dt; if (P.pos.y <= 0) { P.pos.y = 0; P.vy = 0; P.ground = true; }
  resolve(P.pos, m ? m.radius : .5);
  P.pos.x = Math.max(-85, Math.min(85, P.pos.x)); P.pos.z = Math.max(-72, Math.min(55, P.pos.z));
  if (P.cd > 0) P.cd -= dt;
  if (hitT > 0) { hitT -= dt; if (hitT <= 0) hitEl.className = ''; }
  if (P.reload > 0) {
    P.reload -= dt;
    if (P.reload <= 0) { const take = Math.min(w.magSize - w.mag, w.reserve); w.mag += take; w.reserve -= take; P.reload = 0; sfxTick(800, .15); }
  }
  if (mouseDown) shoot();
  G.shake = Math.max(0, G.shake - dt * 3);
  const moving = l > 0 && !P.frozen && P.ground;
  const bob = moving ? Math.sin(performance.now() * .011 * (sp > 6 ? 1.4 : 1)) * (m ? .08 : .04) : 0;
  camera.position.set(P.pos.x, P.pos.y + (m ? m.eye : 1.7) + bob, P.pos.z);
  camera.rotation.y = P.yaw + (Math.random() - .5) * G.shake * .02;
  camera.rotation.x = P.pitch + (Math.random() - .5) * G.shake * .02;
  recoil = Math.max(0, recoil - dt * 6);
  const rl = P.reload > 0 ? Math.sin(Math.min(1, (w.reloadTime - P.reload) / w.reloadTime) * Math.PI) : 0;
  gunRoot.position.set(GUNBASE.x, GUNBASE.y - rl * .22 + (moving ? Math.sin(performance.now() * .009) * .006 : 0), GUNBASE.z + recoil * .08);
  gunRoot.rotation.set(recoil * .45 + rl * .5, 0, rl * -.6);
  if (w.model.userData.drum && P.reload > 0) w.model.userData.drum.rotation.y += dt * 14;
  if (flashT > 0) { flashT -= dt; flashLight.intensity = 3; flash.visible = true; } else { flashLight.intensity = 0; flash.visible = false; }
}
