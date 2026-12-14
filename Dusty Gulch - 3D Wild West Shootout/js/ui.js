// ui.js - HUD updates.
import { $, P, G } from './core.js';
import { weapons, getWeapon } from './player.js';

const el = {
  hp: $('hpfill'), cyl: $('cyl'), res: $('res'), wave: $('wave'), bounty: $('bounty'), de: $('defill'),
  dehint: $('dehint'), reload: $('reload'), low: $('lowhp'), dead: $('dead'), slots: $('slots'), wname: $('wname')
};
export function updateHUD() {
  const w = getWeapon();
  el.hp.style.width = Math.max(0, P.hp / P.maxhp * 100) + '%';
  let s = ''; for (let i = 0; i < w.magSize; i++) s += i < w.mag ? '● ' : '<span class="e">○</span> ';
  el.cyl.innerHTML = s; el.wname.textContent = w.name; el.res.textContent = 'Reserve: ' + w.reserve;
  el.slots.innerHTML = weapons.map(x => '<span class="' + (x === w ? 'on' : '') + '">' + x.slot + '</span>').join('');
  const m = G.mode === 'duel' ? 'Duel ' + G.wave : 'Wave ' + G.wave;
  el.wave.textContent = m; $('bounty').textContent = 'Bounty: $' + G.bounty;
  el.de.style.width = (G.deadeye > 0 ? G.deadeye / 4 * 100 : G.charge) + '%';
  el.dehint.textContent = G.deadeye > 0 ? 'DEAD-EYE!' : (G.charge >= 100 ? 'Dead-Eye ready: press Q' : 'Dead-Eye charging...');
  el.reload.style.opacity = P.reload > 0 ? 1 : 0;
  el.low.style.boxShadow = P.hp < 35 ? 'inset 0 0 150px rgba(150,0,0,.75)' : 'inset 0 0 140px rgba(150,0,0,0)';
  el.dead.style.opacity = G.deadeye > 0 ? 1 : 0;
}
