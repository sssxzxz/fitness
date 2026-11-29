// 训练动作库的 3D 动画（键名 = 动作库 id；发力肌肉直接取动作库里的 primaryBases / secondaryBases）
// 关节自由度、姿势、阻力箭头的写法见 anim-tests.js 开头。另有 root.z：骨盆前后平移（米）。
import { V, ISO, DYN, STR, PULSE, BREATH, RAISE, LUNGE, STAND1, SLR, TEST_ANIM_DEFS as T } from './anim-tests.js';

const r = d => d * Math.PI / 180;
const LT = 0.41, LS = 0.40;   // 大腿、小腿长度（米，近似）
// 脚踩地的屈髋屈膝：a 小腿前倾、b 大腿前倾、g 躯干前倾（度）。自动算骨盆下降 / 后移，保证脚不离地
function legs(a, b, g, o = {}) {
  const P = { 'an.df': a, 'kn.flex': a + b, 'hip.flex': b + g, 'root.pitch': g,
    'root.y': LS * (Math.cos(r(a)) - 1) + LT * (Math.cos(r(b)) - 1), 'root.z': LS * Math.sin(r(a)) - LT * Math.sin(r(b)) };
  if (!o.single) Object.assign(P, { 'anO.df': a, 'knO.flex': a + b, 'hipO.flex': b + g });
  return P;
}
const both = P => { const o = { ...P }; for (const [k, v] of Object.entries(P)) { const m = k.match(/^(sh|el|gird|fa|wr|hip|kn|an)\.(.+)$/); if (m) o[m[1] + 'O.' + m[2]] = v; } return o; };
const add = (...Ps) => { const o = {}; Ps.forEach(P => { for (const k in P) o[k] = (o[k] || 0) + P[k]; }); return o; };
// 常用节奏：向心 → 顶峰 → 离心
const REP = (start, top, o = {}) => ({ dur: o.dur || 3.6, keys: [[0, start], [0.4, top], [0.52, top], [1, start]],
  phases: [[0, 0.4, 'con', o.c || '向心收缩：发力'], [0.4, 0.52, 'iso', o.i || '顶峰停顿'], [0.52, 1, 'ecc', o.e || '离心收缩：慢慢回到起始']], ...o });
// 先下放（离心）再推起（向心）的动作，如深蹲、卧推
const DOWNUP = (start, bottom, o = {}) => ({ dur: o.dur || 3.8, keys: [[0, start], [0.45, bottom], [0.55, bottom], [1, start]],
  phases: [[0, 0.45, 'ecc', o.e || '离心收缩：控制着下放'], [0.45, 0.55, 'iso', o.i || '底部停顿'], [0.55, 1, 'con', o.c || '向心收缩：发力回到起始']], ...o });
const HOLD = (pose, o = {}) => ({ dur: o.dur || 5, keys: [[0, o.start || {}], [0.25, pose], [0.8, pose], [1, o.start || {}]],
  phases: [[0, 0.25, 'con', o.c || '进入姿势'], [0.25, 0.8, 'iso', o.i || '保持，正常呼吸'], [0.8, 1, 'rel', o.e || '放松']], ...o });
const useT = (id, name, o = {}) => ({ ...T[id][name], ...o });

const SQ_BOTTOM = legs(32, 78, 38);
const DL_BOTTOM = legs(22, 55, 62);
const HINGE = legs(10, 18, 55);
const KNEEL = { 'root.y': -0.46, 'kn.flex': 90, 'knO.flex': 90, 'an.df': -40, 'anO.df': -40 };
const PUSH_TOP = { 'root.y': -0.51, 'root.pitch': -22, 'sh.flex': 68, 'shO.flex': 68, 'sh.abd': 8, 'shO.abd': 8, 'an.df': 25, 'anO.df': 25 };
const PUSH_BOT = { 'root.y': -0.74, 'root.pitch': -6, 'sh.flex': 5, 'shO.flex': 5, 'sh.abd': 45, 'shO.abd': 45, 'el.flex': 90, 'elO.flex': 90, 'an.df': 25, 'anO.df': 25 };
const PLANK = { 'root.y': -0.68, 'root.pitch': -10.7, 'sh.flex': 79, 'shO.flex': 79, 'el.flex': 90, 'elO.flex': 90, 'an.df': 25, 'anO.df': 25 };
const BRIDGE_TOP = { 'root.y': 0.2, 'root.pitch': -22, 'hip.flex': -45, 'kn.flex': -15, 'hipO.flex': -45, 'knO.flex': -15 };
const SIDE_PLANK_BASE = { 'root.tilt': 7.4, 'sh.abd': 90, 'el.flex': 90, 'trunk.lat': -12.6 };
const SIDE_PLANK_UP = { 'root.y': 0.07, 'root.tilt': 4.9, 'trunk.lat': 12.6 };

