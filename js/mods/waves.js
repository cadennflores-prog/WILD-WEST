// mods/waves.js - the default "Survival" game mode: waves of outlaws, a gang boss every 5th wave.
import { G, P, modes, hooks } from '../core.js';
import { banner } from '../fx.js';
import { rand } from '../core.js';
import { aliveCount, spawnEnemy, pickType } from '../enemies.js';

function startWave() {
  G.wave++; G.toSpawn = Math.min(3 + G.wave * 2, 22); G.bossPending = (G.wave % 5 === 0);
  if (G.bossPending) G.toSpawn = Math.min(G.toSpawn, 8) + 1;
  banner(G.bossPending ? 'The Gang Boss Rides In' : 'Wave ' + G.wave, G.bossPending ? 'Hold the line, marshal' : 'Outlaws are coming', 2800);
}
modes.waves = {
  start() { Object.assign(G, { wave: 0, toSpawn: 0, spawnT: 1, between: 1.5, bossPending: false }); },
  update(dt) {
    if (G.between > 0) { G.between -= dt; if (G.between <= 0) startWave(); return; }
    if (G.toSpawn > 0) {
      G.spawnT -= dt;
      if (G.spawnT <= 0 && aliveCount() < 7) {
        G.spawnT = rand(.8, 1.8);
        if (G.bossPending) { G.bossPending = false; spawnEnemy('boss'); } else spawnEnemy(pickType(G.wave));
        G.toSpawn--;
      }
    } else if (aliveCount() === 0) {
      G.between = 4.5; P.hp = Math.min(P.maxhp, P.hp + 20); hooks.ammo.forEach(f => f());
      banner('Wave ' + G.wave + ' Cleared', 'Catch your breath...', 2600);
    }
  },
  overLabel: () => 'wave ' + G.wave
};
