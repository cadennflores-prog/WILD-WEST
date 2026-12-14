// world.js - the town of Dusty Gulch.
// Performance notes:
//  * Everything static is collected into "batches" and drawn with a handful of draw calls:
//      - repeated props (barrels, crates, cacti, rocks, dead trees) become THREE.InstancedMesh
//      - unique static pieces that share a material (buildings, porches, mesas...) are merged into one mesh
//  * Ray-casting uses invisible low-poly "proxy" boxes that are never rendered (they are not in the scene).
//  * Dynamic parts (tumbleweeds) are one InstancedMesh updated with reusable temp objects.
import { THREE, scene, rand, sandTex, dirtTex, plankTex, signTex, solids, addCollider, lm } from './core.js';
const T = THREE;

/* ---------- ground (2 draw calls) ---------- */
const ground = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshLambertMaterial({ map: sandTex }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const street = new T.Mesh(new T.PlaneGeometry(15, 150), new T.MeshLambertMaterial({ map: dirtTex }));
street.rotation.x = -Math.PI / 2; street.position.set(0, 0.02, -20); street.receiveShadow = true; scene.add(street);

/* ---------- batching helpers (run once at load) ---------- */
const batches = new Map(), chunks = [], CH = 48;   // world is split into 48x48 unit chunks
function M(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
}
const mul = (a, b) => new T.Matrix4().multiplyMatrices(a, b);
/** queue a static piece. inst=true -> InstancedMesh (same geometry repeated); else merged by material */
function add(geo, mat, m, inst, shadow = true) {
  const x = m.elements[12], y = m.elements[13], z = m.elements[14];
  const key = (inst ? geo.uuid : 'merge') + '|' + mat.uuid + '|' + shadow + '|' + Math.floor(x / CH) + ',' + Math.floor(z / CH);
  let b = batches.get(key);
  if (!b) { b = { geo, mat, inst, shadow, list: [], min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; batches.set(key, b); }
  b.list.push({ geo, m });
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  const r = geo.boundingSphere.radius * m.getMaxScaleOnAxis(), c = [x, y, z];
  for (let i = 0; i < 3; i++) { if (c[i] - r < b.min[i]) b.min[i] = c[i] - r; if (c[i] + r > b.max[i]) b.max[i] = c[i] + r; }
}
function mergeGeos(list) {
  const pos = [], nor = [], uv = []; let n = 0;
  for (const it of list) {
    const g = it.geo.index ? it.geo.toNonIndexed() : it.geo.clone();
    g.applyMatrix4(it.m);
    pos.push(g.attributes.position.array); nor.push(g.attributes.normal.array); uv.push(g.attributes.uv.array); n += g.attributes.position.array.length;
    g.dispose();
  }
  const P = new Float32Array(n), N = new Float32Array(n), U = new Float32Array(n / 3 * 2);
  let o = 0, u = 0;
  for (let i = 0; i < pos.length; i++) { P.set(pos[i], o); N.set(nor[i], o); o += pos[i].length; U.set(uv[i], u); u += uv[i].length; }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3)); geo.setAttribute('uv', new T.BufferAttribute(U, 2));
  return geo;
}
function flush() {
  for (const b of batches.values()) {
    let mesh;
    if (b.inst) {
      mesh = new T.InstancedMesh(b.geo, b.mat, b.list.length);
      b.list.forEach((it, i) => mesh.setMatrixAt(i, it.m));
      mesh.instanceMatrix.needsUpdate = true;
    } else mesh = new T.Mesh(mergeGeos(b.list), b.mat);
    mesh.castShadow = b.shadow; mesh.receiveShadow = true;
    mesh.frustumCulled = false;            // r128 InstancedMesh culls by the single-instance bounds, so disable
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
    const mn = b.min, mx = b.max;
    chunks.push({ mesh, x: (mn[0] + mx[0]) / 2, y: (mn[1] + mx[1]) / 2, z: (mn[2] + mx[2]) / 2, r: Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 });
  }
  batches.clear();
}
/* invisible ray-cast proxy (never added to the scene, so it costs no draw call) */
const unitBox = new T.BoxGeometry(1, 1, 1), unitCyl = new T.CylinderGeometry(1, 1, 1, 8), proxyMat = new T.MeshBasicMaterial();
function proxy(geo, m) {
  const p = new T.Mesh(geo, proxyMat); p.matrixAutoUpdate = false; p.matrix.copy(m); p.matrixWorld.copy(m); p.visible = false;
  solids.push(p); return p;
}
const boxes = new Map();
function box(w, h, d) { const k = w + ',' + h + ',' + d; let g = boxes.get(k); if (!g) { g = new T.BoxGeometry(w, h, d); boxes.set(k, g); } return g; }
const planes = new Map();

