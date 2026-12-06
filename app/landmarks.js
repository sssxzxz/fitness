// 骨性标志点 + 肌肉起止点图层
// · 骨性标志：从骨骼模型的几何形状自动找出位置（例如「肱骨下端最外侧的点」= 外上髁），显示圆点和名称，点名称看触诊方法。
// · 起止点：把选中肌肉与骨骼表面贴在一起的区域找出来，按条目里写的起止点（或离躯干远近）分成起点（红）和止点（蓝）。
import * as THREE from 'three';
const $ = s => document.querySelector(s);
let C;

// ───────── 几何工具 ─────────
function pts(m, step = 2) {
  const o = []; if (!m) return o; m.updateMatrixWorld(true);
  const p = m.geometry.attributes.position, e = m.matrixWorld.elements;
  for (let i = 0; i < p.count; i += step) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    o.push(new THREE.Vector3(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]));
  }
  return o;
}
const argmax = (P, f) => P.reduce((b, p) => (f(p) > f(b) ? p : b), P[0]);
const centroid = P => P.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(Math.max(1, P.length));
const yr = P => { let lo = Infinity, hi = -Infinity; P.forEach(p => { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }); return [lo, hi]; };
const top = (P, f) => { const [lo, hi] = yr(P); return P.filter(p => p.y >= hi - (hi - lo) * f); };
const bot = (P, f) => { const [lo, hi] = yr(P); return P.filter(p => p.y <= lo + (hi - lo) * f); };
const mid = P => P.filter(p => Math.abs(p.x) < 0.012);

