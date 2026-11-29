// 剖切面：横断面（上下）、冠状面（前后）、矢状面（左右），滑块移动位置，可翻转保留哪一半。
// 用 three.js 的全局裁剪平面，切开后显示内部（结构内表面也画出来）；点选会忽略被切掉的部分。
import * as THREE from 'three';
const $ = s => document.querySelector(s);
let C, on = false, axis = 'y', pos = 0.6, flip = false, box = null, outline = null;
const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
const AX = {
  y: { zh: '横断面', hint: '上下切开（像 CT）', n: new THREE.Vector3(0, -1, 0) },
  z: { zh: '冠状面', hint: '前后切开', n: new THREE.Vector3(0, 0, -1) },
  x: { zh: '矢状面', hint: '左右切开', n: new THREE.Vector3(1, 0, 0) },
};
export const sectionPlane = () => (on ? plane : null);

function bodyBox() {
  const b = new THREE.Box3();
  C.meshes.forEach(m => { if (m.visible) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); } });
  return b.isEmpty() ? new THREE.Box3(new THREE.Vector3(-0.3, 0, -0.2), new THREE.Vector3(0.3, 1.8, 0.2)) : b;
}
function setDouble(v) {
  const mats = new Set(); C.meshes.forEach(m => mats.add(m.material)); if (C.GHOST) mats.add(C.GHOST);
  mats.forEach(mt => { if (!mt) return; if (mt.userData.side0 === undefined) mt.userData.side0 = mt.side; mt.side = v ? THREE.DoubleSide : mt.userData.side0; mt.needsUpdate = true; });
}
function update() {
  if (!on) return;
  const a = AX[axis], n = a.n.clone().multiplyScalar(flip ? -1 : 1);
  const lo = box.min[axis], hi = box.max[axis], c = lo + (hi - lo) * pos;
  const p = new THREE.Vector3(); p[axis] = c;
  plane.setFromNormalAndCoplanarPoint(n, p);
  // 切面位置的橙色边框
  const s = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3()); ctr[axis] = c;
  const u = axis === 'y' ? ['x', 'z'] : axis === 'z' ? ['x', 'y'] : ['z', 'y'];
  const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const v = ctr.clone(); v[u[0]] += i * s[u[0]] * 0.55; v[u[1]] += j * s[u[1]] * 0.55; v.addScaledVector(n, 0.002); return v; });
  outline.geometry.setFromPoints(pts); outline.visible = $('#secFrame')?.checked !== false;
  $('#secPos').value = Math.round(pos * 1000);
  $('#secLabel').textContent = `${a.zh} · ${a.hint} · 保留${{ y: flip ? '上' : '下', z: flip ? '前' : '后', x: flip ? '右' : '左' }[axis]}半`;
  C.requestRender();
}
export function setSection(v) {
  if (v === on) return; on = v;
  $('#vtools [data-act=section]')?.classList.toggle('on', on);
  if (on) {
    box = bodyBox();
    C.renderer.clippingPlanes = [plane];
    setDouble(true);
    if (!outline) { outline = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff8f00, transparent: true, opacity: 0.8, depthTest: false })); outline.renderOrder = 998; C.scene.add(outline); }
    outline.visible = true; $('#secPop').classList.remove('hidden'); update();
  } else {
    C.renderer.clippingPlanes = [];
    setDouble(false);
    if (outline) outline.visible = false; $('#secPop').classList.add('hidden'); C.requestRender();
  }
}
export function initSection(ctx) {
  C = ctx;
  const pop = document.createElement('div'); pop.id = 'secPop'; pop.className = 'pop hidden';
  pop.innerHTML = `<div class="secHead"><b>剖切面</b><button type="button" data-sec="close" title="关闭剖切">✕</button></div>
    <div class="secAxes"><button type="button" data-ax="y" class="on">横断面</button><button type="button" data-ax="z">冠状面</button><button type="button" data-ax="x">矢状面</button></div>
    <input id="secPos" type="range" min="0" max="1000" value="600">
    <div class="secRow"><button type="button" data-sec="flip">⇅ 翻转保留的一半</button><label><input id="secFrame" type="checkbox" checked> 显示切面框</label></div>
    <div id="secLabel" class="hint"></div>`;
  C.stage.appendChild(pop);
  pop.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ax) { axis = b.dataset.ax; pos = axis === 'y' ? 0.6 : 0.5; pop.querySelectorAll('[data-ax]').forEach(x => x.classList.toggle('on', x === b)); box = bodyBox(); update(); }
    if (b.dataset.sec === 'flip') { flip = !flip; update(); }
    if (b.dataset.sec === 'close') setSection(false);
  });
  pop.querySelector('#secPos').addEventListener('input', e => { pos = +e.target.value / 1000; update(); });
  pop.querySelector('#secFrame').addEventListener('change', update);
  window.__section = { setSection, get on() { return on; }, plane };
}
