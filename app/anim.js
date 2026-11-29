// 动作动画：在现有模型上搭全身骨架（脊柱 7 节、头、下颌、肩带、肩、肘、髋、膝、踝），
// 自动蒙皮全部已加载的结构，播放关节动作；支持站、坐、仰卧、俯卧、四点跪等姿势和阻力箭头。
// 播放时隐藏 / 淡化 / 点选全部照常可用。
import * as THREE from 'three';
import { buildTestAnims } from './anim-tests.js';
const $ = s => document.querySelector(s);
const D2R = Math.PI / 180;
const ss = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let C;                  // ctx：meshes, meshByName, scene, camera, loadSystem, requestRender, setPhase, replaceMesh, highlight, frameTo
let rig = null;
const skinned = new Set();

// ───────── 训练动作动画 ─────────
// keys: [时间 0–1, {关节.自由度: 角度}]；tested side = 右侧，左侧自动镜像
const EX_ANIMS = {
  curl: {
    name: '肱二头肌弯举', dur: 3.2, allowBoth: true,
    keys: [[0, { 'el.flex': 2 }], [0.42, { 'el.flex': 138 }], [0.52, { 'el.flex': 138 }], [1, { 'el.flex': 2 }]],
    phases: [[0, 0.42, 'con', '向心收缩：屈肘上举，肱二头肌缩短发力'], [0.42, 0.52, 'iso', '顶峰停顿：保持收缩'], [0.52, 1, 'ecc', '离心收缩：慢慢放下，肱二头肌在拉长中控制']],
    primary: ['Long head of biceps brachii', 'Short head of biceps brachii', 'Brachialis muscle'], secondary: ['Brachioradialis muscle'],
    frame: 'arm', view: [-1, 0.12, 0.3],
  },
  hammer_curl: {
    name: '锤式弯举', dur: 3.2, allowBoth: true,
    keys: [[0, { 'el.flex': 2 }], [0.42, { 'el.flex': 130 }], [0.52, { 'el.flex': 130 }], [1, { 'el.flex': 2 }]],
    phases: [[0, 0.42, 'con', '向心收缩：屈肘上举'], [0.42, 0.52, 'iso', '顶峰停顿'], [0.52, 1, 'ecc', '离心收缩：慢慢放下']],
    primary: ['Brachialis muscle', 'Brachioradialis muscle'], secondary: ['Long head of biceps brachii', 'Short head of biceps brachii'],
    frame: 'arm', view: [-1, 0.12, 0.3],
  },
  triceps_ext: {
    name: '臂屈伸（下压）', dur: 3.0, allowBoth: true,
    keys: [[0, { 'el.flex': 95 }], [0.4, { 'el.flex': 3 }], [0.5, { 'el.flex': 3 }], [1, { 'el.flex': 95 }]],
    phases: [[0, 0.4, 'con', '向心收缩：伸肘下压，肱三头肌缩短发力'], [0.4, 0.5, 'iso', '底部停顿'], [0.5, 1, 'ecc', '离心收缩：慢慢回到屈肘']],
    primary: ['Long head of triceps brachii', 'Lateral head of triceps brachii', 'Medial head of triceps brachii'], secondary: ['Anconeus muscle'],
    frame: 'arm', view: [-1, 0.15, -0.35],
  },
};
let TEST_ANIMS = {};
const getAnim = id => EX_ANIMS[id] || TEST_ANIMS[id];
export const hasAnim = id => !!getAnim(id);

// ───────── 几何工具 ─────────
function eachV(m, step, fn) {
  m.updateMatrixWorld(true);
  const p = m.geometry.attributes.position, e = m.matrixWorld.elements;
  for (let i = 0; i < p.count; i += step) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    fn(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], i);
  }
}
const pts = (m, step = 2) => { const o = []; if (m) eachV(m, step, (x, y, z) => o.push(new THREE.Vector3(x, y, z))); return o; };
const centroid = P => P.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(Math.max(1, P.length));
const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
function yRange(P) { let lo = Infinity, hi = -Infinity; P.forEach(p => { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }); return [lo, hi]; }
const bone = (base, side) => C.meshes.find(m => m.userData.sys === 'skeletal' && m.userData.base === base && (side == null || m.userData.side === side));
const bones = re => C.meshes.filter(m => m.userData.sys === 'skeletal' && re.test(m.userData.base));
const argmax = (P, f) => P.reduce((b, p) => (f(p) > f(b) ? p : b), P[0]);

// 股骨头 / 肱骨头中心：顶部一段里靠内侧（靠身体中线）的点
function ballCenter(m) {
  const P = pts(m, 2), [lo, hi] = yRange(P), top = P.filter(p => p.y >= hi - (hi - lo) * 0.12);
  const xs = top.map(p => Math.abs(p.x)).sort((a, b) => a - b), cut = xs[Math.floor(xs.length * 0.45)];
  return centroid(top.filter(p => Math.abs(p.x) <= cut));
}
function elbowJoint(side) {
  const hum = bone('Humerus', side), rad = bone('Radius', side), uln = bone('Ulna', side);
  const H = pts(hum, 2), [lo, hi] = yRange(H), low = H.filter(p => p.y <= lo + (hi - lo) * 0.07);
  const E = centroid(low);
  let a = low[0], b = low[0]; low.forEach(p => { if (p.x < a.x) a = p; if (p.x > b.x) b = p; });
  const axis = b.clone().sub(a).normalize();
  const fr = [...pts(rad, 2), ...pts(uln, 2)], [l2, h2] = yRange(fr);
  const W = centroid(fr.filter(p => p.y <= l2 + (h2 - l2) * 0.05));
  const test = W.clone().sub(E).applyAxisAngle(axis, 0.3).add(E);
  if (test.z < W.z) axis.negate();           // 屈肘时手要向前（+z）
  return { E, W, axis };
}

