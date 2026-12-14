// mods/horse.js - a horse you can mount with H. Fast, and you can trample outlaws.
import { THREE, scene, $, P, G, keys, enemies, hooks, lm, bx } from '../core.js';
import { burst, toast } from '../fx.js';
import { sfxTick } from '../audio.js';
import { damageEnemy } from '../combat.js';
const T = THREE;

const horse = new T.Group();
const coat = 0x7a4a2a, dark = 0x2a1a0e;
const mk = (w, h, d, c, x, y, z, par, rx) => { const m = bx(w, h, d, lm(c), x, y, z, par || horse); if (rx) m.rotation.x = rx; return m; };
mk(.75, .85, 1.8, coat, 0, 1.15, 0);
mk(.62, .08, .8, 0x4a2a12, 0, 1.62, .05);
mk(.32, .8, .38, coat, 0, 1.7, 1.0, null, .55);
mk(.3, .32, .66, coat, 0, 2.0, 1.5);
mk(.08, .24, .08, coat, -.1, 2.24, 1.3); mk(.08, .24, .08, coat, .1, 2.24, 1.3);
mk(.06, .6, .1, dark, 0, 1.95, .88, null, .55);
mk(.18, .18, .8, dark, 0, 1.35, -1.05, null, -.7);
const legs = [];
for (const [x, z] of [[-.24, .65], [.24, .65], [-.24, -.65], [.24, -.65]]) {
  const p = new T.Group(); p.position.set(x, .75, z); horse.add(p);
  mk(.17, .8, .17, coat, 0, -.4, 0, p); mk(.19, .12, .19, dark, 0, -.78, 0, p); legs.push(p);
}
scene.add(horse);

const H = { mounted: false, t: 0 };
const MOUNT = { speed: 11, eye: 2.65, radius: .9 };
function placeHorse() { horse.position.set(5, 0, 30); horse.rotation.y = Math.PI * .8; }
placeHorse();

const near = () => Math.hypot(P.pos.x - horse.position.x, P.pos.z - horse.position.z) < 3.5;
function dismount() {
  H.mounted = false; P.mount = null;
  horse.position.set(P.pos.x + Math.cos(P.yaw) * 1.6, 0, P.pos.z - Math.sin(P.yaw) * 1.6);
  legs.forEach(l => l.rotation.x = 0);
}
hooks.key.push(code => {
  if (code !== 'KeyH' || G.mode !== 'waves') return;
  if (H.mounted) { dismount(); sfxTick(300, .15); }
  else if (near()) { H.mounted = true; P.mount = MOUNT; P.pos.x = horse.position.x; P.pos.z = horse.position.z; sfxTick(500, .15); toast('Yeehaw!', 800); }
});
hooks.reset.push(() => { H.mounted = false; P.mount = null; placeHorse(); legs.forEach(l => l.rotation.x = 0); });
hooks.update.push(dt => {
  horse.visible = G.mode === 'waves';
  const prompt = $('prompt');
  if (G.mode !== 'waves') { prompt.textContent = ''; return; }
  if (H.mounted) {
    H.t += dt * (P.speed > 0 ? Math.min(14, P.speed * 1.1) : 0);
    horse.position.set(P.pos.x, P.pos.y, P.pos.z); horse.rotation.y = P.yaw + Math.PI;
    legs.forEach((l, i) => l.rotation.x = Math.sin(H.t + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * .7);
    prompt.textContent = 'H: dismount';
    if (P.speed > 8) {
      const now = performance.now();
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead || (e.trampAt && now - e.trampAt < 600)) continue;
        if (Math.hypot(e.g.position.x - P.pos.x, e.g.position.z - P.pos.z) < 1.7) {
          e.trampAt = now; burst(e.g.position.x, 1, e.g.position.z, 0xc89a5a, 8, 4);
          damageEnemy(e, 90, false); toast('Trampled!', 700);
        }
      }
    }
  } else prompt.textContent = near() ? 'Press H to mount' : '';
});
