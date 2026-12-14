// main.js - boots the game, wires the menus and runs the loop.
// Modules: core (state) · world · fx · audio · combat · enemies · player · ui
// Mods:    mods/waves (survival mode) · mods/duel (duel mode) · mods/weapons · mods/horse · mods/enemytypes
import { THREE, scene, camera, renderer, sky, sun, sunDir, $, P, G, enemies, pickups, hooks, modes } from './core.js';
import { updateWorld } from './world.js';
import { updateFX, clearFX } from './fx.js';
import { audio } from './audio.js';
import { updatePickups, updateProjectiles, clearProjectiles } from './combat.js';
import { updateEnemies } from './enemies.js';
import { updatePlayer, resetWeapons, tryLock, setPaused, releaseTrigger, gunRoot } from './player.js';
import { updateHUD } from './ui.js';
import './mods/waves.js';
import './mods/weapons.js';
import './mods/enemytypes.js';
import './mods/horse.js';
import './mods/duel.js';

function resetGame() {
  for (const e of enemies) scene.remove(e.g); enemies.length = 0;
  for (const p of pickups) scene.remove(p.m); pickups.length = 0;
  clearFX(); clearProjectiles();
  Object.assign(P, { hp: 100, vy: 0, yaw: 0, pitch: 0, ground: true, cd: 0, reload: 0, mount: null, frozen: false, lockWeapon: false });
  P.pos.set(0, 0, 34);
  Object.assign(G, { wave: 0, toSpawn: 0, spawnT: 1, between: 1.5, bounty: 0, kills: 0, charge: 0, deadeye: 0, ts: 1, bossPending: false, shake: 0 });
  resetWeapons();
  hooks.reset.forEach(f => f());
}
function begin(mode) {
  releaseTrigger(); resetGame();
  G.mode = mode; G.state = 'play'; G.paused = false;
  modes[mode].start();
  for (const id of ['menu', 'over', 'pause']) $(id).classList.remove('on');
  $('hud').style.display = 'block';
  tryLock();
}
$('startBtn').onclick = () => { audio(); begin('waves'); };
$('duelBtn').onclick = () => { audio(); begin('duel'); };
$('againBtn').onclick = () => { audio(); begin(G.mode); };
$('menuBtn').onclick = () => { G.state = 'menu'; $('over').classList.remove('on'); $('hud').style.display = 'none'; $('menu').classList.add('on'); };
$('resumeBtn').onclick = () => { audio(); setPaused(false); };

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const raw = Math.min(clock.getDelta(), .05);
  if (G.state === 'play' && !G.paused) {
    if (G.deadeye > 0) G.deadeye = Math.max(0, G.deadeye - raw);
    G.ts += ((G.deadeye > 0 ? .3 : 1) - G.ts) * Math.min(1, raw * 8);
    const dt = raw * G.ts;
    updatePlayer(raw);
    modes[G.mode].update(dt);
    updateEnemies(dt); updatePickups(raw); updateProjectiles(dt); updateFX(dt);
    hooks.update.forEach(f => f(dt, raw));
    updateHUD();
  } else if (G.state !== 'play') {
    const t = performance.now() * .00008;
    camera.position.set(Math.sin(t) * 6, 2.2, 34 - Math.cos(t) * 4); camera.rotation.set(-.05, Math.sin(t * 1.7) * .35, 0);
    updateFX(raw);
  }
  gunRoot.visible = G.state === 'play';
  updateWorld(raw);
  sun.position.set(P.pos.x + sunDir.x * 80, sunDir.y * 80, P.pos.z + sunDir.z * 80);
  sun.target.position.set(P.pos.x, 0, P.pos.z);
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
}
camera.position.set(0, 2.2, 34);
frame();