const E = {
  // ── 下肢力量 ──
  squat: DOWNUP({}, { ...SQ_BOTTOM, 'sh.flex': 120, 'shO.flex': 120 }, { e: '屈髋屈膝向下坐，膝盖朝脚尖方向（离心）', c: '脚掌发力站起：股四头肌、臀大肌向心收缩', frame: 'body', view: V.right, bilateral: true }),
  lunge: DOWNUP({ 'hipO.flex': -12, 'anO.df': -10 }, { ...legs(6, 82, 0, { single: true }), 'hipO.flex': -18, 'knO.flex': 100, 'anO.df': -40 }, { e: '身体垂直下降，后膝接近地面', c: '前脚全脚掌发力站起', frame: 'body', view: V.right }),
  rdl: DOWNUP(legs(5, 5, 0), { ...legs(8, 10, 72), 'sh.flex': 72, 'shO.flex': 72 }, { e: '屈髋把臀部向后推，器械贴着大腿下滑：腘绳肌被拉长', c: '臀部发力伸髋站直', frame: 'body', view: V.right, bilateral: true }),
  deadlift: REP({ ...DL_BOTTOM, 'sh.flex': 62, 'shO.flex': 62 }, {}, { c: '腿蹬地，髋膝同时伸展把杠拉起', i: '站直，臀部夹紧', e: '按相反顺序放下', frame: 'body', view: V.right, bilateral: true }),
  hip_thrust: REP({ 'root.y': 0.02, 'root.pitch': 22 }, { 'root.y': 0.24, 'root.pitch': 0, 'hip.flex': -45, 'kn.flex': -20, 'hipO.flex': -45, 'knO.flex': -20 }, { posture: 'supineKB', c: '臀部发力把髋推高到身体成一直线', i: '顶端停 1 秒', e: '缓慢下放', frame: 'lower', view: V.supSide, bilateral: true }),
  glute_bridge: REP({}, BRIDGE_TOP, { posture: 'supineKB', dur: 4.5, c: '先轻收腹，臀部发力抬起骨盆', i: '保持 2–3 秒', e: '慢慢放下', frame: 'lower', view: V.supSide, bilateral: true }),
  side_lying_abd: REP({}, { 'hip.abd': 30, 'hip.flex': -6, 'hip.er': -5 }, { posture: 'sideU', c: '脚尖略朝下，向斜后上方抬腿约 30°', e: '慢慢放下', frame: 'legs', view: [0, 0.4, 1] }),
  clamshell: REP({}, { 'hip.er': 40, 'hip.abd': 12 }, { posture: 'sideU', base: { 'hip.flex': 45, 'kn.flex': 90, 'hipO.flex': 10, 'knO.flex': 40 }, c: '脚不分开，把上方膝盖打开', e: '慢慢合上', frame: 'legs', view: [0, 0.5, 1] }),
  calf_raise: RAISE({ both: true, c: '踮脚到最高', i: '停 1 秒', e: '慢慢下放', view: V.rb, bilateral: true }),
  leg_curl: REP({}, { 'kn.flex': 110, 'knO.flex': 110 }, { posture: 'prone', c: '屈膝把滚垫拉向臀部', e: '慢慢伸直', frame: 'lower', view: V.proSide, bilateral: true }),
  leg_ext: REP({}, { 'kn.flex': -85, 'knO.flex': -85 }, { posture: 'sit', c: '伸直膝盖', i: '顶端停 1 秒', e: '慢慢放下', frame: 'legs', view: V.sitSide, bilateral: true }),
  copenhagen: HOLD(SIDE_PLANK_UP, { posture: 'sideU', base: { 'shO.abd': 90, 'elO.flex': 90, 'root.tilt': 7.4, 'trunk.lat': 12.6, 'knO.flex': 60 }, c: '上方腿放在凳上，前臂撑地抬起髋部成侧平板', i: '保持：上方腿的内收肌发力', frame: 'body', view: [0, 0.35, 1] }),
  tib_raise: REP({}, { 'an.df': 25, 'anO.df': 25, 'root.y': 0.015 }, { c: '脚跟着地，把脚尖尽量勾起', e: '慢慢放下', frame: 'lower', view: V.right, bilateral: true }),
  step_down: DOWNUP({}, { 'root.y': -0.09, 'hip.flex': 35, 'kn.flex': 60, 'an.df': 25, 'trunk.flex': 10, 'hipO.flex': 15, 'knO.flex': 5 }, { e: '支撑腿慢慢屈膝，让另一只脚跟轻触地面', c: '再站起来，膝盖对准第二脚趾', frame: 'lower', view: V.rf }),
  wall_sit: HOLD(legs(4, 80, 0), { c: '背靠墙下蹲到膝盖 45°–90°', i: '保持 30–45 秒', frame: 'body', view: V.right, bilateral: true }),
  nordic: { ...DOWNUP({ ...KNEEL }, { ...KNEEL, 'root.pitch': 60, 'kn.flex': 30, 'knO.flex': 30, 'root.y': -0.665, 'root.z': 0.355, 'sh.flex': 60, 'shO.flex': 60 },
    { dur: 5, prop: 'floor', e: '身体保持一直线慢慢向前倒，用腘绳肌控制速度（离心）', c: '倒到底手撑地，再推回起始位', frame: 'body', view: V.right, bilateral: true }) },
  heel_drop: { dur: 6, base: { 'hipO.flex': 0 }, keys: [[0, { 'root.y': 0.075, 'an.df': -38, 'anO.df': -38 }], [0.15, { 'root.y': 0.075, 'an.df': -38, 'hipO.flex': 40, 'knO.flex': 80 }],
    [0.7, { 'root.y': -0.03, 'an.df': 14, 'hipO.flex': 40, 'knO.flex': 80 }], [0.85, { 'root.y': -0.03, 'an.df': 14 }], [1, { 'root.y': 0.075, 'an.df': -38, 'anO.df': -38 }]],
    phases: [[0, 0.15, 'iso', '双脚踮到最高，再换成单脚'], [0.15, 0.7, 'ecc', '单脚用 3 秒慢慢放下，脚跟低于台阶（离心）'], [0.7, 1, 'con', '用双脚回到最高']], frame: 'lower', view: V.rb },
  seated_calf: REP({}, { 'an.df': -30 }, { posture: 'sit', c: '踮起脚跟到最高', i: '停 1 秒', e: '慢慢放下', frame: 'foot', view: V.right }),
  monster_walk: { dur: 4, base: legs(10, 22, 15), keys: [[0, {}], [0.25, { 'hip.abd': 18 }], [0.5, { 'hip.abd': 12, 'hipO.abd': 6 }], [0.75, { 'hipO.abd': 0 }], [1, {}]],
    phases: [[0, 0.25, 'con', '微蹲，测试侧向侧面迈步'], [0.25, 0.5, 'iso', '落脚，保持弹力带有张力'], [0.5, 1, 'ecc', '对侧腿慢慢跟上，膝盖不内扣']], frame: 'body', view: V.front },
  single_leg_balance: HOLD(STAND1, { c: '赤脚单腿站立', i: '保持 30 秒；稳定后闭眼或站软垫', frame: 'body', view: V.rf }),

  // ── 推 ──
  pushup: { ...DOWNUP(PUSH_TOP, PUSH_BOT, { posture: 'prone', prop: 'floor', e: '屈肘使胸口接近地面，肘与身体约 45°', c: '推起至手臂伸直', frame: 'body', view: V.right, bilateral: true }) },
  pushup_plus: REP({ ...PUSH_TOP, 'gird.prot': -6, 'girdO.prot': -6 }, { ...PUSH_TOP, 'gird.prot': 12, 'girdO.prot': 12, 'root.y': -0.48 }, { posture: 'prone', prop: 'floor', c: '手臂伸直，把上背向天花板拱起（前锯肌把肩胛推向前）', e: '回到平背', frame: 'upper', view: V.rb, bilateral: true }),
  bench: DOWNUP(both({ 'sh.flex': 85, 'sh.abd': 8 }), both({ 'sh.abd': 65, 'el.flex': 95 }), { posture: 'supineKB', e: '把器械下放到胸中下部（离心）', c: '推起至手臂伸直：胸大肌、三角肌前束、肱三头肌', frame: 'upper', view: V.supSide, bilateral: true }),
  incline_press: DOWNUP(both({ 'sh.flex': 120 }), both({ 'sh.flex': 40, 'sh.abd': 55, 'el.flex': 95 }), { posture: 'supineKB', base: { 'root.pitch': 35, 'root.y': 0.12 }, e: '下放至上胸', c: '推起', frame: 'upper', view: V.supSide, bilateral: true }),
  fly: DOWNUP(both({ 'sh.flex': 88, 'el.flex': 15 }), both({ 'sh.abd': 82, 'el.flex': 20 }), { posture: 'supineKB', e: '弧线向两侧打开至胸前有拉伸感', c: '沿原路线夹回', frame: 'upper', view: V.supTop, bilateral: true }),
  ohp: REP(both({ 'sh.abd': 80, 'sh.er': 85, 'el.flex': 115 }), both({ 'sh.abd': 168, 'sh.er': 85, 'el.flex': 5 }), { c: '收腹夹臀，向上推至手臂伸直在头顶', e: '慢慢放下到肩前', frame: 'upper', view: V.rf, bilateral: true }),
  lateral_raise: REP(both({ 'el.flex': 15 }), both({ 'sh.abd': 85, 'el.flex': 15 }), { c: '向两侧抬至与肩同高', e: '慢慢放下', frame: 'upper', view: V.front, bilateral: true }),
  rear_fly: REP({ ...HINGE, ...both({ 'sh.flex': 55 }) }, { ...HINGE, ...both({ 'sh.abd': 85, 'sh.flex': 55, 'gird.prot': -10 }) }, { c: '俯身、背平直，双臂向两侧打开至与身体平', e: '慢慢放下', frame: 'body', view: V.rb, bilateral: true }),
  dips: DOWNUP({ 'kn.flex': 60, 'knO.flex': 60 }, { 'kn.flex': 60, 'knO.flex': 60, 'root.y': -0.2, 'trunk.flex': 15, ...both({ 'sh.flex': -50, 'el.flex': 95 }) }, { e: '屈肘下降至上臂接近水平', c: '推起至手臂伸直', frame: 'upper', view: V.right, bilateral: true }),
  curl: REP({ 'el.flex': 2 }, { 'el.flex': 138 }, { c: '向心收缩：屈肘上举，肱二头肌缩短发力', i: '顶峰停顿：保持收缩', e: '离心收缩：慢慢放下，肱二头肌在拉长中控制', frame: 'arm', view: [-1, 0.12, 0.3], dur: 3.2 }),
  hammer_curl: REP({ 'el.flex': 2, 'fa.pro': 80 }, { 'el.flex': 130, 'fa.pro': 80 }, { c: '掌心相对，屈肘上举', e: '慢慢放下', frame: 'arm', view: [-1, 0.12, 0.3], dur: 3.2 }),
  triceps_ext: REP({ 'el.flex': 95, 'fa.pro': 150 }, { 'el.flex': 3, 'fa.pro': 150 }, { c: '向心收缩：伸肘下压，肱三头肌缩短发力', i: '底部停顿', e: '离心收缩：慢慢回到屈肘', frame: 'arm', view: [-1, 0.15, -0.35], dur: 3.0 }),

  // ── 拉 ──
  pullup: REP({ ...both({ 'sh.abd': 168 }), 'kn.flex': 30, 'knO.flex': 30 }, { ...both({ 'sh.abd': 55, 'el.flex': 120, 'gird.elev': -8 }), 'kn.flex': 30, 'knO.flex': 30, 'root.y': 0.38 }, { dur: 4, c: '先下沉肩胛，再屈肘把胸口拉向杠', e: '慢慢放下至手臂伸直', frame: 'body', view: V.rb, bilateral: true }),
  lat_pulldown: REP(both({ 'sh.abd': 165 }), { ...both({ 'sh.abd': 50, 'el.flex': 115, 'gird.elev': -8, 'gird.prot': -6 }), 'trunk.flex': -10 }, { posture: 'sit', c: '挺胸，把杠拉到上胸', e: '慢慢回位', frame: 'upper', view: V.rb, bilateral: true }),
  row: REP({ ...HINGE, 'sh.flex': 55, 'gird.prot': 8 }, { ...HINGE, 'sh.flex': -15, 'el.flex': 95, 'gird.prot': -12 }, { c: '肘向后拉，夹肩胛', e: '慢慢伸直手臂，肩胛向前滑开', frame: 'body', view: V.rb }),
  straight_arm: REP({ ...both({ 'sh.flex': 110, 'el.flex': 10 }), 'trunk.flex': 12 }, { ...both({ 'sh.flex': 5, 'el.flex': 10 }), 'trunk.flex': 12 }, { c: '保持手臂伸直，向下压到大腿前', e: '慢慢回位', frame: 'upper', view: V.right, bilateral: true }),
  face_pull: REP(both({ 'sh.flex': 90, 'el.flex': 5 }), both({ 'sh.abd': 85, 'sh.er': 70, 'el.flex': 100, 'gird.prot': -10 }), { c: '向面部方向拉，肘向外、手向外旋', e: '慢慢回位', frame: 'upper', view: V.rb, bilateral: true }),
  prone_y: useT('lower_trap', '俯卧 Y 字'),
  prone_t: useT('mid_trap', '俯卧 T 字'),
  wall_slide: REP(both({ 'sh.abd': 80, 'sh.er': 90, 'el.flex': 90 }), both({ 'sh.abd': 135, 'sh.er': 90, 'el.flex': 45, 'gird.elev': 4 }), { c: '前臂沿墙向上滑到头顶，肩胛贴住胸廓、向上旋', e: '慢慢滑回', frame: 'upper', view: V.rb, bilateral: true }),
  ext_rot: REP({ 'el.flex': 90 }, { 'el.flex': 90, 'sh.er': 45 }, { c: '前臂向外转，上臂不离身体', e: '慢慢回位', frame: 'upper', view: [-0.25, 0.55, 1] }),
  int_rot: REP({ 'el.flex': 90, 'sh.er': 30 }, { 'el.flex': 90, 'sh.er': -50 }, { c: '前臂向腹部方向转，上臂不离身体', e: '慢慢回位', frame: 'upper', view: [-0.25, 0.55, 1] }),
  shrug: REP({}, both({ 'gird.elev': 15 }), { c: '肩膀向耳朵方向上提', i: '停 1 秒', e: '慢慢放下', frame: 'neck', view: V.rb, bilateral: true }),
  scaption: REP({}, { 'sh.abd': 88, 'sh.hz': 30 }, { c: '拇指朝上，在身体前外 30° 方向抬到与肩同高', e: '慢慢放下', frame: 'upper', view: V.rf }),
  farmer: { dur: 2.4, base: { 'gird.elev': -6, 'trunk.lat': 0 }, keys: [[0, { 'hip.flex': 18, 'hipO.flex': -12, 'kn.flex': 10 }], [0.5, { 'hip.flex': -12, 'hipO.flex': 18, 'knO.flex': 10 }], [1, { 'hip.flex': 18, 'hipO.flex': -12, 'kn.flex': 10 }]],
    phases: [[0, 1, 'iso', '单手提重物行走，身体不向一侧倾斜：对侧腰方肌、腹斜肌持续发力']], frame: 'body', view: V.front },

  // ── 躯干 / 核心 ──
  back_ext: REP({ 'root.pitch': 55, 'hip.flex': 55, 'hipO.flex': 55, 'trunk.flex': 15 }, { 'trunk.flex': -3 }, { posture: 'prone', c: '伸展至身体成一直线（不要过伸）', e: '弯腰向下', frame: 'body', view: V.proSide, bilateral: true }),
  good_morning: DOWNUP({ ...both({ 'sh.abd': 100, 'sh.er': 70, 'el.flex': 125 }) }, { ...legs(8, 8, 70), ...both({ 'sh.abd': 100, 'sh.er': 70, 'el.flex': 125 }) }, { e: '膝微屈，屈髋上身前倾至接近水平', c: '伸髋回正', frame: 'body', view: V.right, bilateral: true }),
  plank: HOLD(PLANK, { posture: 'prone', prop: 'floor', start: { ...PLANK, 'root.y': -0.76, 'root.pitch': 0 }, c: '前臂撑地，收腹夹臀，抬起身体成一直线', i: '保持，正常呼吸：腹直肌、腹横肌持续发力', frame: 'body', view: V.right, bilateral: true }),
  side_plank: HOLD(SIDE_PLANK_UP, { posture: 'side', base: SIDE_PLANK_BASE, c: '侧卧，前臂撑地，抬起髋部成一直线', i: '保持：贴地一侧的腹斜肌、腰方肌发力', frame: 'body', view: [0, 0.35, 1] }),
  dead_bug: { posture: 'supine', dur: 5, base: both({ 'sh.flex': 90, 'hip.flex': 90, 'kn.flex': 90 }), keys: [[0, {}], [0.4, { 'shO.flex': 80, 'hip.flex': -70, 'kn.flex': -88 }], [0.55, { 'shO.flex': 80, 'hip.flex': -70, 'kn.flex': -88 }], [1, {}]],
    phases: [[0, 0.4, 'ecc', '腰贴地，缓慢伸直对侧手和同侧腿'], [0.4, 0.55, 'iso', '腰不离地'], [0.55, 1, 'con', '收回，换边']], frame: 'body', view: V.supSide },
  bird_dog: useT('multifidus', '鸟狗式'),
  pallof: REP(both({ 'el.flex': 100, 'sh.flex': 15 }), both({ 'el.flex': 5, 'sh.flex': 85 }), { c: '向前推直手臂，抵抗被侧向拉转', i: '保持 2 秒', e: '收回', frame: 'upper', view: V.rf, bilateral: true }),
  crunch: useT('rectus_abd', '卷腹确认'),
  oblique_crunch: useT('ext_oblique', '斜向卷腹'),
  leg_raise: REP({}, { 'hip.flex': 80, 'hipO.flex': 80 }, { posture: 'supine', c: '骨盆后倾，把腿抬起', e: '慢慢放下，腰不离地', frame: 'body', view: V.supSide, bilateral: true }),
  drawing_in: useT('transversus_abd', '腹部内收（收肚脐）'),
  breathing_9090: BREATH('鼻吸 4 秒：下肋向两侧扩张；嘴呼 6 秒：肋骨下沉，轻收腹', { posture: 'supine', base: both({ 'hip.flex': 90, 'kn.flex': 90 }), frame: 'trunk', view: V.supSide }),
  kegel: useT('pelvic_floor', '盆底收缩确认'),
  hip_march: REP({}, { 'hip.flex': 45, 'kn.flex': -10 }, { posture: 'supineKB', c: '腰保持贴地，一侧膝盖向胸口抬', e: '慢慢放下，换边', frame: 'lower', view: V.supSide }),
  adductor_squeeze: useT('adductors', '仰卧夹球（挤压试验）'),

  // ── 颈部 ──
  chin_tuck: useT('deep_neck_flexors', '颅颈屈曲测试（点头测试）'),
  neck_ext_quad: useT('deep_neck_ext', '四点跪位颈后伸'),
  neck_iso: { posture: 'sit', dur: 10, keys: [[0, {}], [1, {}]], bilateral: true,
    phases: [[0, 0.25, 'iso', '额头：头向前对抗手，头不动'], [0.25, 0.5, 'iso', '后脑：头向后对抗手'], [0.5, 0.75, 'iso', '右侧：头向右对抗手'], [0.75, 1, 'iso', '左侧：头向左对抗手']],
    force: [{ at: 'forehead', dir: [0, 0, -1], t: [0.02, 0.23] }, { at: 'occiput', dir: [0, 0, 1], t: [0.27, 0.48] }, { at: 'headSide', dir: [1, 0, 0], t: [0.52, 0.73] }, { at: 'headSideO', dir: [-1, 0, 0], t: [0.77, 0.98] }], frame: 'neck', view: V.rf },

  // ── 拉伸 ──
  st_upper_trap: useT('upper_trap', '拉伸确认'),
  st_levator: useT('levator_scap', '拉伸确认'),
  st_scm: useT('scm', '拉伸确认'),
  st_pec: useT('pec_major', '拉伸确认'),
  st_lat: STR({ 'hip.flex': 45, 'hipO.flex': 45, 'kn.flex': 40, 'knO.flex': 40, 'root.y': -0.12, 'root.z': -0.22, ...both({ 'sh.flex': 80 }) }, { posture: 'quad', c: '跪姿双手放前方，臀部后坐、胸口下沉', frame: 'body', view: V.quadSide, bilateral: true }),
  st_ql: useT('ql', '拉伸确认'),
  st_hipflex: useT('iliopsoas', '拉伸确认'),
  st_hams: SLR(0),
  st_calf: useT('gastrocnemius', '拉伸确认'),
  cat_cow: { posture: 'quad', dur: 6, keys: [[0, {}], [0.25, { 'trunk.flex': -18, 'neck.flex': -20 }], [0.4, { 'trunk.flex': -18, 'neck.flex': -20 }], [0.75, { 'trunk.flex': 25, 'neck.flex': 30 }], [0.9, { 'trunk.flex': 25, 'neck.flex': 30 }], [1, {}]],
    phases: [[0, 0.4, 'str', '吸气塌腰抬头：腹部前侧被拉长'], [0.4, 0.9, 'str', '呼气拱背低头：背部被拉长'], [0.9, 1, 'rel', '回到中立']], frame: 'body', view: V.quadSide, bilateral: true },
  thoracic_rot: STR({ 'shO.hz': -150, 'trunk.rot': -35, 'neck.rot': -30 }, { posture: 'side', base: { 'hip.flex': 90, 'hipO.flex': 90, 'kn.flex': 90, 'knO.flex': 90, ...both({ 'sh.flex': 90 }) }, c: '侧卧屈膝，上方手臂画弧打开到另一侧，眼睛跟随手', frame: 'upper', view: [0, 0.8, 0.6] }),
  sleeper: useT('infraspinatus', '拉伸确认'),
  cross_body: useT('delt_post', '拉伸确认'),
  st_sub: useT('subscapularis', '拉伸确认'),
  st_biceps: useT('biceps', '拉伸确认'),
  st_triceps: useT('triceps', '拉伸确认'),
  st_wrist_flex: useT('wrist_flexors', '拉伸确认'),
  st_wrist_ext: useT('wrist_extensors', '拉伸确认'),
  st_figure4: useT('piriformis', '拉伸确认'),
  st_quad: useT('rectus_femoris', '拉伸确认'),
  st_adductor: useT('adductors', '拉伸确认'),
  st_tfl: useT('tfl', '拉伸确认'),

  // ── 前臂、手、足 ──
  wrist_curl: REP({ 'el.flex': 90, 'wr.flex': -30 }, { 'el.flex': 90, 'wr.flex': 50 }, { posture: 'sit', c: '掌心朝上，屈腕把哑铃举起', e: '用 3 秒慢慢放下', frame: 'forearm', view: V.rf }),
  rev_wrist_curl: { posture: 'sit', dur: 5, base: { 'el.flex': 90, 'fa.pro': 150 }, keys: [[0, { 'wr.flex': 30 }], [0.2, { 'wr.flex': -45 }], [0.3, { 'wr.flex': -45 }], [0.85, { 'wr.flex': 30 }], [1, { 'wr.flex': 30 }]],
    phases: [[0, 0.2, 'rel', '另一只手帮忙把手腕抬到最高（不用测试侧发力）'], [0.2, 0.3, 'iso', '停一下'], [0.3, 0.85, 'ecc', '只用测试侧慢慢放下（3–4 秒）：腕伸肌离心'], [0.85, 1, 'rel', '放松']], frame: 'forearm', view: V.rf },
  pron_sup: { posture: 'sit', dur: 5, base: { 'el.flex': 90 }, keys: [[0, { 'fa.pro': 80 }], [0.25, { 'fa.pro': 165 }], [0.5, { 'fa.pro': 80 }], [0.75, { 'fa.pro': -5 }], [1, { 'fa.pro': 80 }]],
    phases: [[0, 0.25, 'con', '锤头向内倒：旋前（旋前圆肌）'], [0.25, 0.5, 'ecc', '慢慢转回中间'], [0.5, 0.75, 'con', '锤头向外倒：旋后（旋后肌、肱二头肌）'], [0.75, 1, 'ecc', '慢慢转回中间']], frame: 'forearm', view: [-0.6, 0.6, 1] },
  grip: PULSE({ posture: 'sit', base: { 'el.flex': 90, 'fa.pro': 80 }, c: '用力握紧 3–5 秒', i: '保持：前臂屈肌群发力', e: '慢慢放松', frame: 'forearm', view: V.rf }),
  thumb_band: PULSE({ posture: 'sit', base: { 'el.flex': 90, 'fa.pro': 80 }, c: '橡皮筋套在手指外，把拇指向外张开', i: '保持', e: '慢慢收回', frame: 'forearm', view: V.rf }),
  band_eversion: REP({ 'an.df': -10 }, { 'an.df': -10, 'an.inv': -22 }, { posture: 'sit', c: '把脚底向外转', e: '慢慢回位', frame: 'foot', view: [-0.6, 0.4, 1] }),
  band_inversion: REP({ 'an.df': -10 }, { 'an.df': -10, 'an.inv': 22 }, { posture: 'sit', c: '把脚底向内转', e: '慢慢回位', frame: 'foot', view: [-0.3, 0.4, 1] }),
  short_foot: useT('foot_intrinsic', '短足练习确认'),
  finger_spread: PULSE({ posture: 'sit', base: { 'el.flex': 90, 'fa.pro': 150 }, c: '橡皮筋套在五指外，手指尽量张开', i: '停 2 秒：骨间肌发力（手指关节没有单独动画，用颜色表示）', e: '慢慢并回', frame: 'forearm', view: [-0.5, 0.9, 0.5] }),
  tendon_glide: { posture: 'sit', dur: 8, base: { 'el.flex': 90, 'fa.pro': 80 }, keys: [[0, {}], [1, {}]],
    phases: [[0, 0.2, 'con', '钩拳：指间关节弯、掌指关节伸'], [0.2, 0.4, 'con', '握拳'], [0.4, 0.6, 'con', '桌面手：只弯掌指关节（蚓状肌）'], [0.6, 0.8, 'con', '直拳：掌指和近端指间弯、远端伸直'], [0.8, 1, 'rel', '回到手指伸直']], frame: 'forearm', view: [-0.8, 0.5, 0.6] },
  towel_curl: PULSE({ posture: 'sit', c: '用脚趾把毛巾一点点抓向自己', i: '足底和趾屈肌发力', frame: 'foot', view: [-0.6, 0.3, 1] }),
};

export function buildExAnims(EXERCISES) {
  const out = {};
  for (const e of EXERCISES) {
    const d = E[e.id]; if (!d) continue;
    out[e.id] = { allowBoth: !d.bilateral, ...d, name: e.zh, primary: e.primaryBases || [], secondary: e.secondaryBases || [], test: false };
  }
  return out;
}
export const EX_ANIM_DEFS = E;