/* ---------- buildings ---------- */
const dark = lm(0x2a170a), porchMat = lm(0x4b2d17), roofMat = lm(0x5a3a22), winM = new T.MeshLambertMaterial({ color: 0x1b1008, emissive: 0x6a4a14 });
function building(cx, cz, w, d, h, color, sign, rot) {
  const Gm = M(cx, 0, cz, 0, rot, 0), wood = lm(0xffffff, plankTex(color));
  const c = (x, y, z) => mul(Gm, M(x, y, z));
  add(box(w, h, d), wood, c(0, h / 2, 0));
  add(box(w, h + 1.8, .35), wood, c(0, (h + 1.8) / 2, d / 2 + .18));
  add(box(w + .4, .18, 2.8), porchMat, c(0, 3.4, d / 2 + 1.4));
  for (const sx of [-1, 1]) add(box(.22, 3.4, .22), dark, c(sx * (w / 2 - .4), 1.7, d / 2 + 2.6));
  add(box(w, .12, .5), porchMat, c(0, .06, d / 2 + 2.6), false, false);
  add(box(1.5, 2.5, .12), dark, c(0, 1.25, d / 2 + .38), false, false);
  for (const sx of [-1, 1]) add(box(1.3, 1.3, .1), winM, c(sx * (w / 2 - 1.8), 1.9, d / 2 + .38), false, false);
  add(box(w + .2, .25, d + .2), roofMat, c(0, h + .12, 0));
  const pw = Math.min(w - 1, 7); let pg = planes.get(pw); if (!pg) { pg = new T.PlaneGeometry(pw, 1.3); planes.set(pw, pg); }
  const sg = new T.Mesh(pg, new T.MeshBasicMaterial({ map: signTex(sign) }));
  sg.matrixAutoUpdate = false; sg.matrix.copy(c(0, h + .5, d / 2 + .37)); sg.matrixWorld.copy(sg.matrix); scene.add(sg);
  proxy(unitBox, mul(Gm, M(0, h / 2, 0, 0, 0, 0, w, h, d)));
  const sw = (Math.abs(Math.sin(rot)) > .5) ? [d, w] : [w, d];
  addCollider(cx - sw[0] / 2, cx + sw[0] / 2, cz - sw[1] / 2, cz + sw[1] / 2);
  return { c, wood };
}
const defsL = [[20, 10, 9, 5, '#8a5a38', 'GENERAL STORE'], [6, 12, 10, 6, '#7a3f2a', 'SALOON'], [-10, 9, 8, 5, '#9a7a4a', 'SHERIFF'], [-24, 11, 10, 5.5, '#6e5a46', 'BANK'], [-38, 10, 9, 5, '#8c6a3e', 'HOTEL']];
const defsR = [[22, 9, 9, 5, '#7e6240', 'BARBER'], [8, 11, 10, 5.5, '#905a30', 'BLACKSMITH'], [-6, 9, 8, 5, '#5c4632', 'UNDERTAKER'], [-20, 12, 10, 5.5, '#835f3a', 'LIVERY STABLE'], [-34, 9, 9, 5, '#946c44', 'TELEGRAPH']];
for (const [z, w, d, h, c, s] of defsL) building(-8 - d / 2, z, w, d, h, c, s, Math.PI / 2);
for (const [z, w, d, h, c, s] of defsR) building(8 + d / 2, z, w, d, h, c, s, -Math.PI / 2);
(function church() {
  const b = building(0, -62, 12, 10, 7, '#d8cdb8', 'CHURCH', 0), cream = lm(0xe8d8a8);
  add(box(3, 5, 3), b.wood, b.c(0, 9.5, 2));
  add(new T.ConeGeometry(2.4, 3.6, 4), lm(0x5a3a22), b.c(0, 14.3, 2).multiply(M(0, Math.PI / 4, 0)));
  add(box(.15, 1.6, .15), cream, b.c(0, 16.8, 2)); add(box(.9, .15, .15), cream, b.c(0, 16.9, 2));
})();
(function waterTower() {
  const x = 26, z = -50, Gm = M(x, 0, z), wd = lm(0x4b2d17), c = (a, b, d) => mul(Gm, M(a, b, d));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(box(.4, 8, .4), wd, c(sx * 2, 4, sz * 2));
  add(box(5, .3, 5), wd, c(0, 8.1, 0));
  add(new T.CylinderGeometry(2.4, 2.4, 3.2, 10), lm(0x6b4a2c), c(0, 9.8, 0));
  add(new T.ConeGeometry(2.8, 1.4, 10), lm(0x3a2412), c(0, 12.1, 0));
  addCollider(x - 2.3, x + 2.3, z - 2.3, z + 2.3);
  proxy(unitBox, M(x, 4, z, 0, 0, 0, 4.4, 8, 4.4));
})();