// ───────── 骨性标志定义 ─────────
// f(P, sx)：P = 该骨的点（世界坐标），sx = 外侧方向（右侧 -1、左侧 +1）。note：怎么摸到、哪些肌肉附着
const LM = [
  // 头颈
  ['eop', '枕外隆凸', 'External occipital protuberance', 'Occipital bone', 0, P => argmax(mid(P).length ? mid(P) : P, p => -p.z), '后脑勺正中最突出的骨点，低头时从颈后沿正中线向上摸到的第一个硬突起。斜方肌上部、项韧带附着。'],
  ['mastoid', '乳突', 'Mastoid process', 'Temporal bone', 1, (P, sx) => argmax(P, p => -p.y + 0.6 * p.x * sx - 0.6 * p.z), '耳垂正后方的骨性突起。胸锁乳突肌、头夹肌、头最长肌附着。'],
  ['mandangle', '下颌角', 'Angle of mandible', 'Mandible', 1, (P, sx) => argmax(P, p => p.x * sx - 0.5 * p.y - 0.8 * p.z), '耳垂前下方、下颌骨的拐角。咬肌、翼内肌附着；咬牙时可感到咬肌在其上方鼓起。'],
  ['zygarch', '颧弓', 'Zygomatic arch', 'Zygomatic bone', 1, (P, sx) => argmax(P, p => p.x * sx), '颧骨向耳前方延伸的横行骨梁。咬肌起于其下缘，颞筋膜附着于上缘。'],
  ['hyoid', '舌骨', 'Hyoid bone', 'Hyoid bone', 0, P => argmax(P, p => p.z), '下巴与喉结之间、颈前横行的小骨；吞咽时随之上下移动。舌骨上、下肌群附着。'],
  ['c7', '第 7 颈椎棘突', 'Spinous process of C7', 'Vertebra C7', 0, P => argmax(P, p => -p.z), '低头时颈后最突出的骨点（「大椎」）。转头时它基本不动，可与 C6 区分。斜方肌、菱形肌、项韧带附着。'],
  // 胸廓与肩带
  ['jugular', '胸骨上切迹', 'Jugular notch', 'Manubrium of sternum', 0, P => argmax(mid(P).length ? mid(P) : P, p => p.y), '两侧锁骨内端之间、胸骨顶部的凹陷。胸锁乳突肌胸骨头起于其两旁。'],
  ['sternalangle', '胸骨角', 'Sternal angle', 'Body of sternum', 0, P => argmax(mid(P).length ? mid(P) : P, p => p.y + 0.3 * p.z), '胸骨上切迹下方约 5 厘米的横向骨嵴，两侧连第 2 肋——数肋骨的起点。'],
  ['xiphoid', '剑突', 'Xiphoid process', 'Xiphoid process', 0, P => argmax(P, p => -p.y), '胸骨下端、两侧肋弓交汇处的小尖骨。腹直肌、膈肌附着；按压不要用力。'],
  ['scjoint', '胸锁关节', 'Sternoclavicular joint', 'Clavicle', 1, (P, sx) => argmax(P, p => -p.x * sx), '锁骨内端与胸骨相接处。耸肩时可感到锁骨内端轻微移动。胸锁乳突肌锁骨头、胸大肌锁骨部附着于锁骨内侧。'],
  ['acromion', '肩峰', 'Acromion', 'Scapula', 1, (P, sx) => argmax(P, p => p.y + 0.5 * p.x * sx), '肩膀最外侧顶端的扁平骨面。三角肌中束起点、斜方肌止点；肩峰下方是冈上肌腱和滑囊。'],
  ['coracoid', '喙突', 'Coracoid process', 'Scapula', 1, P => argmax(P, p => p.z), '锁骨外 1/3 下方约 2 指、肩前深处的骨突，按压常有酸胀。胸小肌止点，肱二头肌短头、喙肱肌起点。'],
  ['scapspine', '肩胛冈', 'Spine of scapula', 'Scapula', 1, P => argmax(P, p => -p.z), '肩胛骨背面横行的骨嵴，从肩峰向内摸到。斜方肌止点、三角肌后束起点；上方是冈上窝、下方是冈下窝。'],
  ['infangle', '肩胛下角', 'Inferior angle of scapula', 'Scapula', 1, P => argmax(P, p => -p.y), '肩胛骨最下端的尖角，约平第 7 肋。大圆肌起点、背阔肌经过；翼状肩时这里最先翘起。'],
  // 骨盆
  ['iliaccrest', '髂嵴最高点', 'Iliac crest (highest point)', 'Hip bone', 1, P => argmax(P, p => p.y), '叉腰时手掌下的骨缘最高处，两侧连线约平第 4 腰椎。腹外斜肌、腰方肌、背阔肌附着。'],
  ['asis', '髂前上棘', 'Anterior superior iliac spine', 'Hip bone', 1, P => argmax(P, p => p.z + 0.5 * p.y), '髂嵴最前端、腰带前方的骨突。缝匠肌、阔筋膜张肌起点，腹股沟韧带外侧端。'],
  ['psis', '髂后上棘', 'Posterior superior iliac spine', 'Hip bone', 1, P => argmax(P, p => -p.z + 0.4 * p.y), '腰下方两侧的「腰窝」（酒窝）下面，约平第 2 骶椎。骶髂关节就在其内下方。'],
  ['ischial', '坐骨结节', 'Ischial tuberosity', 'Hip bone', 1, P => argmax(P, p => -p.y - 0.2 * p.z), '坐下时臀部下方承重的骨点（「坐骨」）。腘绳肌（股二头肌长头、半腱肌、半膜肌）和大收肌起点。'],
  ['pubictub', '耻骨结节', 'Pubic tubercle', 'Hip bone', 1, (P, sx) => { const [lo, hi] = yr(P); return argmax(P.filter(p => p.y < lo + (hi - lo) * 0.4), p => p.z - 0.5 * p.x * sx); }, '耻骨联合两旁的小骨突，按压需轻柔。腹股沟韧带内侧端，长收肌起于附近。'],
  ['coccyx', '尾骨尖', 'Tip of coccyx', 'Coccyx', 0, P => argmax(P, p => -p.y), '臀沟上端、脊柱最下端的骨尖。盆底肌（肛提肌、尾骨肌）和臀大肌部分纤维附着。'],
  // 上肢
  ['greatertub', '肱骨大结节', 'Greater tubercle of humerus', 'Humerus', 1, (P, sx) => argmax(top(P, 0.1), p => p.x * sx), '肩峰外下方的骨性隆起，手臂内外旋时可感到它在指下滚动。冈上肌、冈下肌、小圆肌止点。'],
  ['medepi', '肱骨内上髁', 'Medial epicondyle of humerus', 'Humerus', 1, (P, sx) => argmax(bot(P, 0.12), p => -p.x * sx), '肘内侧最突出的骨点（碰到会「麻筋」的地方在它后方，是尺神经）。前臂屈肌总腱起点——高尔夫球肘痛点。'],
  ['latepi', '肱骨外上髁', 'Lateral epicondyle of humerus', 'Humerus', 1, (P, sx) => argmax(bot(P, 0.12), p => p.x * sx), '肘外侧的骨点。前臂伸肌总腱、旋后肌起点——网球肘痛点。'],
  ['olecranon', '尺骨鹰嘴', 'Olecranon', 'Ulna', 1, P => argmax(top(P, 0.15), p => -p.z), '肘尖。肱三头肌止点；鹰嘴滑囊炎时这里肿胀。'],
  ['radhead', '桡骨头', 'Head of radius', 'Radius', 1, P => centroid(top(P, 0.04)), '肘外侧、外上髁下方约 2 厘米，前臂旋前旋后时可感到它在指下转动。'],
  ['radstyloid', '桡骨茎突', 'Radial styloid process', 'Radius', 1, P => argmax(P, p => -p.y), '手腕拇指侧的骨突。肱桡肌止点；拇长展肌、拇短伸肌腱从上面经过（桡骨茎突腱鞘炎痛点）。'],
  ['ulnstyloid', '尺骨茎突', 'Ulnar styloid process', 'Ulna', 1, P => argmax(P, p => -p.y), '手腕小指侧背面的小骨突。尺侧腕伸肌腱在其旁经过。'],
  ['pisiform', '豌豆骨', 'Pisiform', 'Pisiform bone', 1, P => centroid(P), '手掌根部小指侧、腕横纹处的豆状骨。尺侧腕屈肌止点、小指展肌起点；尺神经在其外侧经过。'],
  ['scaphoid', '手舟骨（鼻烟窝）', 'Scaphoid (anatomical snuffbox)', 'Scaphoid bone', 1, P => centroid(P), '拇指上翘时手腕拇指侧的凹窝底部。摔倒手撑地后这里压痛要排查舟骨骨折。'],
  ['hamatehook', '钩骨钩', 'Hook of hamate', 'Hamate bone', 1, P => argmax(P, p => p.z), '小鱼际下方、豌豆骨斜下方深处的骨钩。屈肌支持带和小指短屈肌附着。'],
  // 下肢
  ['greatertroch', '大转子', 'Greater trochanter', 'Femur', 1, (P, sx) => argmax(top(P, 0.15), p => p.x * sx), '大腿外侧最上端的骨性隆起，侧卧压着会痛的地方。臀中肌、臀小肌、梨状肌等外旋肌止点。'],
  ['femmedepi', '股骨内上髁', 'Medial epicondyle of femur', 'Femur', 1, (P, sx) => argmax(bot(P, 0.1), p => -p.x * sx), '膝内侧上方的骨突，其上方的小突起是收肌结节（大收肌止点）。内侧副韧带起点。'],
  ['femlatepi', '股骨外上髁', 'Lateral epicondyle of femur', 'Femur', 1, (P, sx) => argmax(bot(P, 0.1), p => p.x * sx), '膝外侧上方的骨突。外侧副韧带起点；跑步时髂胫束在此摩擦（髂胫束综合征痛点）。'],
  ['patella', '髌骨', 'Patella', 'Patella', 1, P => argmax(P, p => p.z), '膝盖前面的圆形骨。股四头肌腱止于上缘，髌韧带起于下缘。'],
  ['tibtub', '胫骨粗隆', 'Tibial tuberosity', 'Tibia', 1, P => argmax(top(P, 0.2), p => p.z), '髌骨下方约 5 厘米、小腿前面上端的骨突。髌韧带止点（股四头肌的最终止点）。'],
  ['fibhead', '腓骨头', 'Head of fibula', 'Fibula', 1, P => argmax(P, p => p.y), '膝外侧下方的骨突，与胫骨粗隆约同高。股二头肌止点；腓总神经绕过其下方，不要用力按压。'],
  ['medmall', '内踝', 'Medial malleolus', 'Tibia', 1, P => argmax(P, p => -p.y), '脚踝内侧的骨突。胫骨后肌、趾长屈肌腱从其后方经过。'],
  ['latmall', '外踝', 'Lateral malleolus', 'Fibula', 1, P => argmax(P, p => -p.y), '脚踝外侧的骨突，比内踝更低、更靠后。腓骨长短肌腱从其后方经过；崴脚时外侧韧带在其前下方。'],
  ['calctub', '跟骨结节', 'Calcaneal tuberosity', 'Calcaneus', 1, P => argmax(P, p => -p.z), '脚后跟后方。跟腱（腓肠肌、比目鱼肌）止点；足底筋膜起于其下内侧。'],
  ['navtub', '舟骨粗隆', 'Navicular tuberosity', 'Navicular bone', 1, (P, sx) => argmax(P, p => -p.x * sx), '内踝前下方约 2–3 厘米、足弓内侧的骨突。胫骨后肌主要止点；足弓塌陷时它会下沉。'],
  ['mt5base', '第 5 跖骨粗隆', 'Tuberosity of 5th metatarsal', 'Fifth metatarsal bone', 1, (P, sx) => argmax(P, p => p.x * sx - 0.5 * p.z), '脚外侧缘中点的骨突。腓骨短肌止点；崴脚时这里压痛要排查骨折。'],
  ['mt1head', '第 1 跖骨头', 'Head of 1st metatarsal', 'First metatarsal bone', 1, P => argmax(P, p => p.z), '大脚趾根部的骨性隆起（拇外翻时向内突出）。下方有两块籽骨，拇短屈肌附着。'],
];

