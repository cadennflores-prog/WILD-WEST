// combat.js - damage, kills, explosions, pooled dynamite, pooled pickups, game over.
import { THREE, scene, $, rand, P, G, enemies, pickups, hooks, modes, resolve } from './core.js';
import { burst, toast } from './fx.js';
import { sfxBoom, sfxHurt, sfxTick } from './audio.js';
const T = THREE;

export function damageEnemy(e, dmg, head) {
  if (e.dead) return;
  e.hp -= dmg; e.aim = 0; e.fireCD = Math.max(e.fireCD, .7);
  if (e.hp <= 0) killEnemy(e, head);
}
export function killEnemy(e, head) {
  e.dead = true; e.deadT = 0; G.kills++;
  const base = e.cfg.bounty, val = (head && !e.cfg.boss) ? base * 2 : base;
  G.bounty += val; G.charge = Math.min(100, G.charge + (e.cfg.charge || 18));
  toast(head ? 'Headshot! +$' + val : (e.cfg.boss ? 'Boss down! +$' + val : '+$' + val), 700);
  burst(e.g.position.x, 1.2, e.g.position.z, 0x8a1010, 10, 3);
  const drop = e.cfg.drop === undefined ? .38 : e.cfg.drop;
  if (Math.random() < drop) dropPickup(e.g.position.x, e.g.position.z, Math.random() < .5 ? 'ammo' : 'hp');
  if (e.cfg.boss) dropPickup(e.g.position.x + 1, e.g.position.z, 'hp');
  hooks.kill.forEach(f => f(e, head));
}
const vigEl = $('vig'); let vigT = 0;
export function hurtPlayer(d) {
  if (G.state !== 'play' || P.hp <= 0) return;
  P.hp -= d; sfxHurt(); G.shake = Math.min(1.2, G.shake + .5);
  vigEl.style.opacity = 1; vigT = .12;
  if (P.hp <= 0) { P.hp = 0; gameOver(); }
}
let best = 0; try { best = +localStorage.getItem('dustyGulchBest') || 0; } catch (e) {}
export function gameOver() {
  G.state = 'over';
  if (document.pointerLockElement) document.exitPointerLock();
  if (G.bounty > best) { best = G.bounty; try { localStorage.setItem('dustyGulchBest', best); } catch (e) {} }
  const m = modes[G.mode];
  $('oWave').textContent = m && m.overLabel ? m.overLabel() : 'the end';
  $('oKills').textContent = G.kills; $('oBounty').textContent = '$' + G.bounty; $('oBest').textContent = '$' + best;
  $('over').classList.add('on');
}

/* ---------- pickups (pooled: meshes are reused, shared geometry/material) ---------- */
const pkGeo = { ammo: new T.BoxGeometry(.45, .3, .3), hp: new T.CylinderGeometry(.1, .14, .5, 6) };
const pkMat = {
  ammo: new T.MeshLambertMaterial({ color: 0xd9801f, emissive: 0x552200 }),
  hp: new T.MeshLambertMaterial({ color: 0x3a8a3a, emissive: 0x113a11 })
};
const pkFree = { ammo: [], hp: [] };
export function dropPickup(x, z, type) {
  let m = pkFree[type].pop();
  if (!m) { m = new T.Mesh(pkGeo[type], pkMat[type]); m.castShadow = true; scene.add(m); }
  m.visible = true; m.position.set(x, .6, z);
  pickups.push({ m, type, t: 0, x, z });
}
function releasePickup(i) {
  const p = pickups[i]; p.m.visible = false; pkFree[p.type].push(p.m);
  pickups[i] = pickups[pickups.length - 1]; pickups.pop();
}
export function clearPickups() { for (let i = pickups.length - 1; i >= 0; i--) releasePickup(i); }
export function updatePickups(dt) {
  if (vigT > 0) { vigT -= dt; if (vigT <= 0) vigEl.style.opacity = 0; }
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.t += dt; p.m.rotation.y += dt * 2; p.m.position.y = .6 + Math.sin(p.t * 3) * .1;
    if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 1.5) {
      if (p.type === 'ammo') { hooks.ammo.forEach(f => f()); toast('+ammo', 700); }
      else { P.hp = Math.min(P.maxhp, P.hp + 30); toast('+30 health', 700); }
      sfxTick(1500, .15); releasePickup(i);
    } else if (p.t > 35) releasePickup(i);
  }
}