/* ---------- repeated props: instanced ---------- */
const barrelGeo = new T.CylinderGeometry(.45, .5, 1.1, 8), ringGeo = new T.TorusGeometry(.48, .03, 4, 10), crateGeo = new T.BoxGeometry(1, 1, 1);
const cactusTrunk = new T.CylinderGeometry(.28, .32, 2.6, 6), armH = new T.CylinderGeometry(.16, .16, .8, 5), armV = new T.CylinderGeometry(.15, .15, .9, 5);
const rockGeo = new T.DodecahedronGeometry(1, 0), branchGeo = new T.CylinderGeometry(.05, .1, 1.5, 4), treeTrunk = new T.CylinderGeometry(.14, .28, 3.4, 5);
const barrelMat = lm(0x6a4222), ringMat = lm(0x222222), crateMat = lm(0xffffff, plankTex('#8d6a3c')), cactusMat = lm(0x4f7a3a), rockMat = lm(0xb78a5e), deadWood = lm(0x4a3a2a);
function barrel(x, z) {
  add(barrelGeo, barrelMat, M(x, .55, z), true);
  for (const y of [.25, .85]) add(ringGeo, ringMat, M(x, y, z, Math.PI / 2), true);
  proxy(unitCyl, M(x, .55, z, 0, 0, 0, .5, 1.1, .5)); addCollider(x - .5, x + .5, z - .5, z + .5);
}
function crate(x, z, s, ry) {
  const m = M(x, s / 2, z, 0, ry || 0, 0, s);
  add(crateGeo, crateMat, m, true); proxy(unitBox, m);
  addCollider(x - s * .72, x + s * .72, z - s * .72, z + s * .72);
}
function trough(x, z, rotY) {
  const Gm = M(x, 0, z, 0, rotY, 0);
  add(box(3.4, .8, .9), crateMat, mul(Gm, M(0, .4, 0)));
  add(box(3, .12, .6), lm(0x2b5a7a), mul(Gm, M(0, .78, 0)), false, false);
  proxy(unitBox, mul(Gm, M(0, .4, 0, 0, 0, 0, 3.4, .8, .9)));
  const sw = Math.abs(Math.sin(rotY)) > .5 ? [.9, 3.4] : [3.4, .9];
  addCollider(x - sw[0] / 2, x + sw[0] / 2, z - sw[1] / 2, z + sw[1] / 2);
}
function cactus(x, z) {
  const s = rand(.9, 1.5);
  add(cactusTrunk, cactusMat, M(x, 1.3 * s, z, 0, 0, 0, s), true);
  for (const sd of [-1, 1]) {
    if (Math.random() < .35) continue;
    add(armH, cactusMat, M(x + sd * .5 * s, (1.2 + rand(0, .6)) * s, z, 0, 0, Math.PI / 2, s), true);
    add(armV, cactusMat, M(x + sd * .85 * s, (1.6 + rand(0, .5)) * s, z, 0, 0, 0, s), true);
  }
  proxy(unitBox, M(x, 1.3 * s, z, 0, 0, 0, .6 * s, 2.6 * s, .6 * s));
  addCollider(x - .4 * s, x + .4 * s, z - .4 * s, z + .4 * s);
}
function rock(x, z, s) {
  add(rockGeo, rockMat, M(x, s * .6, z, rand(0, 3), rand(0, 3), rand(0, 3), s, s * .75, s), true);
  proxy(unitBox, M(x, s * .6, z, 0, 0, 0, s * 1.6, s * 1.3, s * 1.6)); addCollider(x - s * .8, x + s * .8, z - s * .8, z + s * .8);
}
function deadTree(x, z) {
  add(treeTrunk, deadWood, M(x, 1.7, z), true);
  for (let i = 0; i < 4; i++) add(branchGeo, deadWood, M(x, 0, z).multiply(M(0, 2.2 + i * .3, 0, rand(-1, 1), rand(0, 6), rand(.6, 1.1))).multiply(M(0, .6, 0)), true);
  addCollider(x - .35, x + .35, z - .35, z + .35);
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

/* ---------- mesas & mountains: one merged mesh, no shadows (they are far outside the shadow frustum) ---------- */
const mesaMat = lm(0xb4603a);
for (let i = 0; i < 22; i++) {
  const a = i / 22 * Math.PI * 2 + rand(-.1, .1), r = rand(170, 230), mesa = Math.random() < .5, h = rand(18, 46), rad = rand(12, 30);
  add(mesa ? new T.CylinderGeometry(rad * .8, rad, h, 8) : new T.ConeGeometry(rad, h, 6), mesaMat, M(Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r), false, false);
}
flush();

/* ---------- chunk culling: hide chunks beyond the chunk distance or outside the camera view ---------- */
const _fr = new T.Frustum(), _pm = new T.Matrix4(), _inv = new T.Matrix4(), _sph = new T.Sphere();
export function updateChunks(camera, dist) {
  camera.updateMatrixWorld();
  _inv.copy(camera.matrixWorld).invert(); _pm.multiplyMatrices(camera.projectionMatrix, _inv); _fr.setFromProjectionMatrix(_pm);
  const px = camera.position.x, pz = camera.position.z;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i], d = Math.hypot(c.x - px, c.z - pz) - c.r;
    let vis = d < dist;
    // chunks near the player stay on even if off-screen, so their shadows don't pop
    if (vis && d > 40) { _sph.center.set(c.x, c.y, c.z); _sph.radius = c.r + 2; vis = _fr.intersectsSphere(_sph); }
    c.mesh.visible = vis;
  }
}

