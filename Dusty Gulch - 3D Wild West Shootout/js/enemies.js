// enemies.js - enemy type registry, model factory, spawning and AI.
// Mods add enemies with registerType(id, definition). See mods/enemytypes.js for examples.
import { THREE, scene, rand, pick, P, G, enemies, solids, ray, resolve, bx, lm } from './core.js';
import { burst, tracer } from './fx.js';
import { sfxShot, sfxTick } from './audio.js';
import { hurtPlayer, throwDynamite } from './combat.js';
const T = THREE;

export const types = {};
export function registerType(id, def) { types[id] = Object.assign({ id, scale: 1, bounty: 50, minWave: 1, weight: 10, special: false }, def); }

registerType('outlaw', {
  name: 'Outlaw', hp: 40, speed: [2.7, 3.8], pref: [9, 20], fireMin: 1.5, fireMax: 2.8, dmg: [7, 12], acc: .72,
  shirt: [0x8a2a2a, 0x3a5a7a, 0x6a6a3a, 0x7a5a3a, 0x4a3a5a, 0x9a8a6a], pants: [0x3a2a1a, 0x2a3a4a, 0x4a4030],
  hat: [0x3a2412, 0x5a3a1a, 0x2a2a2a, 0x6a5030], mask: [0xb83030, 0x2a4a8a, 0x333333]
});
registerType('boss', {
  name: 'Gang Boss', hp: 260, speed: 2.4, pref: [9, 20], fireMin: .9, fireMax: 1.6, dmg: 15, acc: .72, scale: 1.3, bounty: 500,
  special: true, boss: true, shirt: [0x222222], pants: [0x1a1a1a], hat: [0x111111], mask: [0x111111],
  build(e, mk) { mk(.36, .04, .36, 0xe8b445, 0, 1.9, 0, null, 'head'); }
});

const R = v => Array.isArray(v) ? rand(v[0], v[1]) : v;

export function makeEnemy(id) {
  const def = types[id], g = new T.Group();
  const e = {
    id, cfg: def, g, parts: [], hp: def.hp, t: rand(0, 6), strafe: Math.random() < .5 ? 1 : -1, strafeT: rand(1, 3),
    speed: R(def.speed), pref: R(def.pref || 12), dmg: R(def.dmg), fireCD: rand(1.5, 3), los: false, losT: 0,
    dead: false, deadT: 0, aim: 0, swing: 0, manual: false
  };
  const shirt = pick(def.shirt), pants = pick(def.pants), hatC = pick(def.hat), mask = pick(def.mask || [0xb83030]);
  const mk = (w, h, d, c, x, y, z, par, tag) => {
    const m = bx(w, h, d, lm(c), x, y, z, par || g); m.userData.enemy = e; m.userData.tag = tag; e.parts.push(m); return m;
  };
  e.legL = new T.Group(); e.legL.position.set(-.16, .8, 0); g.add(e.legL);
  e.legR = new T.Group(); e.legR.position.set(.16, .8, 0); g.add(e.legR);
  mk(.22, .8, .24, pants, 0, -.4, 0, e.legL, 'body'); mk(.22, .8, .24, pants, 0, -.4, 0, e.legR, 'body');
  mk(.6, .7, .34, shirt, 0, 1.15, 0, null, 'body');
  mk(.62, .12, .36, 0x2a1a0a, 0, .82, 0, null, 'body');
  mk(.16, .6, .16, shirt, -.4, 1.1, 0, null, 'body');
  e.pivot = new T.Group(); e.pivot.position.set(.4, 1.4, 0); g.add(e.pivot);
  mk(.16, .6, .16, shirt, 0, -.28, 0, e.pivot, 'body');
  mk(.07, .1, .34, 0x222222, 0, -.6, .1, e.pivot, 'body');
  mk(.3, .32, .3, 0xd9a77a, 0, 1.68, 0, null, 'head');
  mk(.32, .14, .32, mask, 0, 1.58, .01, null, 'head');
  mk(.62, .04, .62, hatC, 0, 1.86, 0, null, 'head'); mk(.34, .24, .34, hatC, 0, 1.98, 0, null, 'head');
  if (def.build) def.build(e, mk);
  g.scale.setScalar(def.scale);
  return e;
}
export function aliveCount() { let n = 0; for (const e of enemies) if (!e.dead) n++; return n; }

export function pickType(wave) {
  const pool = Object.values(types).filter(d => !d.special && d.minWave <= wave);
  let tot = 0; for (const d of pool) tot += d.weight;
  let r = Math.random() * tot;
  for (const d of pool) { r -= d.weight; if (r <= 0) return d.id; }
  return 'outlaw';
}
export function spawnEnemy(id) {
  let x = 0, z = 0, ok = false;
  for (let k = 0; k < 14 && !ok; k++) {
    const a = rand(0, 6.283), r = rand(40, 60);
    x = Math.max(-78, Math.min(78, P.pos.x + Math.cos(a) * r)); z = Math.max(-72, Math.min(52, P.pos.z + Math.sin(a) * r));
    const t = { x, z }; resolve(t, .7);
    ok = Math.hypot(t.x - x, t.z - z) < .01 && Math.hypot(x - P.pos.x, z - P.pos.z) > 28;
  }
  if (!ok) { x = pick([-1, 1]) * rand(20, 60); z = -68; }
  const e = makeEnemy(id); e.g.position.set(x, 0, z); scene.add(e.g); enemies.push(e);
  return e;
}
function hasLOS(e) {
  const o = new T.Vector3(e.g.position.x, 1.4, e.g.position.z), d = new T.Vector3(P.pos.x, P.pos.y + 1.5, P.pos.z).sub(o);
  const dist = d.length(); d.normalize();
  ray.set(o, d); ray.far = Math.max(.1, dist - .6);
  return ray.intersectObjects(solids, false).length === 0;
}
function angLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }

