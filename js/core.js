// core.js - renderer, scene, shared state, collision helpers, hook registries.
export const THREE = window.THREE;
const T = THREE;
export const $ = id => document.getElementById(id);
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[(Math.random() * a.length) | 0];

/* ---------- renderer / scene ---------- */
export const canvas = $('c');
export const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); // clamp: big FPS win on hi-dpi screens
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // main.js refreshes the shadow map every other frame
export const scene = new T.Scene();
scene.fog = new T.Fog(0xe9a66b, 35, 230);
export const camera = new T.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 600);
camera.rotation.order = 'YXZ';
scene.add(camera);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

export const sunDir = new T.Vector3(0.8, 0.34, 0.45).normalize();
export const sky = new T.Mesh(new T.SphereGeometry(400, 16, 10), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false,
  uniforms: { sunDir: { value: sunDir } },
  vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 vP;uniform vec3 sunDir;void main(){vec3 d=normalize(vP);float h=clamp(d.y,0.,1.);' +
    'vec3 hor=vec3(.96,.62,.36),mid=vec3(.80,.50,.52),top=vec3(.17,.30,.56);' +
    'vec3 c=mix(hor,mid,smoothstep(0.,.25,h));c=mix(c,top,smoothstep(.2,.8,h));' +
    'float s=max(dot(d,sunDir),0.);c+=vec3(1.,.55,.2)*pow(s,6.)*.6+vec3(1.,.85,.5)*pow(s,60.)*.7+vec3(1.,.95,.8)*smoothstep(.9985,.9992,s);' +
    'if(d.y<0.)c=hor*.95;gl_FragColor=vec4(c,1.);}'
}));
scene.add(sky);
scene.add(new T.HemisphereLight(0xffd7a0, 0x8a5a2b, 0.75));
export const sun = new T.DirectionalLight(0xffb878, 1.15);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
// Tight shadow frustum around the player (the light follows the player): 64x64 world units on a 1024 map = 16 texels per unit
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 40, far: 130 });
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);

/* ---------- procedural textures ---------- */
export function ctex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  if (rx) t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}
export const sandTex = ctex(256, 256, (g, w, h) => {
  g.fillStyle = '#d9a566'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { const v = (Math.random() * 40 - 20) | 0; g.fillStyle = 'rgba(' + (v > 0 ? 255 : 90) + ',' + (v > 0 ? 220 : 60) + ',120,' + Math.abs(v) / 160 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}, 140, 140);
export const dirtTex = ctex(256, 256, (g, w, h) => {
  g.fillStyle = '#a8754a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) { const v = (Math.random() * 50 - 25) | 0; g.fillStyle = v > 0 ? 'rgba(255,210,150,' + v / 150 + ')' : 'rgba(50,25,10,' + (-v) / 120 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); }
  g.strokeStyle = 'rgba(60,30,10,.25)'; g.lineWidth = 5;
  for (let x = 40; x < w; x += 170) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 8, h); g.stroke(); }
}, 4, 40);
export function plankTex(base) {
  return ctex(128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + 3, 0, 3, h); }
    for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(0,0,0,' + Math.random() * .12 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1, 6 + Math.random() * 14); }
  }, 1, 1);
}
export function signTex(text, bg) {
  return ctex(512, 128, (g, w, h) => {
    g.fillStyle = bg || '#3a2210'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8b445'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#f6e3b4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 64; g.font = 'bold ' + fs + 'px Georgia,serif';
    while (g.measureText(text).width > w - 50 && fs > 20) { fs -= 4; g.font = 'bold ' + fs + 'px Georgia,serif'; }
    g.fillText(text, w / 2, h / 2 + 4);
  });
}

/* ---------- collision ---------- */
export const colliders = [];
export const solids = [];
export function addCollider(x0, x1, z0, z1) { colliders.push({ x0, x1, z0, z1 }); }
export function resolve(p, r) {
  for (const c of colliders) {
    const cx = Math.max(c.x0, Math.min(p.x, c.x1)), cz = Math.max(c.z0, Math.min(p.z, c.z1));
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-6) { const d = Math.sqrt(d2), push = r - d; p.x += dx / d * push; p.z += dz / d * push; }
      else {
        const l = p.x - c.x0, rr = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, rr, t, b);
        if (m === l) p.x = c.x0 - r; else if (m === rr) p.x = c.x1 + r; else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r;
      }
    }
  }
}
// Shared materials and geometries: identical colors/sizes reuse one object (fewer GPU state changes, less memory).
const lmCache = new Map();
export function lm(color, map) {
  const key = map ? color + ':' + map.uuid : color;
  let m = lmCache.get(key);
  if (!m) { m = new T.MeshLambertMaterial({ color, map: map || null }); lmCache.set(key, m); }
  return m;
}
const boxCache = new Map();
export function boxGeo(w, h, d) {
  const k = w + ',' + h + ',' + d;
  let g = boxCache.get(k);
  if (!g) { g = new T.BoxGeometry(w, h, d); boxCache.set(k, g); }
  return g;
}
export function bx(w, h, d, mat, x, y, z, parent, shadow) {
  const m = new T.Mesh(boxGeo(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow !== false; m.receiveShadow = true;
  (parent || scene).add(m);
  return m;
}

/* ---------- shared state ---------- */
export const P = {
  pos: new T.Vector3(0, 0, 34), vy: 0, hp: 100, maxhp: 100, yaw: 0, pitch: 0, ground: true, speed: 0,
  cd: 0, reload: 0, mount: null, frozen: false, lockWeapon: false
};
export const G = {
  state: 'menu', mode: 'waves', wave: 0, toSpawn: 0, spawnT: 0, between: 0, bounty: 0, kills: 0,
  charge: 0, deadeye: 0, ts: 1, paused: false, bossPending: false, shake: 0
};
export const keys = {};
export const enemies = [];
export const pickups = [];
export const ray = new T.Raycaster();

/* Registries mods can plug into.
   hooks.update(dt,raw) per frame | hooks.key(code) | hooks.kill(enemy,head) | hooks.reset() on new game
   hooks.ammo() when ammo is picked up | hooks.beforeFire(weapon) return false to cancel a shot
   modes[id] = { start(), update(dt), overLabel() } */
export const hooks = { update: [], key: [], kill: [], reset: [], ammo: [], beforeFire: [] };
export const modes = {};
