// world.js - the town of Dusty Gulch: ground, buildings, props, mountains, tumbleweeds.
import { THREE, scene, rand, pick, ctex, sandTex, dirtTex, plankTex, signTex, colliders, solids, addCollider, lm, bx } from './core.js';
const T = THREE;

const ground = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshLambertMaterial({ map: sandTex }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const street = new T.Mesh(new T.PlaneGeometry(15, 150), new T.MeshLambertMaterial({ map: dirtTex }));
street.rotation.x = -Math.PI / 2; street.position.set(0, 0.02, -20); street.receiveShadow = true; scene.add(street);

function building(cx, cz, w, d, h, color, sign, rot) {
  const g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = rot;
  const wood = lm(0xffffff, plankTex(color)), dark = lm(0x2a170a);
  const main = bx(w, h, d, wood, 0, h / 2, 0, g); solids.push(main);
  bx(w, h + 1.8, 0.35, wood, 0, (h + 1.8) / 2, d / 2 + 0.18, g);
  const sg = new T.Mesh(new T.PlaneGeometry(Math.min(w - 1, 7), 1.3), new T.MeshBasicMaterial({ map: signTex(sign) }));
  sg.position.set(0, h + 0.5, d / 2 + 0.37); g.add(sg);
  bx(w + 0.4, 0.18, 2.8, lm(0x4b2d17), 0, 3.4, d / 2 + 1.4, g);
  for (const sx of [-1, 1]) bx(0.22, 3.4, 0.22, dark, sx * (w / 2 - 0.4), 1.7, d / 2 + 2.6, g);
  bx(w, 0.12, 0.5, lm(0x4b2d17), 0, 0.06, d / 2 + 2.6, g, false);
  bx(1.5, 2.5, 0.12, dark, 0, 1.25, d / 2 + 0.38, g, false);
  const winM = new T.MeshLambertMaterial({ color: 0x1b1008, emissive: 0x6a4a14 });
  for (const sx of [-1, 1]) bx(1.3, 1.3, 0.1, winM, sx * (w / 2 - 1.8), 1.9, d / 2 + 0.38, g, false);
  bx(w + 0.2, 0.25, d + 0.2, lm(0x5a3a22), 0, h + 0.12, 0, g);
  scene.add(g);
  const sw = (Math.abs(Math.sin(rot)) > 0.5) ? [d, w] : [w, d];
  addCollider(cx - sw[0] / 2, cx + sw[0] / 2, cz - sw[1] / 2, cz + sw[1] / 2);
  return g;
}
const defsL = [[20, 10, 9, 5, '#8a5a38', 'GENERAL STORE'], [6, 12, 10, 6, '#7a3f2a', 'SALOON'], [-10, 9, 8, 5, '#9a7a4a', 'SHERIFF'], [-24, 11, 10, 5.5, '#6e5a46', 'BANK'], [-38, 10, 9, 5, '#8c6a3e', 'HOTEL']];
const defsR = [[22, 9, 9, 5, '#7e6240', 'BARBER'], [8, 11, 10, 5.5, '#905a30', 'BLACKSMITH'], [-6, 9, 8, 5, '#5c4632', 'UNDERTAKER'], [-20, 12, 10, 5.5, '#835f3a', 'LIVERY STABLE'], [-34, 9, 9, 5, '#946c44', 'TELEGRAPH']];
for (const [z, w, d, h, c, s] of defsL) building(-8 - d / 2, z, w, d, h, c, s, Math.PI / 2);
for (const [z, w, d, h, c, s] of defsR) building(8 + d / 2, z, w, d, h, c, s, -Math.PI / 2);
(function () {
  const g = building(0, -62, 12, 10, 7, '#d8cdb8', 'CHURCH', 0);
  const st = bx(3, 5, 3, lm(0xffffff, plankTex('#d8cdb8')), 0, 9.5, 2, g);
  const cone = new T.Mesh(new T.ConeGeometry(2.4, 3.6, 4), lm(0x5a3a22)); cone.position.set(0, 14.3, 2); cone.rotation.y = Math.PI / 4; cone.castShadow = true; g.add(cone);
  bx(0.15, 1.6, 0.15, lm(0xe8d8a8), 0, 16.8, 2, g); bx(0.9, 0.15, 0.15, lm(0xe8d8a8), 0, 16.9, 2, g);
})();
(function () {
  const x = 26, z = -50, g = new T.Group(); g.position.set(x, 0, z);
  const wd = lm(0x4b2d17);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(0.4, 8, 0.4, wd, sx * 2, 4, sz * 2, g);
  bx(5, 0.3, 5, wd, 0, 8.1, 0, g);
  const tank = new T.Mesh(new T.CylinderGeometry(2.4, 2.4, 3.2, 16), lm(0x6b4a2c)); tank.position.y = 9.8; tank.castShadow = true; g.add(tank);
  const roof = new T.Mesh(new T.ConeGeometry(2.8, 1.4, 16), lm(0x3a2412)); roof.position.y = 12.1; g.add(roof);
  scene.add(g); addCollider(x - 2.3, x + 2.3, z - 2.3, z + 2.3);
  const col = new T.Mesh(new T.BoxGeometry(4.4, 8, 4.4), new T.MeshBasicMaterial({ visible: false })); col.position.set(x, 4, z); scene.add(col); solids.push(col);
})();

const barrelMat = lm(0x6a4222), crateMat = lm(0xffffff, plankTex('#8d6a3c')), cactusMat = lm(0x4f7a3a), rockMat = lm(0xb78a5e);
function barrel(x, z) {
  const m = new T.Mesh(new T.CylinderGeometry(.45, .5, 1.1, 12), barrelMat); m.position.set(x, .55, z); m.castShadow = m.receiveShadow = true; scene.add(m);
  for (const y of [.25, .85]) { const r = new T.Mesh(new T.TorusGeometry(.48, .03, 6, 14), lm(0x222222)); r.rotation.x = Math.PI / 2; r.position.set(x, y, z); scene.add(r); }
  solids.push(m); addCollider(x - .5, x + .5, z - .5, z + .5);
}
function crate(x, z, s, ry) {
  const m = bx(s, s, s, crateMat, x, s / 2, z, null); m.rotation.y = ry || 0; solids.push(m);
  addCollider(x - s * .72, x + s * .72, z - s * .72, z + s * .72);
}
function trough(x, z, rotY) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
  bx(3.4, .8, .9, crateMat, 0, .4, 0, g); bx(3.0, .12, .6, lm(0x2b5a7a), 0, .78, 0, g, false); scene.add(g);
  solids.push(g.children[0]);
  const sw = Math.abs(Math.sin(rotY)) > .5 ? [.9, 3.4] : [3.4, .9];
  addCollider(x - sw[0] / 2, x + sw[0] / 2, z - sw[1] / 2, z + sw[1] / 2);
}
function cactus(x, z) {
  const g = new T.Group(); g.position.set(x, 0, z); const s = rand(.9, 1.5); g.scale.setScalar(s);
  const t = new T.Mesh(new T.CylinderGeometry(.28, .32, 2.6, 8), cactusMat); t.position.y = 1.3; t.castShadow = true; g.add(t);
  for (const sd of [-1, 1]) {
    if (Math.random() < .35) continue;
    const a = new T.Mesh(new T.CylinderGeometry(.16, .16, .8, 6), cactusMat); a.rotation.z = Math.PI / 2; a.position.set(sd * .5, 1.2 + rand(0, .6), 0); a.castShadow = true; g.add(a);
    const u = new T.Mesh(new T.CylinderGeometry(.15, .15, .9, 6), cactusMat); u.position.set(sd * .85, 1.6 + rand(0, .5), 0); u.castShadow = true; g.add(u);
  }
  scene.add(g);
  const hb = new T.Mesh(new T.BoxGeometry(.6 * s, 2.6 * s, .6 * s), new T.MeshBasicMaterial({ visible: false })); hb.position.set(x, 1.3 * s, z); scene.add(hb); solids.push(hb);
  addCollider(x - .4 * s, x + .4 * s, z - .4 * s, z + .4 * s);
}
function rock(x, z, s) {
  const m = new T.Mesh(new T.DodecahedronGeometry(s, 0), rockMat); m.position.set(x, s * .6, z); m.scale.y = .75; m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
  m.castShadow = m.receiveShadow = true; scene.add(m); solids.push(m); addCollider(x - s * .8, x + s * .8, z - s * .8, z + s * .8);
}
function deadTree(x, z) {
  const g = new T.Group(); g.position.set(x, 0, z); const wd = lm(0x4a3a2a);
  const t = new T.Mesh(new T.CylinderGeometry(.14, .28, 3.4, 6), wd); t.position.y = 1.7; t.castShadow = true; g.add(t);
  for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.CylinderGeometry(.05, .1, 1.5, 5), wd); b.position.set(0, 2.2 + i * .3, 0); b.rotation.set(rand(-1, 1), rand(0, 6), rand(.6, 1.1)); b.translateY(.6); b.castShadow = true; g.add(b); }
  scene.add(g); addCollider(x - .35, x + .35, z - .35, z + .35);
}
[[-3, 14], [4, 16], [-2, 0], [3, -2], [-4, -14], [2, -12], [5, -26], [-3, -30], [1, -42], [-4, -46], [4, -48], [0, 26], [-1, -20]].forEach(([x, z], i) => {
  const k = i % 4;
  if (k === 0) crate(x, z, 1.3, rand(0, 3)); else if (k === 1) barrel(x, z);
  else if (k === 2) { barrel(x, z); barrel(x + 1.0, z + .4); } else { crate(x, z, 1.1, rand(0, 3)); crate(x + 1.2, z + .3, .9, rand(0, 3)); }
});
trough(-5.4, -1, 0); trough(5.6, 13, 0); trough(-5.6, -32, 0);
for (let i = 0; i < 70; i++) { const a = rand(0, 6.28), r = rand(32, 95); const x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r - 12; if (Math.abs(z) > 100 || Math.abs(x) > 95) continue; if (Math.abs(x) < 14 && z < 30 && z > -70) continue; cactus(x, z); }
for (let i = 0; i < 40; i++) { const a = rand(0, 6.28), r = rand(25, 90); const x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r - 12; if (Math.abs(x) < 13 && z < 30 && z > -70) continue; rock(x, z, rand(.8, 2.4)); }
for (let i = 0; i < 7; i++) { const x = rand(-80, 80), z = rand(-70, 50); if (Math.abs(x) < 14) continue; deadTree(x, z); }

