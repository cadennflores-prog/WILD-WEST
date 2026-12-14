// ui.js - HUD updates. DOM is only touched when a value actually changes
// (writing innerHTML/style every frame forces layout work and costs FPS).
import { $, P, G } from './core.js';
import { weapons, getWeapon } from './player.js';

const el = {
  hp: $('hpfill'), cyl: $('cyl'), res: $('res'), wave: $('wave'), bounty: $('bounty'), de: $('defill'),
  dehint: $('dehint'), reload: $('reload'), low: $('lowhp'), dead: $('dead'), slots: $('slots'), wname: $('wname')
};
const last = { hp: -1, cyl: '', res: -1, wname: '', slots: -1, wave: '', bounty: -1, de: -1, hint: '', reload: -1, low: -1, dead: -1 };

export function updateHUD() {
  const w = getWeapon();
  const hp = Math.round(Math.max(0, P.hp / P.maxhp * 100));
  if (hp !== last.hp) { last.hp = hp; el.hp.style.width = hp + '%'; }
  const ck = w.id + ':' + w.mag + '/' + w.magSize;
  if (ck !== last.cyl) {
    last.cyl = ck; let s = ''; for (let i = 0; i < w.magSize; i++) s += i < w.mag ? '● ' : '<span class="e">○</span> ';
    el.cyl.innerHTML = s;
  }
  if (w.name !== last.wname) { last.wname = w.name; el.wname.textContent = w.name; }
  if (w.reserve !== last.res) { last.res = w.reserve; el.res.textContent = 'Reserve: ' + w.reserve; }
  const si = weapons.indexOf(w) + weapons.length * 100;
  if (si !== last.slots) { last.slots = si; el.slots.innerHTML = weapons.map(x => '<span class="' + (x === w ? 'on' : '') + '">' + x.slot + '</span>').join(''); }
  const wv = (G.mode === 'duel' ? 'Duel ' : 'Wave ') + G.wave;
  if (wv !== last.wave) { last.wave = wv; el.wave.textContent = wv; }
  if (G.bounty !== last.bounty) { last.bounty = G.bounty; el.bounty.textContent = 'Bounty: $' + G.bounty; }
  const de = Math.round(G.deadeye > 0 ? G.deadeye / 4 * 100 : G.charge);
  if (de !== last.de) { last.de = de; el.de.style.width = de + '%'; }
  const hint = G.deadeye > 0 ? 'DEAD-EYE!' : (G.charge >= 100 ? 'Dead-Eye ready: press Q' : 'Dead-Eye charging...');
  if (hint !== last.hint) { last.hint = hint; el.dehint.textContent = hint; }
  const rl = P.reload > 0 ? 1 : 0;
  if (rl !== last.reload) { last.reload = rl; el.reload.style.opacity = rl; }
  const low = P.hp < 35 ? 1 : 0;
  if (low !== last.low) { last.low = low; el.low.style.boxShadow = low ? 'inset 0 0 150px rgba(150,0,0,.75)' : 'inset 0 0 140px rgba(150,0,0,0)'; }
  const dd = G.deadeye > 0 ? 1 : 0;
  if (dd !== last.dead) { last.dead = dd; el.dead.style.opacity = dd; }
}