// ───────── 骨性标志：计算与显示 ─────────
let marks = null, lmOn = false, prevLayer = 0;
const layerEl = () => { let el = $('#lmkLayer'); if (!el) { el = document.createElement('div'); el.id = 'lmkLayer'; C.canvas.parentElement.appendChild(el); } return el; };
function buildMarks() {
  const group = new THREE.Group(); group.name = 'landmarks'; C.scene.add(group);
  const geo = new THREE.SphereGeometry(0.0055, 14, 10), mat = new THREE.MeshBasicMaterial({ color: 0xff8f00 });
  const ring = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
  const list = [];
  for (const [id, zh, en, base, sided, f, note] of LM) {
    for (const sd of sided ? ['r', 'l'] : ['']) {
      const m = C.meshes.find(x => x.userData.sys === 'skeletal' && x.userData.base === base && (!sd || x.userData.side === sd));
      if (!m) continue;
      const P = pts(m, 2); if (!P.length) continue;
      const p = f(P, sd === 'l' ? 1 : -1); if (!p) continue;
      // 朝向：离身体中轴（或该骨中心）的水平方向；中线上的骨用身体中轴
      const c = sd ? centroid(P) : new THREE.Vector3(0, p.y, -0.03), n = p.clone().sub(c); n.y *= 0.25; n.normalize();
      const dot = new THREE.Mesh(geo, mat); dot.position.copy(p); group.add(dot);
      const halo = new THREE.Mesh(geo, ring); halo.scale.setScalar(1.35); halo.position.copy(p); group.add(halo);
      const el = document.createElement('button'); el.className = 'lmk'; el.dataset.lm = id + (sd ? '_' + sd : '');
      el.innerHTML = `${zh}<small class="en-txt">${en}</small>`; layerEl().appendChild(el);
      list.push({ id, sd, zh, en, base, note, p, n, el });
    }
  }
  return { group, list };
}
const _v = new THREE.Vector3(), _c = new THREE.Vector3();
function placeLabels() {
  if (!marks || !lmOn) return;
  const hide = document.body.classList.contains('animating');
  marks.group.visible = !hide;
  const r = C.canvas.getBoundingClientRect(), pr = C.canvas.parentElement.getBoundingClientRect();
  C.camera.getWorldPosition(_c);
  const placed = [], cand = [];
  for (const L of marks.list) {
    _v.copy(L.p).project(C.camera);
    const facing = _c.clone().sub(L.p).normalize().dot(L.n) > 0.1;
    const vis = !hide && facing && _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05;
    if (!vis) { L.el.style.display = 'none'; continue; }
    cand.push({ L, x: r.left - pr.left + (_v.x + 1) / 2 * r.width, y: r.top - pr.top + (1 - _v.y) / 2 * r.height, d: _v.z });
  }
  // 名称互相重叠时向下错开，实在放不下就只留圆点
  cand.sort((a, b) => a.d - b.d);
  for (const q of cand) {
    const el = q.L.el; el.style.display = '';
    const w = q.L.w || (q.L.w = el.offsetWidth || 80), h = 18;
    let y = q.y, ok = false;
    for (let k = 0; k < 4 && !ok; k++) {
      ok = !placed.some(b => q.x + 9 < b.x + b.w && q.x + 9 + w > b.x && y - h / 2 < b.y + h / 2 && y + h / 2 > b.y - h / 2);
      if (!ok) y += h;
    }
    if (!ok) { el.style.display = 'none'; continue; }
    placed.push({ x: q.x + 9, y, w });
    el.style.transform = `translate(${(q.x + 9).toFixed(1)}px, ${y.toFixed(1)}px) translateY(-50%)`;   // 用 transform 移动，不触发页面重排
  }
}
export async function toggleLandmarks(on = !lmOn) {
  if (on === lmOn) return;
  lmOn = on;
  $('#vtools [data-act=landmarks]')?.classList.toggle('on', on);
  if (on) {
    await C.loadSystem('skeletal'); C.setSysVisible('skeletal', true);
    if (!marks) marks = buildMarks();
    marks.group.visible = true; layerEl().classList.remove('hidden');
    prevLayer = C.getLayer(); if (prevLayer < 6) C.setLayerLevel(6);
    C.toast('骨性标志：肌肉已淡化。点名称看怎么摸到它；只显示朝向你的一面');
  } else {
    if (marks) marks.group.visible = false; layerEl().classList.add('hidden');
    C.setLayerLevel(prevLayer);
  }
  C.requestRender(); requestAnimationFrame(placeLabels);
}
function showLandmarkInfo(key) {
  const L = marks?.list.find(x => (x.id + (x.sd ? '_' + x.sd : '')) === key); if (!L) return;
  C.openInfo(`<h2>${L.zh}${L.sd ? ` <small style="font-size:14px;color:var(--mut)">${L.sd === 'r' ? '右侧' : '左侧'}</small>` : ''}</h2>
    <div class="en en-txt">${L.en}</div><div class="crumb">骨性标志 · ${C.zhOf(L.base) || L.base}</div>
    <h3>怎么摸到、有什么附着</h3><p style="font-size:14px;line-height:1.7">${L.note}</p>
    <p class="hint">位置由骨骼模型的形状自动推算，作为大致参考。</p>`);
}

