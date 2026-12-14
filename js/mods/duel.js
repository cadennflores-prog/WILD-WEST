// mods/duel.js - "Duel" game mode: a quick-draw showdown. Wait for DRAW!, then shoot first.
import { THREE, scene, P, G, enemies, modes, hooks } from '../core.js';
import { banner, toast, burst, tracer } from '../fx.js';
import { sfxShot, sfxTick } from '../audio.js';
import { registerType, makeEnemy } from '../enemies.js';
import { hurtPlayer } from '../combat.js';
import { rand, pick } from '../core.js';
import { setWeapon } from '../player.js';
const T = THREE;

registerType('duelist', {
  name: 'Gunslinger', hp: 30, speed: 0, pref: 0, dmg: 45, bounty: 150, drop: 0, charge: 0, special: true, scale: 1.05,
  shirt: [0x2a2a30, 0x4a2a2a, 0x2a3a4a], pants: [0x1a1a1a], hat: [0x111111, 0x2a1a0a], mask: [0xb83030, 0x222222]
});
const NAMES = ['Rattlesnake Ruth', 'Dusty Dan', 'Mad Mabel', 'One-Eye Ollie', 'The Silver Kid', 'Iron Jack', 'Slim Jed', 'Calico Kate'];
const D = { st: 'idle', t: 0, foe: null, react: 0, shots: 0, name: '' };

function nextRound() {
  G.wave++; D.name = pick(NAMES);
  if (D.foe) { scene.remove(D.foe.g); const i = enemies.indexOf(D.foe); if (i >= 0) enemies.splice(i, 1); }
  const e = makeEnemy('duelist'); e.manual = true; e.hp = 30 + G.wave * 5;
  e.g.position.set(0, 0, -8); e.g.rotation.y = 0; scene.add(e.g); enemies.push(e);
  D.foe = e; D.st = 'wait'; D.t = rand(2.2, 4.8); D.shots = 0;
  D.react = Math.max(.3, .8 - G.wave * .07) + rand(0, .18);
  P.pos.set(0, 0, 12); P.yaw = 0; P.pitch = 0;
  banner('Duel ' + G.wave + ': ' + D.name, 'Steady...', 2200);
}
hooks.beforeFire.push(() => {
  if (G.mode === 'duel' && D.st === 'wait') { P.cd = 1.4; toast('Too early!', 900); sfxTick(200, .2); return false; }
});
hooks.reset.push(() => { D.foe = null; D.st = 'idle'; });
hooks.kill.push(e => {
  if (G.mode === 'duel' && e === D.foe) { D.st = 'won'; D.t = 2.6; banner('Duel won!', D.name + ' bites the dust', 2200); P.hp = Math.min(P.maxhp, P.hp + 25); }
});

modes.duel = {
  start() {
    Object.assign(G, { wave: 0, toSpawn: 0, between: 0 });
    P.frozen = true; P.lockWeapon = false; setWeapon(0); P.lockWeapon = true;
    nextRound();
  },
  update(dt) {
    const e = D.foe; if (!e) return;
    if (D.st === 'wait') {
      D.t -= dt;
      if (D.t <= 0) { D.st = 'draw'; D.t = D.react; banner('DRAW!', '', 1200); sfxTick(1600, .25); }
    } else if (D.st === 'draw') {
      D.t -= dt;
      e.pivot.rotation.x += (((D.t < .18 || D.shots > 0) ? -1.45 : 0) - e.pivot.rotation.x) * Math.min(1, dt * 14);
      if (D.t <= 0 && !e.dead) {
        const first = D.shots === 0; D.shots++; D.t = .85;
        const hit = Math.random() < Math.min(.85, (first ? .55 : .6) + G.wave * .04);
        const tx = P.pos.x + (hit ? 0 : rand(-1.2, 1.2)), ty = 1.4, tz = P.pos.z;
        const dx = tx, dy = ty - 1.35, dz = tz + 8, dl = Math.hypot(dx, dy, dz) || 1;
        tracer(dx / dl * .9, 1.35 + dy / dl * .9, -8 + dz / dl * .9, tx, ty, tz, 0xffd070);
        burst(0, 1.35, -8, 0xffc060, 3, 1.5); sfxShot(.6, 600);
        if (hit) hurtPlayer(e.cfg.dmg);
      }
    } else if (D.st === 'won') {
      D.t -= dt; if (D.t <= 0) nextRound();
    }
  },
  overLabel: () => 'duel ' + G.wave
};