// ───────── 距离场（肩胛骨+锁骨、下颌骨）：用来决定附近的肌肉跟随多少 ─────────
function buildDF(meshList, pad = 0.035, cell = 0.005) {
  const P = []; meshList.filter(Boolean).forEach(m => eachV(m, 2, (x, y, z) => P.push(x, y, z)));
  if (!P.length) return null;
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
  for (let k = 0; k < 3; k++) { mn[k] -= pad; mx[k] += pad; }
  const n = mn.map((v, k) => Math.ceil((mx[k] - v) / cell) + 1), g = new Float32Array(n[0] * n[1] * n[2]).fill(pad * 2);
  const r = Math.ceil(pad / cell);
  for (let i = 0; i < P.length; i += 3) {
    const ci = Math.round((P[i] - mn[0]) / cell), cj = Math.round((P[i + 1] - mn[1]) / cell), ck = Math.round((P[i + 2] - mn[2]) / cell);
    for (let a = Math.max(0, ci - r); a <= Math.min(n[0] - 1, ci + r); a++) {
      const dx = mn[0] + a * cell - P[i];
      for (let b = Math.max(0, cj - r); b <= Math.min(n[1] - 1, cj + r); b++) {
        const dy = mn[1] + b * cell - P[i + 1];
        for (let c = Math.max(0, ck - r); c <= Math.min(n[2] - 1, ck + r); c++) {
          const dz = mn[2] + c * cell - P[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), id = (a * n[1] + b) * n[2] + c;
          if (d < g[id]) g[id] = d;
        }
      }
    }
  }
  return (x, y, z) => {
    const fx = (x - mn[0]) / cell, fy = (y - mn[1]) / cell, fz = (z - mn[2]) / cell;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= n[0] - 1 || fy >= n[1] - 1 || fz >= n[2] - 1) return 1;
    const i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k, G = (a, b, c) => g[(a * n[1] + b) * n[2] + c];
    return ((G(i, j, k) * (1 - w) + G(i, j, k + 1) * w) * (1 - v) + (G(i, j + 1, k) * (1 - w) + G(i, j + 1, k + 1) * w) * v) * (1 - u)
      + ((G(i + 1, j, k) * (1 - w) + G(i + 1, j, k + 1) * w) * (1 - v) + (G(i + 1, j + 1, k) * (1 - w) + G(i + 1, j + 1, k + 1) * w) * v) * u;
  };
}

// ───────── 骨架 ─────────
const BONE_NAMES = ['root', 'L5', 'L3', 'T12', 'T7', 'C7', 'C4', 'C1', 'jaw', 'gird_r', 'sh_r', 'el_r', 'fa_r', 'wr_r', 'gird_l', 'sh_l', 'el_l', 'fa_l', 'wr_l', 'hip_r', 'kn_r', 'an_r', 'hip_l', 'kn_l', 'an_l'];
const CHAIN = ['root', 'L5', 'L3', 'T12', 'T7', 'C7', 'C4', 'C1'];
// 每个脊柱关节的过渡宽度 R 和前低后高的倾斜度 t（颈前、下巴比后面低）
const CHAIN_J = { L5: [0.022, 0], L3: [0.028, 0], T12: [0.032, 0], T7: [0.036, 0.12], C7: [0.018, 0.35], C4: [0.016, 0.35], C1: [0.012, 0.9] };

function buildRig() {
  const J = {}, side = {};
  const vc = n => centroid(pts(bone(n), 3));
  const L1 = vc('Vertebra L1'), L2 = vc('Vertebra L2'), L3 = vc('Vertebra L3'), L5 = vc('Vertebra L5'), T1 = vc('Vertebra T1'), T6 = vc('Vertebra T6'),
    T7 = vc('Vertebra T7'), T12 = vc('Vertebra T12'), C4 = vc('Vertebra C4'), C5 = vc('Vertebra C5'), C7 = vc('Vertebra C7'), AT = vc('Atlas (C1)');
  const fix = (v, dz) => { v.x = 0; v.z += dz; return v; };
  J.L5 = fix(L5.clone().add(new THREE.Vector3(0, -0.017, 0)), 0.012); J.L3 = fix(mid(L2, L3), 0.012); J.T12 = fix(mid(T12, L1), 0.012);
  J.T7 = fix(mid(T6, T7), 0.012); J.C7 = fix(mid(C7, T1), 0.01); J.C4 = fix(mid(C4, C5), 0.008); J.C1 = fix(AT.clone().add(new THREE.Vector3(0, 0.012, 0)), 0.01);
  // 下颌关节：下颌骨最高处偏后的点（髁突）
  const MP = pts(bone('Mandible'), 2), [ml, mh] = yRange(MP), topM = MP.filter(p => p.y >= mh - (mh - ml) * 0.08);
  const zs = topM.map(p => p.z).sort((a, b) => a - b), zc = zs[Math.floor(zs.length * 0.5)];
  J.jaw = centroid(topM.filter(p => p.z <= zc)); J.jaw.x = 0;
  for (const sd of ['r', 'l']) {
    const el = elbowJoint(sd), clav = pts(bone('Clavicle', sd), 2);
    const cx = clav.map(p => Math.abs(p.x)).sort((a, b) => a - b), cc = cx[Math.floor(cx.length * 0.08)];
    J['gird_' + sd] = centroid(clav.filter(p => Math.abs(p.x) <= cc));
    J['sh_' + sd] = ballCenter(bone('Humerus', sd)); J['el_' + sd] = el.E; J['fa_' + sd] = el.E.clone(); J['wr_' + sd] = el.W.clone();
    J['hip_' + sd] = ballCenter(bone('Femur', sd));
    const F = pts(bone('Femur', sd), 2), [fl, fh] = yRange(F); J['kn_' + sd] = centroid(F.filter(p => p.y <= fl + (fh - fl) * 0.06)).add(new THREE.Vector3(0, 0.012, 0));
    J['an_' + sd] = centroid(pts(bone('Talus', sd), 2)).add(new THREE.Vector3(0, 0.008, 0));
    side[sd] = { W: el.W, elAxis: el.axis, faAxis: el.W.clone().sub(el.E).normalize() };
  }
  J.root = mid(J.hip_r, J.hip_l);
  const parent = { L5: 'root', L3: 'L5', T12: 'L3', T7: 'T12', C7: 'T7', C4: 'C7', C1: 'C4', jaw: 'C1', gird_r: 'T7', sh_r: 'gird_r', el_r: 'sh_r', fa_r: 'el_r', wr_r: 'fa_r', gird_l: 'T7', sh_l: 'gird_l', el_l: 'sh_l', fa_l: 'el_l', wr_l: 'fa_l',
    hip_r: 'root', kn_r: 'hip_r', an_r: 'kn_r', hip_l: 'root', kn_l: 'hip_l', an_l: 'kn_l' };
  const B = {};
  for (const n of BONE_NAMES) {
    const b = new THREE.Bone(); b.name = n; B[n] = b;
    if (n === 'root') b.position.copy(J.root); else { B[parent[n]].add(b); b.position.copy(J[n]).sub(J[parent[n]]); }
    b.userData.restPos = b.position.clone(); b.userData.restWorld = J[n].clone();
  }
  C.scene.add(B.root); B.root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(BONE_NAMES.map(n => B[n]));
  const index = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));
  const DF = { gird_r: buildDF([bone('Scapula', 'r'), bone('Clavicle', 'r')]), gird_l: buildDF([bone('Scapula', 'l'), bone('Clavicle', 'l')]),
    jaw: buildDF([bone('Mandible'), ...bones(/^Lower (medial|lateral|canine|first|second)/)], 0.025, 0.004) };
  const R = { J, B, side, skeleton, index, DF };
  R.lm = buildLandmarks(R);
  R.postures = buildPostures(R);
  return R;
}