// ───────── 肌肉起止点 ─────────
let att = null;       // { group, key, prev }
const ALIAS = {
  'Hip bone': ['髂骨', '髂嵴', '髂前', '髂后', '髂窝', '坐骨', '耻骨', '髋骨'], 'Sacrum': ['骶'], 'Coccyx': ['尾骨'], 'Scapula': ['肩胛', '肩峰', '喙突', '盂'], 'Clavicle': ['锁骨'],
  'Humerus': ['肱骨'], 'Radius': ['桡骨'], 'Ulna': ['尺骨', '鹰嘴', '冠突'], 'Femur': ['股骨', '转子', '粗线'], 'Tibia': ['胫骨'], 'Fibula': ['腓骨'],
  'Patella': ['髌'], 'Calcaneus': ['跟骨', '跟腱'], 'Mandible': ['下颌'], 'Maxilla': ['上颌'], 'Zygomatic bone': ['颧骨', '颧弓'], 'Temporal bone': ['颞骨', '乳突', '颞窝'],
  'Occipital bone': ['枕骨', '枕外', '项线'], 'Frontal bone': ['额骨', '眉弓'], 'Parietal bone': ['顶骨', '颞线'], 'Sphenoid bone': ['蝶骨', '翼突', '翼外板'], 'Hyoid bone': ['舌骨'],
  'Manubrium of sternum': ['胸骨'], 'Body of sternum': ['胸骨'], 'Xiphoid process': ['剑突', '胸骨'],
};
export function boneWords(base) {
  if (ALIAS[base]) return ALIAS[base];
  if (/^Vertebra|Atlas|Axis/.test(base)) return ['椎', '棘突', '横突', '项韧带'];
  if (/rib|Costal/i.test(base)) return ['肋'];
  if (/metacarpal|of hand|Capitate|Hamate|Lunate|Pisiform|Scaphoid|Trapez|Triquetrum/i.test(base)) return ['掌骨', '指骨', '腕骨', '豌豆骨', '钩骨', '大多角骨', '舟骨', '头状骨'];
  if (/metatarsal|of foot|cuneiform|Navicular|Cuboid|Talus/i.test(base)) return ['跖骨', '楔骨', '舟骨', '骰骨', '趾骨', '距骨'];
  return [];
}
function buildHash(P, cell) {
  const H = new Map(), k = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  P.forEach((p, i) => { const key = k(p.x, p.y, p.z); (H.get(key) || H.set(key, []).get(key)).push(i); });
  return { near(p, r) {
    const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell), cz = Math.floor(p.z / cell); let best = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const L = H.get(`${cx + a},${cy + b},${cz + c}`); if (!L) continue;
      for (const i of L) { const d = P[i].distanceToSquared(p); if (d < best) best = d; }
    }
    return Math.sqrt(best) < r;
  } };
}
function contacts(muscle) {
  const MP = pts(muscle, 1), box = new THREE.Box3().setFromPoints(MP).expandByScalar(0.006), H = buildHash(MP, 0.005), out = [];
  for (const b of C.meshes) {
    if (b.userData.sys !== 'skeletal') continue;
    if (!b.geometry.boundingBox) b.geometry.computeBoundingBox();
    const bb = b.geometry.boundingBox.clone().applyMatrix4(b.matrixWorld); if (!bb.intersectsBox(box)) continue;
    for (const p of pts(b, 1)) if (box.containsPoint(p) && H.near(p, 0.004)) out.push({ p, base: b.userData.base });
  }
  return out;
}
function clusters(points, cell = 0.01) {
  const parent = points.map((_, i) => i), find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const grid = new Map();
  points.forEach((q, i) => { const k = [Math.floor(q.p.x / cell), Math.floor(q.p.y / cell), Math.floor(q.p.z / cell)]; q.k = k; const s = k.join(','); (grid.get(s) || grid.set(s, []).get(s)).push(i); });
  for (const [s, L] of grid) {
    const [x, y, z] = s.split(',').map(Number);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const M = grid.get(`${x + a},${y + b},${z + c}`); if (!M) continue;
      parent[find(M[0])] = find(L[0]);
    }
    L.forEach(i => parent[find(i)] = find(L[0]));
  }
  const groups = new Map(); points.forEach((q, i) => { const r = find(i); (groups.get(r) || groups.set(r, []).get(r)).push(q); });
  return [...groups.values()].filter(g => g.length >= 6);
}
const COL = { o: 0xe53935, i: 0x1e88e5, u: 0x8e24aa };
function principalAxis(P, mean) {
  let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
  P.forEach(p => { const x = p.x - mean.x, y = p.y - mean.y, z = p.z - mean.z; xx += x * x; xy += x * y; xz += x * z; yy += y * y; yz += y * z; zz += z * z; });
  let v = new THREE.Vector3(0.3, 1, 0.2).normalize();
  for (let k = 0; k < 30; k++) v = new THREE.Vector3(xx * v.x + xy * v.y + xz * v.z, xy * v.x + yy * v.y + yz * v.z, xz * v.x + yz * v.y + zz * v.z).normalize();
  return v;
}
export async function toggleAttachments(list) {
  if (att) { clearAttachments(); return; }
  const muscles = [...list].filter(m => m.userData.sys === 'muscular');
  if (!muscles.length) return C.toast('先选中一块肌肉');
  await C.loadSystem('skeletal'); C.setSysVisible('skeletal', true);
  C.toast('正在计算起止点…');
  await new Promise(r => setTimeout(r, 30));
  const group = new THREE.Group(); group.name = 'attachments'; C.scene.add(group);
  const BC = new THREE.Vector3(0, 1.1, 0), summary = { o: new Set(), i: new Set(), u: new Set() };
  for (const m of muscles) {
    const e = C.byBase[m.userData.base];
    const pts0 = contacts(m); if (pts0.length < 6) continue;
    // 肌肉长轴（主成分），接触点按靠近哪一端分成两组
    const MP = pts(m, 3), mean = centroid(MP), axis = principalAxis(MP, mean);
    let tmin = Infinity, tmax = -Infinity; MP.forEach(p => { const t = p.clone().sub(mean).dot(axis); tmin = Math.min(tmin, t); tmax = Math.max(tmax, t); });
    const midT = (tmin + tmax) / 2, ends = { A: [], B: [] };
    pts0.forEach(q => ends[q.p.clone().sub(mean).dot(axis) < midT ? 'A' : 'B'].push(q));
    const score = (L, txt) => !txt ? 0 : L.filter(q => boneWords(q.base).some(w => txt.includes(w))).length / Math.max(1, L.length);
    const oA = score(ends.A, e?.origin), iA = score(ends.A, e?.insertion), oB = score(ends.B, e?.origin), iB = score(ends.B, e?.insertion);
    let roleA;
    if (Math.abs((oA + iB) - (oB + iA)) > 0.15) roleA = (oA + iB) > (oB + iA) ? 'o' : 'i';
    else {   // 条目文字分不出：离躯干中心近的一端算起点
      const cA = ends.A.length ? centroid(ends.A.map(q => q.p)) : null, cB = ends.B.length ? centroid(ends.B.map(q => q.p)) : null;
      roleA = cA && cB ? (cA.distanceTo(BC) <= cB.distanceTo(BC) ? 'o' : 'i') : 'u';
    }
    const roles = { A: roleA, B: roleA === 'o' ? 'i' : roleA === 'i' ? 'o' : 'u' };
    // 有条目时，只保留条目里写到的骨骼上的接触点（肌腹贴着骨头滑过的部分不算附着）
    const keep = (L, role) => !e || role === 'u' ? L : L.filter(q => boneWords(q.base).some(w => (role === 'o' ? e.origin : e.insertion).includes(w)));
    let kept = { A: keep(ends.A, roles.A), B: keep(ends.B, roles.B) };
    if (kept.A.length + kept.B.length < 6) kept = ends;
    for (const k of ['A', 'B']) {
      const L = kept[k]; if (L.length < 6) continue;
      const role = roles[k];
      const geo = new THREE.BufferGeometry().setFromPoints(L.map(q => q.p));
      const pm = new THREE.Points(geo, new THREE.PointsMaterial({ color: COL[role], size: 0.0065, sizeAttenuation: true, depthTest: false, transparent: true, opacity: 0.95 }));
      pm.renderOrder = 999; group.add(pm);
      const cnt = {}; L.forEach(q => cnt[q.base] = (cnt[q.base] || 0) + 1);
      Object.entries(cnt).filter(([, n]) => n >= L.length * 0.15).forEach(([b]) => summary[role].add(C.zhOf(b) || b));
    }
  }
  if (!group.children.length) { C.scene.remove(group); return C.toast('这块肌肉在模型里没有直接贴着骨骼（可能附着在筋膜、皮肤或其他肌肉上）'); }
  const prev = C.getLayer(); if (prev < 6) C.setLayerLevel(6);
  att = { group, prev };
  $('#infoBody [data-a=attach]')?.classList.add('primary');
  const legend = $('#attLegend');
  if (legend) legend.innerHTML = `${summary.o.size ? `<span class="att o">● 起点</span> ${[...summary.o].join('、')}　` : ''}${summary.i.size ? `<span class="att i">● 止点</span> ${[...summary.i].join('、')}　` : ''}${summary.u.size ? `<span class="att u">● 附着</span> ${[...summary.u].join('、')}` : ''}<div class="hint">根据模型中肌肉与骨骼贴合的区域自动推算，仅供参考；再点一次「起止点」关闭。</div>`;
  C.requestRender();
}
export function clearAttachments() {
  if (!att) return;
  C.scene.remove(att.group); att.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
  C.setLayerLevel(att.prev); att = null;
  $('#infoBody [data-a=attach]')?.classList.remove('primary'); const l = $('#attLegend'); if (l) l.innerHTML = '';
  C.requestRender();
}
export const attachmentsOn = () => !!att;

export function initLandmarks(ctx) {
  C = ctx;
  C.afterRender.push(placeLabels);
  layerEl().classList.add('hidden');
  layerEl().addEventListener('click', e => { const b = e.target.closest('[data-lm]'); if (b) showLandmarkInfo(b.dataset.lm); });
  window.__lmk = { toggleLandmarks, toggleAttachments, clearAttachments, get marks() { return marks; } };
}