export function updateEnemies(dt) {
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.dead) {
      e.deadT += dt; const k = Math.min(1, e.deadT / .45);
      e.g.rotation.x = -k * Math.PI / 2; e.g.position.y = k * .15;
      if (e.deadT > 5) { scene.remove(e.g); enemies.splice(i, 1); }
      continue;
    }
    if (e.manual) { e.t += dt; continue; }
    const c = e.cfg, g = e.g, dx = P.pos.x - g.position.x, dz = P.pos.z - g.position.z, dist = Math.hypot(dx, dz) || .001;
    e.t += dt; e.losT -= dt;
    if (e.losT <= 0) { e.los = hasLOS(e); e.losT = .25 + Math.random() * .1; }
    g.rotation.y = angLerp(g.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 6));
    e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe = -e.strafe; e.strafeT = rand(1, 3); }
    let mv = 0, st = 0;
    if (c.melee) { mv = dist > 1.4 ? 1 : 0; }
    else {
      if (!e.los || dist > e.pref + 3) mv = 1; else if (dist < e.pref - 4) mv = -.7;
      if (e.los) st = e.strafe * .6;
    }
    const fx = dx / dist, fz = dz / dist, sp = e.speed * dt;
    g.position.x += (fx * mv + fz * st) * sp; g.position.z += (fz * mv - fx * st) * sp;
    for (const o of enemies) {
      if (o === e || o.dead) continue;
      const ox = g.position.x - o.g.position.x, oz = g.position.z - o.g.position.z, od = Math.hypot(ox, oz);
      if (od < 1.1 && od > .001) { g.position.x += ox / od * (1.1 - od) * .5; g.position.z += oz / od * (1.1 - od) * .5; }
    }
    const q = { x: g.position.x, z: g.position.z }; resolve(q, .5); g.position.x = q.x; g.position.z = q.z;
    const walking = mv !== 0 || st !== 0, sw = walking ? Math.sin(e.t * (c.melee ? 12 : 8)) * .7 : 0;
    e.legL.rotation.x = sw; e.legR.rotation.x = -sw;

    let targetAim = 0;
    if (c.melee) {
      if (dist < 1.9) {
        e.fireCD -= dt;
        if (e.fireCD <= 0) { e.fireCD = 1.0; e.swing = .25; hurtPlayer(e.dmg); sfxTick(300, .15); }
      } else e.fireCD = Math.min(e.fireCD, .5);
      if (e.swing > 0) { e.swing -= dt; targetAim = -1.5; }
    } else if (c.throw) {
      if (e.los && dist < c.throwMax && dist > c.throwMin) {
        e.fireCD -= dt; if (e.fireCD < .5) targetAim = -2.6;
        if (e.fireCD <= 0) {
          e.fireCD = rand(c.fireMin, c.fireMax);
          const Tt = Math.max(.5, dist / 13), sy = 1.9;
          const vel = new T.Vector3((P.pos.x - g.position.x) / Tt, ((P.pos.y + 1) - sy + .5 * 14 * Tt * Tt) / Tt, (P.pos.z - g.position.z) / Tt);
          throwDynamite(new T.Vector3(g.position.x, sy, g.position.z), vel, false, Tt + .35, 4.5, e.dmg);
          sfxTick(500, .12);
        }
      }
    } else if (e.los && dist < 60) {
      e.fireCD -= dt;
      if (e.fireCD < .7) targetAim = -1.45;
      const from = new T.Vector3(g.position.x, 1.35, g.position.z), eye = new T.Vector3(P.pos.x, P.pos.y + 1.4, P.pos.z);
      if (c.laser && e.fireCD < 1.1 && e.fireCD > 0) tracer(from, eye, 0xff2020);
      if (e.fireCD <= 0) {
        e.fireCD = rand(c.fireMin, c.fireMax) - Math.min(.6, G.wave * .04);
        const pt = Math.max(.2, Math.min(c.accMax || .65, c.acc - dist * (c.falloff === undefined ? .018 : c.falloff)))
          * (P.speed > .5 ? .8 : 1) * (P.ground ? 1 : .7) * (P.mount ? .85 : 1);
        const hit = Math.random() < pt;
        const aim = new T.Vector3(eye.x + (hit ? 0 : rand(-1.4, 1.4)), eye.y + (hit ? 0 : rand(-.6, .6)), eye.z + (hit ? 0 : rand(-1.4, 1.4)));
        tracer(from.clone().addScaledVector(aim.clone().sub(from).normalize(), .9), aim, 0xffd070);
        burst(from, 0xffc060, 3, 1.5); sfxShot(Math.max(.05, .5 - dist * .01), 500);
        if (hit) hurtPlayer(e.dmg);
      }
    }
    e.aim += (targetAim - e.aim) * Math.min(1, dt * 10); e.pivot.rotation.x = e.aim;
  }
}