// 体表参考点（阻力箭头、取景用）：{ bone, p 静止时的世界坐标, clear 箭头离表面的距离 }
function buildLandmarks(R) {
  const L = {}, J = R.J;
  const skull = bones(/^(Frontal|Parietal|Occipital|Temporal) bone$/).flatMap(m => pts(m, 3));
  const mand = pts(bone('Mandible'), 2), zmax = Math.max(...mand.map(p => p.z));
  const add = (k, b, p, clear) => { L[k] = { bone: b, p, clear }; };
  add('chin', 'jaw', argmax(mand, p => p.z), 0.012);
  add('chinUnder', 'jaw', argmax(mand.filter(p => p.z > zmax - 0.025), p => -p.y), 0.012);
  const inc = pts(bone('Lower medial incisor', 'r') || bone('Lower medial incisor'), 1);
  add('lowerTeeth', 'jaw', inc.length ? argmax(inc, p => p.y) : L.chin.p.clone(), 0.004);
  add('forehead', 'C1', argmax(pts(bone('Frontal bone'), 3), p => p.z + 0.3 * p.y), 0.008);
  add('headTop', 'C1', argmax(skull, p => p.y), 0.01);
  add('sternum', 'T7', argmax(pts(bone('Body of sternum'), 2), p => p.z), 0.02);
  for (const sd of ['r', 'l']) {
    const sx = sd === 'r' ? -1 : 1;     // 身体右侧在 -X
    add('jawSide_' + sd, 'jaw', argmax(mand, p => p.x * sx), 0.012);
    add('headSide_' + sd, 'C1', argmax(skull, p => p.x * sx), 0.01);
    add('headSideBack_' + sd, 'C1', argmax(skull, p => 0.7 * p.x * sx - 0.7 * p.z + 0.2 * p.y), 0.01);
    add('occiput_' + sd, 'C1', argmax(pts(bone('Occipital bone'), 2), p => -p.z + 0.35 * p.x * sx), 0.01);
    const c4 = argmax(pts(bone('Vertebra C4'), 2), p => -p.z).clone(); c4.x = 0.02 * sx;
    add('neckBack_' + sd, 'C4', c4, 0.035);
    add('acromion_' + sd, 'gird_' + sd, argmax(pts(bone('Scapula', sd), 2), p => p.y + 0.4 * p.x * sx), 0.012);
    const E = J['el_' + sd], W = R.side[sd].W, S = J['sh_' + sd];
    add('arm_' + sd, 'sh_' + sd, S.clone().lerp(E, 0.8), 0.045);
    add('forearm_' + sd, 'el_' + sd, E.clone().lerp(W, 0.6), 0.035);
    add('fist_' + sd, 'wr_' + sd, W.clone().add(W.clone().sub(E).normalize().multiplyScalar(0.07)), 0.03);
    add('hand_' + sd, 'wr_' + sd, centroid(pts(bone('Third metacarpal bone', sd), 2)), 0.018);
    const H = J['hip_' + sd], K = J['kn_' + sd], An = J['an_' + sd];
    add('thigh_' + sd, 'hip_' + sd, H.clone().lerp(K, 0.85), 0.06);
    add('shin_' + sd, 'kn_' + sd, K.clone().lerp(An, 0.85), 0.04);
    add('heel_' + sd, 'an_' + sd, argmax(pts(bone('Calcaneus', sd), 2), p => -p.z), 0.012);
    add('foot_' + sd, 'an_' + sd, argmax(pts(bone('Second metatarsal bone', sd), 2), p => p.y), 0.012);
    add('footLat_' + sd, 'an_' + sd, argmax(pts(bone('Fifth metatarsal bone', sd), 2), p => p.x * sx), 0.012);
    add('footMed_' + sd, 'an_' + sd, argmax(pts(bone('First metatarsal bone', sd), 2), p => -p.x * sx), 0.012);
    add('toes_' + sd, 'an_' + sd, argmax(pts(bone('Proximal phalanx of first finger of foot', sd), 2), p => -p.y + p.z), 0.012);
  }
  return L;
}