/* ---------- tumbleweeds: one InstancedMesh, updated with reusable temps ---------- */
const NW = 8, weeds = [];
const weedMesh = new T.InstancedMesh(new T.IcosahedronGeometry(.55, 0), new T.MeshLambertMaterial({ color: 0x8a6a3a, wireframe: true }), NW);
weedMesh.frustumCulled = false; scene.add(weedMesh);
for (let i = 0; i < NW; i++) weeds.push({ x: rand(-60, 60), z: rand(-60, 40), rz: 0, v: rand(1.5, 3.5), vz: rand(-.5, .5) });
const _wm = new T.Matrix4(), _wq = new T.Quaternion(), _we = new T.Euler(), _wp = new T.Vector3(), _ws = new T.Vector3(1, 1, 1);
export function updateWorld(dt) {
  const now = performance.now();
  for (let i = 0; i < NW; i++) {
    const w = weeds[i];
    w.x += w.v * dt; w.z += w.vz * dt; w.rz -= w.v * dt * 1.8;
    if (w.x > 90) { w.x = -90; w.z = rand(-60, 40); }
    _we.set(0, 0, w.rz); _wq.setFromEuler(_we);
    _wp.set(w.x, .55 + Math.abs(Math.sin(now * .004 + w.v)) * .25, w.z);
    _wm.compose(_wp, _wq, _ws); weedMesh.setMatrixAt(i, _wm);
  }
  weedMesh.instanceMatrix.needsUpdate = true;
}