const mesaMat = lm(0xb4603a);
for (let i = 0; i < 22; i++) {
  const a = i / 22 * Math.PI * 2 + rand(-.1, .1), r = rand(170, 230), mesa = Math.random() < .5, h = rand(18, 46), rad = rand(12, 30);
  const m = new T.Mesh(mesa ? new T.CylinderGeometry(rad * .8, rad, h, 10) : new T.ConeGeometry(rad, h, 7), mesaMat);
  m.position.set(Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r); scene.add(m);
}
const weeds = [];
for (let i = 0; i < 8; i++) {
  const m = new T.Mesh(new T.IcosahedronGeometry(.55, 0), new T.MeshLambertMaterial({ color: 0x8a6a3a, wireframe: true }));
  m.position.set(rand(-60, 60), .55, rand(-60, 40)); m.castShadow = true; scene.add(m); weeds.push({ m, v: rand(1.5, 3.5), z: rand(-.5, .5) });
}
export function updateWorld(dt) {
  const now = performance.now();
  for (const w of weeds) {
    w.m.position.x += w.v * dt; w.m.position.z += w.z * dt; w.m.rotation.z -= w.v * dt * 1.8;
    w.m.position.y = .55 + Math.abs(Math.sin(now * .004 + w.v)) * .25;
    if (w.m.position.x > 90) { w.m.position.x = -90; w.m.position.z = rand(-60, 40); }
  }
}