// 姿势：根骨（骨盆）旋转 + 平移，以及默认关节角度、道具（床、椅子、地垫）
function buildPostures(R) {
  const J = R.J, P0 = J.root;
  const thigh = J.hip_r.distanceTo(J.kn_r), arm = J.sh_r.distanceTo(J.el_r) + J.el_r.distanceTo(R.side.r.W) + 0.07;
  const torso = mid(J.sh_r, J.sh_l).distanceTo(P0);
  const hipH = thigh + 0.06, shH = arm, p = Math.asin(THREE.MathUtils.clamp((shH - hipH) / torso, -0.5, 0.5)), pd = p / D2R;
  const q = (ax, deg) => new THREE.Quaternion().setFromAxisAngle(ax, deg * D2R), X = new THREE.Vector3(1, 0, 0);
  const seat = 0.46;
  return {
    stand: { q: new THREE.Quaternion(), pos: P0.clone(), base: {} },
    sit: { q: new THREE.Quaternion(), pos: new THREE.Vector3(P0.x, seat + 0.09, P0.z), base: { 'hip.flex': 90, 'hipO.flex': 90, 'kn.flex': 90, 'knO.flex': 90 },
      prop: { size: [0.5, seat, 0.42], at: [P0.x, seat / 2, P0.z + 0.12] } },
    supine: { q: q(X, -90), pos: P0.clone(), base: {}, prop: { size: [0.62, 0.05, 2.1], at: [P0.x, P0.y - 0.115 - 0.025, P0.z - 0.25] } },
    supineKB: { q: q(X, -90), pos: P0.clone(), base: { 'hip.flex': 45, 'hipO.flex': 45, 'kn.flex': 110, 'knO.flex': 110 }, prop: { size: [0.62, 0.05, 2.1], at: [P0.x, P0.y - 0.115 - 0.025, P0.z - 0.25] } },
    prone: { q: q(X, 90), pos: P0.clone(), base: { 'an.df': -25, 'anO.df': -25 }, prop: { size: [0.62, 0.05, 2.1], at: [P0.x, P0.y - 0.125 - 0.025, P0.z + 0.25] } },
    side: { q: new THREE.Quaternion(), sideZ: 90, pos: new THREE.Vector3(P0.x, 0, P0.z), base: { 'root.y': 0.15 },
      prop: { size: [1.9, 0.02, 0.8], at: [P0.x - 0.25, -0.01, P0.z + 0.1], mirrorX: true } },
    sideU: { q: new THREE.Quaternion(), sideZ: -90, pos: new THREE.Vector3(P0.x, 0, P0.z), base: { 'root.y': 0.15, 'hipO.flex': 35, 'knO.flex': 50 },
      prop: { size: [1.9, 0.02, 0.8], at: [P0.x + 0.25, -0.01, P0.z + 0.1], mirrorX: true } },
    quad: { q: q(X, 90 - pd), pos: new THREE.Vector3(P0.x, hipH, P0.z), base: { 'sh.flex': 90 - pd, 'shO.flex': 90 - pd, 'hip.flex': 90 - pd, 'hipO.flex': 90 - pd, 'kn.flex': 90, 'knO.flex': 90, 'an.df': -35, 'anO.df': -35 },
      prop: { size: [0.9, 0.02, 1.3], at: [P0.x, -0.01, P0.z + 0.25] } },
  };
}

// ───────── 蒙皮权重 ─────────
const JAW_RE = /masseter|pterygoid|mentalis|depressor anguli|depressor labii|digastric|mylohyoid|geniohyoid|genioglossus|platysma/i;
const NO_GIRD_RE = /intercostal|levatores costarum|subcostal|transversus thoracis|diaphragm/i;
const HEAD_BONES = /^(Parietal|Frontal|Occipital|Temporal|Sphenoid|Ethmoid|Lacrimal|Nasal|Palatine|Zygomatic|Vomer|Maxilla|Inferior nasal concha|Malleus|Incus|Stapes|Sinus|Major alar|Lateral process of nasal|Nasal septal|Upper |Posterior cells|Middle cells|Anterior cells)/;
function rigidKey(u, sd) {
  const b = u.base;
  if (u.sys !== 'skeletal') return null;
  if (HEAD_BONES.test(b)) return 'C1';
  if (b === 'Mandible' || /^Lower /.test(b)) return 'jaw';
  if (/^(Hyoid|Thyroid|Cricoid|Arytenoid|Corniculate)/.test(b)) return 'C4';
  if (/^(Clavicle|Scapula)$/.test(b)) return 'gird_' + sd;
  if (b === 'Humerus') return 'sh_' + sd;
  if (b === 'Ulna') return 'el_' + sd;
  if (b === 'Radius') return 'fa_' + sd;
  if (/of hand|metacarpal|^(Capitate|Hamate|Lunate|Pisiform|Scaphoid|Trapezium|Trapezoid|Triquetrum) bone/.test(b)) return 'wr_' + sd;
  if (/^(Hip bone|Sacrum|Coccyx)$/.test(b)) return 'root';
  if (b === 'Femur') return 'hip_' + sd;
  if (/^(Tibia|Fibula|Patella)$/.test(b)) return 'kn_' + sd;
  if (/^(Talus|Calcaneus|Navicular|Cuboid)|cuneiform|metatarsal|of foot/.test(b)) return 'an_' + sd;
  return 'chain';     // 椎骨、肋骨、胸骨：按整块所在高度归到脊柱某一节
}
function chainWeights(x, y, z, out) {
  const J = rig.J; let prev = 1, sum = 0;
  for (let k = 1; k < CHAIN.length; k++) {
    const n = CHAIN[k], j = J[n], [R, t] = CHAIN_J[n];
    const a = ss(y - j.y + t * (z - j.z), -R, R);
    out[k - 1] = Math.max(0, prev - a); prev = Math.min(prev, a);
  }
  out[CHAIN.length - 1] = prev;
  for (let k = 0; k < CHAIN.length; k++) sum += out[k];
  for (let k = 0; k < CHAIN.length; k++) out[k] /= sum || 1;
}

