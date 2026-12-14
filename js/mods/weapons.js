// mods/weapons.js - weapon pack: Winchester rifle (2), pump shotgun (3), dynamite (4).
import { THREE, camera, lm } from '../core.js';
import { registerWeapon, addArm } from '../player.js';
import { throwDynamite } from '../combat.js';
const T = THREE;

function part(g, geo, mat, x, y, z, rx) { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); if (rx) o.rotation.x = rx; g.add(o); return o; }
const metal = lm(0x4a4e54), wood = lm(0x6a3d1c), brass = lm(0xb8903a);

registerWeapon({
  id: 'rifle', name: 'Winchester', slot: 2, magSize: 8, startReserve: 24, reserveMax: 48, pickup: 8,
  cd: .6, reloadTime: 2.6, pellets: 1, spread: .0008, damage: 55, headDamage: 130, kick: 1.5, muzzle: .9, sound: [1.2, 1400], range: 200,
  build() {
    const g = new T.Group(), cyl = (r, l) => new T.CylinderGeometry(r, r, l, 8);
    part(g, cyl(.016, .8), metal, 0, .03, -.45, Math.PI / 2);
    part(g, cyl(.013, .6), metal, 0, -.01, -.35, Math.PI / 2);
    part(g, new T.BoxGeometry(.045, .07, .3), metal, 0, 0, .02);
    part(g, new T.BoxGeometry(.05, .08, .4), wood, 0, -.02, .3, -.05);
    part(g, new T.BoxGeometry(.045, .05, .3), wood, 0, -.03, -.25);
    part(g, new T.TorusGeometry(.04, .006, 6, 12), brass, 0, -.07, .02);
    part(g, new T.BoxGeometry(.01, .02, .01), brass, 0, .05, -.8);
    addArm(g, 0, -.07, -.02);
    return g;
  }
});

registerWeapon({
  id: 'shotgun', name: 'Scattergun', slot: 3, magSize: 2, startReserve: 10, reserveMax: 20, pickup: 4,
  cd: .75, reloadTime: 2.1, pellets: 9, spread: .055, damage: 14, headDamage: 24, falloff: 38, kick: 2.2, muzzle: .75, sound: [1.6, 700], range: 60,
  build() {
    const g = new T.Group(), cyl = (r, l) => new T.CylinderGeometry(r, r, l, 8);
    for (const x of [-.018, .018]) part(g, cyl(.016, .62), metal, x, .02, -.35, Math.PI / 2);
    part(g, new T.BoxGeometry(.06, .07, .22), metal, 0, 0, .0);
    part(g, new T.BoxGeometry(.05, .09, .34), wood, 0, -.03, .24, -.12);
    part(g, new T.BoxGeometry(.05, .05, .16), wood, 0, -.03, -.22);
    part(g, new T.BoxGeometry(.01, .02, .01), brass, 0, .045, -.64);
    addArm(g, 0, -.07, -.18);
    return g;
  }
});

const _o = new T.Vector3(), _d = new T.Vector3(); // reused for every throw
registerWeapon({
  id: 'dynamite', name: 'Dynamite', slot: 4, magSize: 1, startReserve: 3, reserveMax: 6, pickup: 1,
  cd: .8, reloadTime: .9, pellets: 0, spread: 0, damage: 0, headDamage: 0, kick: .6, muzzle: .2, sound: null,
  fire() {
    camera.getWorldPosition(_o); camera.getWorldDirection(_d);
    throwDynamite(_o.x + _d.x * .6, _o.y + _d.y * .6, _o.z + _d.z * .6, _d.x * 17, _d.y * 17 + 3.5, _d.z * 17, true, 2.0, 7, 130);
  },
  build() {
    const g = new T.Group(), red = lm(0xcc2222), twine = lm(0xd8c890);
    for (const x of [-.035, 0, .035]) part(g, new T.CylinderGeometry(.022, .022, .22, 8), red, x, 0, -.05, 0);
    part(g, new T.CylinderGeometry(.045, .045, .02, 8), twine, 0, 0, -.05);
    part(g, new T.CylinderGeometry(.004, .004, .1, 4), twine, 0, .15, -.05);
    part(g, new T.SphereGeometry(.012, 6, 6), new T.MeshBasicMaterial({ color: 0xffc040 }), 0, .2, -.05);
    addArm(g, 0, -.1, .05);
    return g;
  }
});
