// mods/enemytypes.js - extra enemy types. Each shows up in Survival mode from its minWave onward.
import { registerType } from '../enemies.js';

registerType('knifeman', {
  name: 'Knife Bandit', hp: 30, speed: [5.2, 6.4], pref: 1, melee: true, dmg: [10, 14], fireMin: 1, fireMax: 1, bounty: 60,
  minWave: 2, weight: 4, shirt: [0xb8b0a0, 0x6a5a4a], pants: [0x2a2a2a], hat: [0x555555, 0x7a2a2a], mask: [0xb83030],
  build(e, mk) { mk(.04, .04, .3, 0xd0d0d8, 0, -.6, .2, e.pivot, 'body'); }
});
registerType('rifleman', {
  name: 'Sniper', hp: 35, speed: [1.8, 2.4], pref: [30, 42], fireMin: 3, fireMax: 4.5, dmg: [18, 24], acc: .95, falloff: .004, accMax: .85,
  laser: true, bounty: 80, minWave: 3, weight: 3, shirt: [0x4a5a3a], pants: [0x3a3a2a], hat: [0x2a3a2a], mask: [0x2a3a2a],
  build(e, mk) { mk(.05, .06, 1.0, 0x333333, 0, -.6, .45, e.pivot, 'body'); }
});
registerType('dynamiter', {
  name: 'Dynamiter', hp: 45, speed: [2.4, 3.2], pref: [14, 22], throw: true, throwMin: 7, throwMax: 30, fireMin: 3, fireMax: 5, dmg: 30, bounty: 90,
  minWave: 4, weight: 3, shirt: [0x8a3a1a], pants: [0x2a2018], hat: [0x222222], mask: [0x222222],
  build(e, mk) { for (const x of [-.18, 0, .18]) mk(.06, .3, .06, 0xcc2222, x, 1.15, .2, null, 'body'); }
});