function skinMesh(m) {
  if (skinned.has(m) || m.isSkinnedMesh) return;
  const g = m.geometry, n = g.attributes.position.count, u = m.userData;
  const grp = u.groups.join(' ');
  const isUL = /upper limb/i.test(grp), isLL = /lower limb/i.test(grp), isHead = u.sys === 'muscular' && /Cranial part|Fasciae of head|Muscles of head/i.test(grp);
  const isMuscle = u.sys === 'muscular';
  const jawy = JAW_RE.test(u.base), noGird = NO_GIRD_RE.test(u.base) || u.sys === 'skeletal' || isLL || isHead;
  const sIdx = new Uint16Array(n * 4), sW = new Float32Array(n * 4);
  const J = rig.J, I = rig.index, ch = new Float32Array(CHAIN.length);
  // 刚性骨骼：整块跟随一节
  let rigid = null;
  if (u.sys === 'skeletal') {
    let cx = 0, cy = 0, cz = 0, c = 0; eachV(m, 7, (x, y, z) => { cx += x; cy += y; cz += z; c++; }); cx /= c; cy /= c; cz /= c;
    const sd = u.side || (cx >= 0 ? 'l' : 'r');
    rigid = rigidKey(u, sd);
    if (rigid === 'chain') { chainWeights(cx, cy, cz, ch); let bi = 0; ch.forEach((w, k) => { if (w > ch[bi]) bi = k; }); rigid = CHAIN[bi]; }
  }
  const cand = [];
  const push = (b, w) => { if (w > 1e-4) cand.push([I[b], w]); };
  eachV(m, 1, (x, y, z, i) => {
    cand.length = 0;
    if (rigid) push(rigid, 1);
    else {
      const sd = u.side || (x >= 0 ? 'l' : 'r'), mx = sd === 'r' ? 1 : -1;   // mx：指向身体中线的 x 方向
      // 上肢
      let a = 0, f = 0, tw = 0, hd = 0;
      if (!isLL && !isHead) {
        const S = J['sh_' + sd], E = J['el_' + sd], W = rig.side[sd].W;
        let dx = E.x - S.x, dy = E.y - S.y, dz = E.z - S.z; const Lu = Math.hypot(dx, dy, dz); dx /= Lu; dy /= Lu; dz /= Lu;
        const s = (x - S.x) * dx + (y - S.y) * dy + (z - S.z) * dz, sc = Math.min(Lu, Math.max(0, s));
        const rx = x - S.x - dx * sc, ry = y - S.y - dy * sc, rz = z - S.z - dz * sc, dist = Math.hypot(rx, ry, rz), medial = rx * mx;
        if (isUL) { a = ss(s, -0.03, 0.035) * (1 - ss(medial, 0.045, 0.075)); if (s > Lu * 0.45) a = Math.max(a, ss(s, Lu * 0.45, Lu * 0.7)); }
        else a = ss(s, 0.01, 0.06) * (1 - ss(dist, 0.035, 0.06)) * (1 - ss(medial, 0.015, 0.035)) * (1 - ss(s, Lu + 0.04, Lu + 0.09));
        if (a > 0) {
          const fx = W.x - E.x, fy = W.y - E.y, fz = W.z - E.z, Lf = Math.hypot(fx, fy, fz), uf = ((x - E.x) * fx + (y - E.y) * fy + (z - E.z) * fz) / Lf;
          f = ss(uf, -0.025, 0.03);
          if (isUL || u.sys !== 'muscular') { tw = ss(uf, Lf * 0.15, Lf * 0.85); hd = ss(uf - Lf, -0.012, 0.02); }   // 前臂旋转逐渐过渡；腕以下跟手走
        }
      }
      // 下肢
      let l = 0, k = 0, an = 0;
      if (!isUL && !isHead && !/Cervical|Muscles of thorax|Fasciae of thorax/.test(grp)) {
        const H = J['hip_' + sd], K = J['kn_' + sd], A = J['an_' + sd];
        let dx = K.x - H.x, dy = K.y - H.y, dz = K.z - H.z; const Lt = Math.hypot(dx, dy, dz); dx /= Lt; dy /= Lt; dz /= Lt;
        const s = (x - H.x) * dx + (y - H.y) * dy + (z - H.z) * dz, sc = Math.min(Lt, Math.max(0, s));
        const medial = (x - H.x - dx * sc) * mx;
        if (isLL) { l = ss(s, -0.06, 0.04) * (1 - ss(medial, 0.11, 0.15)); if (s > Lt * 0.4) l = Math.max(l, ss(s, Lt * 0.4, Lt * 0.6)); }
        else l = ss(s, 0.0, 0.07) * (1 - ss(medial, 0.07, 0.1));
        if (l > 0) {
          let sx = A.x - K.x, sy = A.y - K.y, sz = A.z - K.z; const Ls = Math.hypot(sx, sy, sz);
          k = ss(((x - K.x) * sx + (y - K.y) * sy + (z - K.z) * sz) / Ls, -0.03, 0.03);
          an = k * ss(A.y - y, -0.012, 0.022);
        }
      }
      const lim = a + l; if (lim > 1) { a /= lim; l /= lim; }
      const rest = Math.max(0, 1 - a - l);
      const gd = noGird ? 1 : rig.DF['gird_' + sd](x, y, z), gw = noGird ? 0 : 1 - ss(gd, 0.006, 0.03);
      const jw = jawy ? 1 - ss(rig.DF.jaw(x, y, z), 0.004, 0.02) : 0;
      const trunk = rest * (1 - gw);
      push('sh_' + sd, a * (1 - f)); push('el_' + sd, a * f * (1 - hd) * (1 - tw)); push('fa_' + sd, a * f * (1 - hd) * tw); push('wr_' + sd, a * f * hd);
      push('hip_' + sd, l * (1 - k)); push('kn_' + sd, l * (k - an)); push('an_' + sd, l * an);
      push('gird_' + sd, rest * gw); push('jaw', trunk * jw);
      if (isHead) push('C1', trunk * (1 - jw));
      else { chainWeights(x, y, z, ch); for (let c = 0; c < CHAIN.length; c++) push(CHAIN[c], trunk * (1 - jw) * ch[c]); }
      if (!cand.length) push('root', 1);
      cand.sort((p, q) => q[1] - p[1]);
    }
    let sum = 0; const nn = Math.min(4, cand.length);
    for (let c = 0; c < nn; c++) sum += cand[c][1];
    for (let c = 0; c < nn; c++) { sIdx[i * 4 + c] = cand[c][0]; sW[i * 4 + c] = cand[c][1] / sum; }
  });
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4));
  const sm = new THREE.SkinnedMesh(g, m.material);
  sm.name = m.name; sm.userData = m.userData; sm.renderOrder = m.renderOrder; sm.visible = m.visible;
  m.parent.add(sm); sm.position.copy(m.position); sm.quaternion.copy(m.quaternion); sm.scale.copy(m.scale);
  sm.updateMatrixWorld(true);
  sm.bind(rig.skeleton, sm.matrixWorld);
  sm.frustumCulled = false;
  C.replaceMesh(m, sm); m.removeFromParent();
  skinned.add(sm);
}
async function ensureRig() {
  await C.loadSystem('skeletal'); await C.loadSystem('muscular');
  if (!rig) { const t0 = performance.now(); rig = buildRig(); console.debug('rig', Math.round(performance.now() - t0), 'ms'); }
  const todo = C.meshes.filter(m => !m.isSkinnedMesh), t1 = performance.now();
  for (let i = 0; i < todo.length; i++) {
    skinMesh(todo[i]);
    if (i % 160 === 159) { $('#apPhase').textContent = `正在准备骨架… ${Math.round(i / todo.length * 100)}%`; await new Promise(r => setTimeout(r, 0)); }
  }
  if (todo.length) console.debug('skin', todo.length, Math.round(performance.now() - t1), 'ms');
}
addEventListener('system-loaded', () => { if (rig) C.meshes.filter(m => !m.isSkinnedMesh).forEach(skinMesh); });

