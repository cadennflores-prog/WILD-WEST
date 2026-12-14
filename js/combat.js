// combat.js - damage, kills, explosions, thrown dynamite, pickups, game over.
import { THREE, scene, $, rand, P, G, enemies, pickups, hooks, modes, solids, resolve, camera } from './core.js';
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
  burst(new T.Vector3(e.g.position.x, 1.2, e.g.position.z), 0x8a1010, 10, 3);
  const drop = e.cfg.drop === undefined ? .38 : e.cfg.drop;
  if (Math.random() < drop) dropPickup(e.g.position.x, e.g.position.z, Math.random() < .5 ? 'ammo' : 'hp');
  if (e.cfg.boss) dropPickup(e.g.position.x + 1, e.g.position.z, 'hp');
  hooks.kill.forEach(f => f(e, head));
}
export function hurtPlayer(d) {
  if (G.state !== 'play' || P.hp <= 0) return;
  P.hp -= d; sfxHurt(); G.shake = Math.min(1.2, G.shake + .5);
  const v = $('vig'); v.style.opacity = 1; setTimeout(() => v.style.opacity = 0, 120);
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

/* ---------- pickups ---------- */
export function dropPickup(x, z, type) {
  const m = type === 'ammo'
    ? new T.Mesh(new T.BoxGeometry(.45, .3, .3), new T.MeshLambertMaterial({ color: 0xd9801f, emissive: 0x552200 }))
    : new T.Mesh(new T.CylinderGeometry(.1, .14, .5, 8), new T.MeshLambertMaterial({ color: 0x3a8a3a, emissive: 0x113a11 }));
  m.position.set(x, .6, z); m.castShadow = true; scene.add(m);
  pickups.push({ m, type, t: 0, x, z });
}
export function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.t += dt; p.m.rotation.y += dt * 2; p.m.position.y = .6 + Math.sin(p.t * 3) * .1;
    if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 1.5) {
      if (p.type === 'ammo') { hooks.ammo.forEach(f => f()); toast('+ammo', 700); }
      else { P.hp = Math.min(P.maxhp, P.hp + 30); toast('+30 health', 700); }
      sfxTick(1500, .15); scene.remove(p.m); pickups.splice(i, 1);
    } else if (p.t > 35) { scene.remove(p.m); pickups.splice(i, 1); }
  }
}

/* ---------- explosions & thrown dynamite ---------- */
export function explode(pos, radius, dmg, byPlayer) {
  burst(pos, 0xffa030, 26, 7); burst(pos, 0x444444, 14, 4);
  sfxBoom(.9); G.shake = Math.min(1.2, G.shake + .6);
  if (byPlayer) {
    for (const e of enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.g.position.x - pos.x, 1 - pos.y, e.g.position.z - pos.z);
      if (d < radius) damageEnemy(e, dmg * (1 - d / radius * .6), d < radius * .4);
    }
  }
  const dp = Math.hypot(P.pos.x - pos.x, P.pos.y + 1 - pos.y, P.pos.z - pos.z);
  if (dp < radius) hurtPlayer(Math.max(4, dmg * (1 - dp / radius) * (byPlayer ? .35 : .8)));
}
const projectiles = [];
const stickMat = new T.MeshLambertMaterial({ color: 0xcc2222, emissive: 0x440000 });
export function throwDynamite(from, vel, byPlayer, fuse, radius, dmg) {
  const g = new T.Group();
  const s = new T.Mesh(new T.CylinderGeometry(.05, .05, .26, 8), stickMat); s.rotation.z = Math.PI / 2; g.add(s);
  const sp = new T.Mesh(new T.SphereGeometry(.04, 6, 6), new T.MeshBasicMaterial({ color: 0xffd040 })); sp.position.set(.15, .04, 0); g.add(sp);
  g.position.copy(from); scene.add(g);
  projectiles.push({ g, v: vel.clone(), fuse, byPlayer, radius: radius || 5, dmg: dmg || 120, spark: sp });
}
const tmp = { x: 0, z: 0 };
export function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.fuse -= dt; p.v.y -= 14 * dt;
    p.g.position.addScaledVector(p.v, dt); p.g.rotation.z += dt * 9; p.g.rotation.y += dt * 4;
    p.spark.visible = Math.sin(performance.now() * .05) > -.3;
    if (p.g.position.y < .15) { p.g.position.y = .15; p.v.y *= -.3; p.v.x *= .6; p.v.z *= .6; }
    tmp.x = p.g.position.x; tmp.z = p.g.position.z; resolve(tmp, .15);
    if (Math.abs(tmp.x - p.g.position.x) + Math.abs(tmp.z - p.g.position.z) > .001) { p.g.position.x = tmp.x; p.g.position.z = tmp.z; p.v.x *= -.4; p.v.z *= -.4; }
    if (p.fuse <= 0) { explode(p.g.position.clone(), p.radius, p.dmg, p.byPlayer); scene.remove(p.g); projectiles.splice(i, 1); }
  }
}
export function clearProjectiles() { for (const p of projectiles) scene.remove(p.g); projectiles.length = 0; }