/* ---------- explosions ---------- */
export function explode(px, py, pz, radius, dmg, byPlayer) {
  burst(px, py, pz, 0xffa030, 26, 7); burst(px, py, pz, 0x444444, 14, 4);
  sfxBoom(.9); G.shake = Math.min(1.2, G.shake + .6);
  if (byPlayer) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]; if (e.dead) continue;
      const d = Math.hypot(e.g.position.x - px, 1 - py, e.g.position.z - pz);
      if (d < radius) damageEnemy(e, dmg * (1 - d / radius * .6), d < radius * .4);
    }
  }
  const dp = Math.hypot(P.pos.x - px, P.pos.y + 1 - py, P.pos.z - pz);
  if (dp < radius) hurtPlayer(Math.max(4, dmg * (1 - dp / radius) * (byPlayer ? .35 : .8)));
}

/* ---------- thrown dynamite (pool of 16 pre-built sticks) ---------- */
const stickGeo = new T.CylinderGeometry(.05, .05, .26, 6), sparkGeo = new T.SphereGeometry(.04, 4, 4);
const stickMat = new T.MeshLambertMaterial({ color: 0xcc2222, emissive: 0x440000 }), sparkMat = new T.MeshBasicMaterial({ color: 0xffd040 });
const MAXD = 16, dPool = [], dFree = [], dActive = [];
for (let i = 0; i < MAXD; i++) {
  const g = new T.Group(), s = new T.Mesh(stickGeo, stickMat); s.rotation.z = Math.PI / 2; g.add(s);
  const sp = new T.Mesh(sparkGeo, sparkMat); sp.position.set(.15, .04, 0); g.add(sp);
  g.visible = false; scene.add(g);
  dPool.push({ g, spark: sp, vx: 0, vy: 0, vz: 0, fuse: 0, byPlayer: false, radius: 5, dmg: 120, idx: i }); dFree.push(i);
}
export function throwDynamite(x, y, z, vx, vy, vz, byPlayer, fuse, radius, dmg) {
  if (!dFree.length) return;
  const p = dPool[dFree.pop()];
  p.g.position.set(x, y, z); p.g.visible = true;
  p.vx = vx; p.vy = vy; p.vz = vz; p.fuse = fuse; p.byPlayer = byPlayer; p.radius = radius || 5; p.dmg = dmg || 120;
  dActive.push(p);
}
const tmp = { x: 0, z: 0 };
export function updateProjectiles(dt) {
  for (let i = dActive.length - 1; i >= 0; i--) {
    const p = dActive[i], g = p.g; p.fuse -= dt; p.vy -= 14 * dt;
    g.position.x += p.vx * dt; g.position.y += p.vy * dt; g.position.z += p.vz * dt;
    g.rotation.z += dt * 9; g.rotation.y += dt * 4;
    p.spark.visible = Math.sin(performance.now() * .05) > -.3;
    if (g.position.y < .15) { g.position.y = .15; p.vy *= -.3; p.vx *= .6; p.vz *= .6; }
    tmp.x = g.position.x; tmp.z = g.position.z; resolve(tmp, .15);
    if (Math.abs(tmp.x - g.position.x) + Math.abs(tmp.z - g.position.z) > .001) { g.position.x = tmp.x; g.position.z = tmp.z; p.vx *= -.4; p.vz *= -.4; }
    if (p.fuse <= 0) {
      explode(g.position.x, g.position.y, g.position.z, p.radius, p.dmg, p.byPlayer);
      g.visible = false; dFree.push(p.idx); dActive[i] = dActive[dActive.length - 1]; dActive.pop();
    }
  }
}
export function clearProjectiles() { for (const p of dActive) { p.g.visible = false; dFree.push(p.idx); } dActive.length = 0; }