// ───────── 姿势计算 ─────────
const QX = new THREE.Vector3(1, 0, 0), QY = new THREE.Vector3(0, 1, 0), QZ = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const qa = (ax, deg) => new THREE.Quaternion().setFromAxisAngle(ax, deg * D2R);
function qMul(...qs) { const r = new THREE.Quaternion(); qs.forEach(q => r.multiply(q)); return r; }
const SPINE_SPLIT = { flex: [0.3, 0.3, 0.25, 0.15], lat: [0.2, 0.3, 0.3, 0.2], rot: [0.05, 0.1, 0.4, 0.45] };
const NECK_SPLIT = { flex: [0.3, 0.45, 0.25], lat: [0.3, 0.5, 0.2], rot: [0.15, 0.35, 0.5] };

function sample(keys, x) {
  let i = 0; while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const [t0, A] = keys[i], [t1, B] = keys[Math.min(i + 1, keys.length - 1)];
  const k = t1 > t0 ? Math.min(1, Math.max(0, (x - t0) / (t1 - t0))) : 1, e = k * k * (3 - 2 * k), out = {};
  for (const n of new Set([...Object.keys(A), ...Object.keys(B)])) out[n] = (A[n] || 0) + ((B[n] || 0) - (A[n] || 0)) * e;
  return out;
}
let curPosture = 'stand';
function applyPose(P, sd, both) {
  const B = rig.B, s = sd === 'r' ? 1 : -1, o = sd === 'r' ? 'l' : 'r';
  const g = (k) => P[k] || 0;
  const post = rig.postures[curPosture] || rig.postures.stand;
  // 根骨：姿势 + 骨盆侧倾
  B.root.position.copy(post.pos).add(new THREE.Vector3(0, g('root.y'), 0));
  B.root.quaternion.copy(qa(QX, g('root.pitch'))).multiply(qa(QZ, -s * g('root.tilt'))).multiply(post.sideZ ? qa(QZ, s * post.sideZ) : post.q).multiply(qa(QZ, -s * g('pelvis.tilt')));
  // 脊柱
  const tr = ['L5', 'L3', 'T12', 'T7'];
  const THOR = [0, 0.1, 0.45, 0.45];   // thor.flex：只弯胸椎（卷腹时腰贴地）
  tr.forEach((n, i) => B[n].quaternion.copy(qMul(qa(QY, -s * g('trunk.rot') * SPINE_SPLIT.rot[i]), qa(QX, g('trunk.flex') * SPINE_SPLIT.flex[i] + g('thor.flex') * THOR[i]), qa(QZ, s * g('trunk.lat') * SPINE_SPLIT.lat[i]))));
  const nk = ['C7', 'C4', 'C1'];
  nk.forEach((n, i) => {
    const h = n === 'C1' ? 1 : 0;
    B[n].quaternion.copy(qMul(qa(QY, -s * (g('neck.rot') * NECK_SPLIT.rot[i] + h * g('head.rot'))), qa(QX, g('neck.flex') * NECK_SPLIT.flex[i] + h * g('head.flex')), qa(QZ, s * (g('neck.lat') * NECK_SPLIT.lat[i] + h * g('head.lat')))));
  });
  // 下颌
  B.jaw.quaternion.copy(qa(QX, g('jaw.open')));
  B.jaw.position.copy(B.jaw.userData.restPos).add(new THREE.Vector3(-s * g('jaw.shift'), 0, g('jaw.fwd')));
  // 四肢（测试侧 + 对侧）
  for (const [side, pre, sg] of [[sd, '', s], [o, both ? '' : 'O', -s]]) {
    const v = k => P[k.replace('#', pre)] || 0;
    const fl = v('sh#.flex'), ab = v('sh#.abd'), up = Math.max(0, Math.max(fl, ab) - 90);
    B['gird_' + side].quaternion.copy(qMul(qa(QY, sg * (v('gird#.prot') + Math.max(0, fl - 90) * 0.1)), qa(QZ, -sg * (v('gird#.elev') + up * 0.3))));
    B['sh_' + side].quaternion.copy(qMul(qa(QY, sg * v('sh#.hz')), qa(QX, -fl), qa(QZ, -sg * ab), qa(QY, -sg * v('sh#.er'))));
    B['el_' + side].quaternion.setFromAxisAngle(rig.side[side].elAxis, v('el#.flex') * D2R);
    B['fa_' + side].quaternion.setFromAxisAngle(rig.side[side].faAxis, -sg * v('fa#.pro') * D2R);
    B['wr_' + side].quaternion.copy(qMul(qa(QX, -v('wr#.flex')), qa(QZ, -sg * v('wr#.dev'))));
    B['hip_' + side].quaternion.copy(qMul(qa(QX, -v('hip#.flex')), qa(QZ, -sg * v('hip#.abd')), qa(QY, -sg * v('hip#.er'))));
    B['kn_' + side].quaternion.copy(qMul(qa(QX, v('kn#.flex')), qa(QY, sg * v('kn#.ir'))));
    B['an_' + side].quaternion.copy(qMul(qa(QX, -v('an#.df')), qa(QZ, sg * v('an#.inv'))));
  }
  B.root.updateMatrixWorld(true);
}
function resetPose() {
  if (!rig) return;
  Object.values(rig.B).forEach(b => { b.quaternion.identity(); b.position.copy(b.userData.restPos); });
  rig.B.root.updateMatrixWorld(true); boundsDirty = true;
}
const lmWorld = (key, sd) => {
  const name = key.endsWith('O') && rig.lm[key.slice(0, -1) + '_' + (sd === 'r' ? 'l' : 'r')] ? key.slice(0, -1) + '_' + (sd === 'r' ? 'l' : 'r') : (rig.lm[key + '_' + sd] ? key + '_' + sd : key);
  const L = rig.lm[name]; if (!L) return null;
  const b = rig.B[L.bone], local = L.p.clone().sub(b.userData.restWorld);
  return { p: b.localToWorld(local), clear: L.clear };
};
function jointWorld(name, sd) {
  const o = sd === 'r' ? 'l' : 'r';
  const n = name.replace(/O$/, '_' + o).replace(/^(gird|sh|el|fa|wr|hip|kn|an)$/, '$1_' + sd);
  if (rig.B[n]) return rig.B[n].getWorldPosition(new THREE.Vector3());
  return lmWorld(name, sd)?.p || null;
}

