// main.js - boots the game, wires the menus and runs the loop.
// Modules: core (state) · world · fx · audio · combat · enemies · player · ui
// Mods:    mods/waves (survival mode) · mods/duel (duel mode) · mods/weapons · mods/horse · mods/enemytypes
import { THREE, scene, camera, renderer, sky, sun, sunDir, $, P, G, enemies, hooks, modes } from './core.js';
import { updateWorld, updateChunks } from './world.js';
import { initSettings, getDistance } from './settings.js';
import { updateFX, clearFX } from './fx.js';
import { audio } from './audio.js';
import { updatePickups, updateProjectiles, clearProjectiles, clearPickups } from './combat.js';
import { updateEnemies } from './enemies.js';
import { updatePlayer, resetWeapons, tryLock, setPaused, releaseTrigger, gunRoot } from './player.js';
import { updateHUD } from './ui.js';
import './mods/waves.js';
import './mods/weapons.js';
import './mods/enemytypes.js';
import './mods/horse.js';
import './mods/duel.js';

function resetGame() {
  for (let i = 0; i < enemies.length; i++) scene.remove(enemies[i].g); enemies.length = 0;
  clearPickups(); $('vig').style.opacity = 0;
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
initSettings();
$('resumeBtn').onclick = () => { audio(); setPaused(false); };

/* ---------- FPS counter (press F to hide/show) ---------- */
const fpsEl = $('fps'); let fpsOn = true, fpsFrames = 0, fpsAcc = 0, fpsWorst = 0;
addEventListener('keydown', e => { if (e.code === 'KeyF') { fpsOn = !fpsOn; fpsEl.style.display = fpsOn ? 'block' : 'none'; } });
function fpsTick(rawDt) {
  fpsFrames++; fpsAcc += rawDt; if (rawDt > fpsWorst) fpsWorst = rawDt;
  if (fpsAcc >= .5) {
    if (fpsOn) {
      const r = renderer.info.render;
      fpsEl.textContent = Math.round(fpsFrames / fpsAcc) + ' FPS · ' + (fpsAcc / fpsFrames * 1000).toFixed(1) + ' ms (worst ' + (fpsWorst * 1000).toFixed(0) + ') · ' + r.calls + ' draws · ' + (r.triangles / 1000).toFixed(0) + 'k tris';
    }
    fpsFrames = 0; fpsAcc = 0; fpsWorst = 0;
  }
}

const clock = new THREE.Clock();
let frameNo = 0;
function frame() {
  requestAnimationFrame(frame);
  const rawDt = clock.getDelta();       // true frame time, for the FPS counter
  fpsTick(rawDt);
  const raw = Math.min(rawDt, .05);     // clamped step for the simulation
  if (G.state === 'play' && !G.paused) {
    if (G.deadeye > 0) G.deadeye = Math.max(0, G.deadeye - raw);
    G.ts += ((G.deadeye > 0 ? .3 : 1) - G.ts) * Math.min(1, raw * 8);
    const dt = raw * G.ts;
    updatePlayer(raw);
    modes[G.mode].update(dt);
    updateEnemies(dt); updatePickups(raw); updateProjectiles(dt); updateFX(dt);
    for (let i = 0; i < hooks.update.length; i++) hooks.update[i](dt, raw);
    updateHUD();
  } else if (G.state !== 'play') {
    const t = performance.now() * .00008;
    camera.position.set(Math.sin(t) * 6, 2.2, 34 - Math.cos(t) * 4); camera.rotation.set(-.05, Math.sin(t * 1.7) * .35, 0);
    updateFX(raw);
  }
  gunRoot.visible = G.state === 'play';
  updateWorld(raw);
  updateChunks(camera, getDistance());
  // Snap the light to a 1-unit grid so the shadow map does not shimmer while the player moves
  const sx = Math.round(P.pos.x), sz = Math.round(P.pos.z);
  sun.position.set(sx + sunDir.x * 80, sunDir.y * 80, sz + sunDir.z * 80);
  sun.target.position.set(sx, 0, sz);
  renderer.shadowMap.needsUpdate = (frameNo++ & 1) === 0;   // refresh shadows at half rate
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
}
camera.position.set(0, 2.2, 34);
frame();
