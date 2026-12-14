// settings.js - Settings panel: chunk (render) distance and resolution. Saved in localStorage.
import { renderer, camera, scene, sky, $, G } from './core.js';

export const DISTS = [{ n: 'Short', d: 80 }, { n: 'Medium', d: 140 }, { n: 'Far', d: 220 }, { n: 'Ultra', d: 340 }];
export const RES = [{ n: 'Auto', s: 0 }, { n: '50%', s: .5 }, { n: '75%', s: .75 }, { n: '100%', s: 1 }];
const KEY = 'dustyGulchSettings';
const settings = { dist: 2, res: 0 };
try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v) { if (DISTS[v.dist]) settings.dist = v.dist; if (RES[v.res]) settings.res = v.res; } } catch (e) {}
export const getDistance = () => DISTS[settings.dist].d;

function apply() {
  const d = DISTS[settings.dist].d;
  camera.far = d + 40; camera.updateProjectionMatrix();
  scene.fog.near = Math.min(35, d * .2); scene.fog.far = d;
  sky.scale.setScalar(Math.max(.15, camera.far * .9 / 400));    // keep the sky dome inside the far plane
  const dpr = window.devicePixelRatio || 1, r = RES[settings.res];
  renderer.setPixelRatio(Math.max(.4, Math.min(r.s ? r.s * dpr : Math.min(dpr, 1.5), 2)));
  renderer.setSize(innerWidth, innerHeight);
  const c = renderer.domElement;
  $('distHint').textContent = 'Draw distance ' + d + ' units. Lower = faster.';
  $('resHint').textContent = 'Rendering at ' + c.width + ' x ' + c.height + ' pixels. Lower = faster.';
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {}
}
function segment(id, list, key, label) {
  const box = $(id); box.innerHTML = '';
  list.forEach((o, i) => {
    const b = document.createElement('button'); b.className = 'segbtn'; b.textContent = label(o);
    b.onclick = () => { settings[key] = i; paint(); apply(); };
    box.appendChild(b);
  });
}
function paint() {
  [['distSeg', 'dist'], ['resSeg', 'res']].forEach(([id, k]) => [...$(id).children].forEach((b, i) => b.classList.toggle('on', i === settings[k])));
}
let opener = 'menu';
function open(from) { opener = from; $('settings').classList.add('on'); }
export function initSettings() {
  segment('distSeg', DISTS, 'dist', o => o.n + ' · ' + o.d);
  segment('resSeg', RES, 'res', o => o.n);
  paint(); apply();
  $('settingsBtn').onclick = () => open('menu');
  $('settingsBtn2').onclick = () => open('pause');
  $('settingsBack').onclick = () => $('settings').classList.remove('on');
}