// ───────── 道具与阻力箭头 ─────────
const props = {};
function showProp(posture) {
  Object.values(props).forEach(p => p.visible = false);
  const d = rig.postures[posture]?.prop; if (!d) return;
  if (!props[posture]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...d.size), new THREE.MeshStandardMaterial({ color: 0xc9cfd6, roughness: 0.9, transparent: true, opacity: 0.85 }));
    C.scene.add(m); props[posture] = m;
  }
  const m = props[posture]; m.position.set(...d.at);
  if (d.mirrorX && side() === 'l') m.position.x = 2 * rig.J.root.x - d.at[0];
  m.visible = true;
}
const arrows = [];
function makeArrow() {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x1b2430 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.1, 10), mat); shaft.position.y = 0.05;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.036, 16), mat); head.position.y = 0.118;
  g.add(shaft, head); g.visible = false; C.scene.add(g); return g;
}
function updateArrows(x, kind) {
  const F = cur?.force || [];
  while (arrows.length < F.length) arrows.push(makeArrow());
  arrows.forEach((a, i) => {
    const f = F[i]; a.visible = false; if (!f || !(f.ph || ['iso']).includes(kind)) return;
    const L = lmWorld(f.at, side()); if (!L) return;
    const dir = new THREE.Vector3(...f.dir); if (side() === 'l') dir.x *= -1;
    dir.normalize().applyQuaternion(rig.B.root.quaternion);          // dir 以身体（骨盆）为参照
    const tip = L.p.clone().addScaledVector(dir, -L.clear);
    a.position.copy(tip).addScaledVector(dir, -0.136);
    a.quaternion.setFromUnitVectors(QY, dir); a.visible = true;
  });
}

// ───────── 播放 ─────────
let cur = null, curId = null, t = 0, playing = false, speed = 1, sides = 'r', lastTs = 0, boundsDirty = false, lastBounds = 0;
const side = () => (sides === 'l' ? 'l' : 'r');
function pose(x) {
  if (!rig || !cur) return;
  const post = rig.postures[curPosture] || rig.postures.stand;
  const P = sample(cur.keys, x), base = { ...post.base, ...(cur.base || {}) };
  for (const k in base) P[k] = (P[k] || 0) + base[k];
  applyPose(P, side(), sides === 'both');
  boundsDirty = true;
  const ph = cur.phases.find(p => x >= p[0] && x <= p[1]) || cur.phases[0];
  updateArrows(x, ph[2]);
  const hint = (cur.force || []).some(f => (f.ph || ['iso']).includes(ph[2])) ? '（黑色箭头 = 阻力方向）' : '';
  C.setPhase(ph[2], ph[3] + hint);
  $('#apProg').value = Math.round(x * 1000);
  C.requestRender();
}
function tick(ts) {
  if (!playing) return;
  const dt = lastTs ? (ts - lastTs) / 1000 : 0; lastTs = ts;
  t = (t + dt * speed / (cur.dur || 4)) % 1; pose(t);
  requestAnimationFrame(tick);
}
function setPlaying(p) { playing = p; $('#apPlay').textContent = p ? '⏸' : '▶'; if (p) { lastTs = 0; requestAnimationFrame(tick); } }
const FRAMES = {
  head: ['headTop', 'chin', 'C4', 'headSide', 'headSideO'],
  neck: ['headTop', 'chin', 'C7', 'sh', 'shO', 'T7'],
  shoulder: ['headTop', 'C7', 'sh', 'shO', 'el', 'T12'],
  arm: ['sh', 'el', 'fist', 'T7'],
  forearm: ['el', 'wr', 'fist', 'sh'],
  leg: ['hip', 'kn', 'an', 'foot', 'root'],
  legs: ['root', 'hip', 'hipO', 'kn', 'knO', 'an', 'anO'],
  lower: ['T12', 'root', 'hip', 'hipO', 'kn', 'knO', 'an', 'anO'],
  foot: ['kn', 'an', 'foot', 'toes', 'heel'],
  upper: ['headTop', 'sh', 'shO', 'el', 'elO', 'fist', 'fistO', 'T12', 'root'],
  trunk: ['headTop', 'sh', 'shO', 'root', 'hip', 'hipO', 'kn', 'knO'],
  body: ['headTop', 'sh', 'shO', 'fist', 'fistO', 'root', 'kn', 'knO', 'an', 'anO'],
};
function frameCurrent(animate = true) {
  if (!cur) return;
  const hold = cur.holdAt ?? 0.5;
  pose(hold);
  const box = new THREE.Box3();
  (FRAMES[cur.frame] || FRAMES.upper).forEach(n => { const p = jointWorld(n, side()); if (p) box.expandByPoint(p); });
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
  const dir = new THREE.Vector3(...(cur.view || [-1, 0.12, 0.3])); if (side() === 'l') dir.x *= -1; dir.normalize();
  const fov = (C.camera.fov || 40) * D2R, dist = Math.max(0.45, size * 0.62 / Math.tan(fov / 2) + 0.12);
  C.frameTo(c, c.clone().addScaledVector(dir, dist), animate);
  pose(t);
}
function updateSideBtn() {
  const b = $('#animBar [data-ap=side]');
  b.style.display = cur?.bilateral ? 'none' : '';
  b.textContent = { r: cur?.test ? '测右侧' : '右侧', l: cur?.test ? '测左侧' : '左侧', both: '双侧' }[sides];
}
function rehighlight() {
  if (!cur) return;
  C.highlight(cur.primary, cur.secondary || [], cur.bilateral || sides === 'both' ? null : side(), !!cur.fade);
}
export async function play(id) {
  const a = getAnim(id); if (!a) return;
  document.body.classList.add('animating');
  $('#animBar').classList.remove('hidden'); $('#apName').textContent = a.name; $('#apPhase').textContent = '正在准备骨架…（第一次需要几秒）'; $('#apPhase').dataset.k = '';
  setPlaying(false);
  await ensureRig();
  if (cur) resetPose();
  cur = a; curId = id; t = 0;
  if (!a.allowBoth && sides === 'both') sides = 'r';
  curPosture = a.posture || 'stand';
  showProp(curPosture);
  updateSideBtn(); rehighlight();
  frameCurrent(true);
  pose(0); setPlaying(true);
}
export function stop() {
  setPlaying(false); t = 0; cur = null; curId = null; curPosture = 'stand';
  resetPose(); C.restoreFade?.();
  Object.values(props).forEach(p => p.visible = false); arrows.forEach(a => a.visible = false);
  $('#animBar').classList.add('hidden'); document.body.classList.remove('animating'); C.setPhase(null); C.requestRender();
}
// 点选前更新包围球（动画中位置变了）；最多每 0.4 秒算一次
export function refreshBounds() {
  if (!boundsDirty || performance.now() - lastBounds < 400) return;
  skinned.forEach(m => { if (m.visible) m.computeBoundingSphere(); });
  boundsDirty = false; lastBounds = performance.now();
}

export function initAnim(ctx) {
  C = ctx;
  TEST_ANIMS = buildTestAnims(window.MUSCLES || []);
  $('#animBar').addEventListener('click', e => {
    const b = e.target.closest('[data-ap]'); if (!b) return;
    const a = b.dataset.ap;
    if (a === 'play') setPlaying(!playing);
    if (a === 'stop') stop();
    if (a === 'speed') { speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : speed === 0.25 ? 2 : 1; b.textContent = speed + '×'; }
    if (a === 'side') {
      sides = cur?.allowBoth ? (sides === 'r' ? 'l' : sides === 'l' ? 'both' : 'r') : (sides === 'r' ? 'l' : 'r');
      updateSideBtn(); rehighlight(); showProp(curPosture); frameCurrent(true); pose(t);
    }
  });
  $('#apProg').addEventListener('input', e => { setPlaying(false); t = +e.target.value / 1000; pose(t); });
  window.__animDbg = { get rig() { return rig; }, pose: x => pose(x), get cur() { return cur; }, skinned, TEST_ANIMS: () => TEST_ANIMS };
}
