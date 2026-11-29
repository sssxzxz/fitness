// 头颈、躯干确认动作的 3D 动画（第一版）
// 关节自由度（角度，单位：度；默认测右侧，测左侧时自动镜像）：
//   trunk / neck / head：flex 前屈+（thor.flex 只弯胸椎） · lat 向测试侧侧屈+ · rot 向测试侧旋转+
//   jaw：open 张口+ · fwd 前伸（米）· shift 向测试侧平移（米）
//   gird（肩带）：elev 上提+ · prot 前伸+；sh（肩）：flex 前屈 · abd 外展 · er 外旋 · hz 水平内收
//   el / kn：flex；hip：flex abd er；an：df 背屈+；pelvis：tilt 测试侧骨盆上提+
//   后缀 O = 对侧，如 shO.flex
// 姿势 posture：stand 站 · sit 坐 · supine 仰卧 · supineKB 仰卧屈膝 · prone 俯卧 · quad 四点跪 · side 侧卧（测试侧贴地）
// root.y 骨盆离地高度（米）· root.tilt 侧卧时头端抬高（度）
// force：阻力箭头 {at: 体表参考点, dir: 力的方向（以身体为参照：+x 身体左侧，+y 头侧，+z 身体前方；按测右侧写）}

const V = {
  face: [-0.55, 0.12, 1], front: [0, 0.12, 1], rf: [-0.8, 0.15, 0.65], right: [-1, 0.12, 0.15], rb: [-0.75, 0.2, -0.7], back: [0, 0.18, -1],
  supSide: [-1, 0.75, 0.15], supTop: [-0.35, 1, 0.25], proSide: [-1, 0.75, 0.1], proTop: [-0.25, 1, 0.12], quadSide: [-1, 0.35, 0.15], sitSide: [-1, 0.15, 0.3],
};
const PH_ISO = (c, i, e) => [[0, 0.28, 'con', c || '移动到测试姿势'], [0.28, 0.72, 'iso', i || '对抗阻力保持 3–5 秒'], [0.72, 1, 'ecc', e || '慢慢放松回位']];
const ISO = (pose, o = {}) => ({ dur: 5, keys: [[0, o.start || {}], [0.28, pose], [0.72, pose], [1, o.start || {}]], phases: PH_ISO(o.c, o.i, o.e), ...o });
const DYN = (pose, o = {}) => ({ dur: 4.5, keys: [[0, o.start || {}], [0.38, pose], [0.6, pose], [1, o.start || {}]],
  phases: [[0, 0.38, 'con', o.c || '向心收缩'], [0.38, 0.6, 'iso', o.i || '保持'], [0.6, 1, 'ecc', o.e || '慢慢回到起始']], ...o });
const STR = (pose, o = {}) => ({ dur: 6, keys: [[0, {}], [0.32, pose], [0.75, pose], [1, {}]],
  phases: [[0, 0.32, 'rel', o.c || '慢慢进入拉伸姿势'], [0.32, 0.75, 'str', o.i || '保持 20–30 秒：目标肌肉被拉长（黄色）'], [0.75, 1, 'rel', o.e || '慢慢回到起始']], ...o });
const PULSE = (o = {}) => ({ dur: 4, keys: [[0, o.start || {}], [0.3, o.pose || o.start || {}], [0.65, o.pose || o.start || {}], [1, o.start || {}]],
  phases: [[0, 0.3, 'con', o.c || '收缩'], [0.3, 0.65, 'iso', o.i || '保持收缩'], [0.65, 1, 'rel', o.e || '放松']], ...o });
const CLENCH = o => ({ dur: 3.5, keys: [[0, { 'jaw.open': 10 }], [0.3, { 'jaw.open': 0 }], [0.62, { 'jaw.open': 0 }], [1, { 'jaw.open': 10 }]],
  phases: [[0, 0.3, 'con', '咬紧牙齿'], [0.3, 0.62, 'iso', '保持咬紧：' + o], [0.62, 1, 'rel', '放松、微微张口']], frame: 'head', view: V.face, bilateral: true });
const BREATH = (c, o = {}) => ({ dur: 6, keys: [[0, {}], [0.45, { 'trunk.flex': -3, 'gird.elev': 2, 'girdO.elev': 2, 'neck.flex': -2 }], [0.55, { 'trunk.flex': -3, 'gird.elev': 2, 'girdO.elev': 2, 'neck.flex': -2 }], [1, {}]],
  phases: [[0, 0.45, 'con', c], [0.45, 0.55, 'iso', '屏住片刻'], [0.55, 1, 'rel', '慢慢呼气']], bilateral: true, ...o });

const ERECTOR_PRONE = DYN({ 'trunk.flex': -18, 'neck.flex': -6 }, {
  posture: 'prone', base: { 'sh.abd': 100, 'shO.abd': 100, 'sh.er': 70, 'shO.er': 70, 'el.flex': 125, 'elO.flex': 125 },
  c: '双手放耳侧，抬起上身几厘米：竖脊肌向心收缩', i: '保持', e: '慢慢放下', frame: 'trunk', view: V.proSide, bilateral: true });

const A = {
  masseter: {
    '咬紧确认': CLENCH('下颌角上方的咬肌鼓起'),
    '抗阻闭口': ISO({ 'jaw.open': 13 }, { c: '微张口', i: '试图闭口，手指向下压住下排门牙对抗', e: '放松闭口', force: [{ at: 'lowerTeeth', dir: [0, -1, 0] }], frame: 'head', view: V.face, bilateral: true }),
    '拉伸确认': STR({ 'jaw.open': 28 }, { c: '放松地张大口', frame: 'head', view: V.face, bilateral: true }),
  },
  temporalis: {
    '咬紧确认': CLENCH('太阳穴处的颞肌收紧'),
    '后缩确认': { dur: 4.5, keys: [[0, {}], [0.3, { 'jaw.fwd': 0.007 }], [0.42, { 'jaw.fwd': 0.007 }], [0.72, { 'jaw.fwd': -0.002 }], [0.88, { 'jaw.fwd': -0.002 }], [1, {}]],
      phases: [[0, 0.42, 'rel', '先把下巴前伸'], [0.42, 0.72, 'con', '向后收回下颌：颞肌后部纤维收缩'], [0.72, 1, 'iso', '保持后收，再放松']], frame: 'head', view: [-1, 0.1, 0.2], bilateral: true },
    '拉伸确认': STR({ 'jaw.open': 24, 'jaw.shift': -0.004 }, { c: '缓慢张大口，下颌稍向对侧偏', frame: 'head', view: V.face }),
  },
  lat_pterygoid: {
    '抗阻前伸': ISO({ 'jaw.fwd': 0.007, 'jaw.open': 4 }, { c: '下巴向前推出', i: '手掌抵住下巴向后给阻力，保持', force: [{ at: 'chin', dir: [0, 0, -1] }], frame: 'head', view: [-1, 0.1, 0.25], bilateral: true }),
    '抗阻侧移': ISO({ 'jaw.shift': -0.005, 'jaw.open': 3 }, { c: '下颌向对侧移（测右侧就向左移）', i: '手在对侧下颌给阻力，保持', force: [{ at: 'jawSideO', dir: [-1, 0, 0] }], frame: 'head', view: V.front }),
    '拉伸确认': STR({ 'jaw.fwd': -0.002 }, { c: '轻柔地后缩下颌（无可靠的自我拉伸）', frame: 'head', view: [-1, 0.1, 0.25], bilateral: true }),
  },
  med_pterygoid: {
    '咬紧确认': CLENCH('下颌角内侧的翼内肌收紧'),
    '拉伸确认': STR({ 'jaw.open': 28 }, { c: '张大口', frame: 'head', view: V.face, bilateral: true }),
  },
  occipitofrontalis: {
    '抬眉确认': PULSE({ c: '用力抬眉', i: '保持：额肌收缩，额头出现横纹', frame: 'head', view: V.face, bilateral: true }),
    '枕肌确认': PULSE({ c: '用力抬眉', i: '保持：后脑勺的枕肌一起收紧', frame: 'head', view: [-0.6, 0.2, -1], bilateral: true }),
  },
  digastric: {
    '抗阻张口': ISO({ 'jaw.open': 9 }, { c: '试图张口', i: '拳头向上抵住下巴，对抗张口', e: '放松', force: [{ at: 'chinUnder', dir: [0, 1, 0] }], frame: 'head', view: [-1, -0.1, 0.4], bilateral: true }),
    '吞咽确认': PULSE({ c: '做吞咽动作', i: '舌骨上肌群（含二腹肌）收缩、上提舌骨', frame: 'head', view: [-1, -0.1, 0.4], bilateral: true }),
    '拉伸确认': STR({ 'head.flex': -15, 'neck.flex': -15 }, { c: '头略后仰，闭口', frame: 'head', view: [-1, -0.05, 0.4], bilateral: true }),
  },
  scm: {
    '转头抗阻': ISO({ 'neck.rot': -40, 'neck.flex': 14, 'head.flex': 4 }, { posture: 'supine', c: '仰卧，头转向对侧，再稍抬离床面', i: '手放在测试侧太阳穴向床面方向给阻力', force: [{ at: 'headSide', dir: [0, 0, -1] }], frame: 'neck', view: V.supTop }),
    '坐姿确认': ISO({ 'neck.rot': -35, 'neck.flex': 10 }, { posture: 'sit', c: '坐直，头转向对侧', i: '手抵住额头，做低头抗阻', force: [{ at: 'forehead', dir: [0, 0.3, -1] }], frame: 'neck', view: V.rf }),
    '拉伸确认': STR({ 'neck.lat': -30, 'neck.rot': 22, 'neck.flex': -10, 'gird.elev': -5 }, { posture: 'sit', c: '头向对侧倒、脸转向同侧、轻抬下巴', frame: 'neck', view: V.rf }),
  },
  scalene_ant: {
    '抗阻侧屈': ISO({ 'neck.lat': 20, 'neck.flex': 5 }, { posture: 'sit', c: '头向测试侧侧屈，下巴微向前', i: '手放耳上，向对侧给阻力', force: [{ at: 'headSide', dir: [1, 0, 0] }], frame: 'neck', view: V.front }),
    '深吸气确认': BREATH('用胸口上部快速深吸气：斜角肌上提第 1、2 肋', { posture: 'sit', frame: 'neck', view: V.rf }),
    '拉伸确认': STR({ 'gird.elev': -8, 'neck.lat': -30, 'neck.flex': -10, 'neck.rot': 10 }, { posture: 'sit', c: '压低同侧肩，头向对侧侧屈并略后仰', frame: 'neck', view: V.front }),
  },
  scalene_mid: {
    '抗阻侧屈': ISO({ 'neck.lat': 22 }, { posture: 'sit', c: '头正中、纯侧屈（耳朵靠向肩膀）', i: '手在耳上向对侧给阻力', force: [{ at: 'headSide', dir: [1, 0, 0] }], frame: 'neck', view: V.front }),
    '拉伸确认': STR({ 'gird.elev': -8, 'neck.lat': -32 }, { posture: 'sit', c: '压低同侧肩，头向对侧纯侧屈', frame: 'neck', view: V.front }),
  },
  scalene_post: {
    '抗阻侧屈（略后伸）': ISO({ 'neck.lat': 20, 'neck.flex': -10 }, { posture: 'sit', c: '头向测试侧侧屈并稍后仰', i: '手在耳后上方给阻力', force: [{ at: 'headSideBack', dir: [0.7, 0, 0.7] }], frame: 'neck', view: V.rb }),
    '拉伸确认': STR({ 'gird.elev': -8, 'neck.lat': -30, 'neck.flex': 10, 'neck.rot': -15 }, { posture: 'sit', c: '压低同侧肩，头向对侧侧屈 + 略低头 + 脸转向对侧', frame: 'neck', view: V.rb }),
  },
  deep_neck_flexors: {
    '颅颈屈曲测试（点头测试）': DYN({ 'head.flex': 13, 'neck.flex': -3 }, { posture: 'supineKB', dur: 6, c: '像说「是」一样轻轻点头收下巴，头不离床', i: '保持 10 秒，颈前浅层肌肉不要绷紧', frame: 'neck', view: V.supSide, bilateral: true }),
    '抬头保持': DYN({ 'head.flex': 12, 'neck.flex': 12 }, { posture: 'supineKB', dur: 6, c: '收下巴后把头抬离床面约 2 厘米', i: '保持，下巴不要往前探', frame: 'neck', view: V.supSide, bilateral: true }),
  },
  upper_trap: {
    '抗阻耸肩': ISO({ 'gird.elev': 12, 'neck.lat': 15, 'neck.rot': -10 }, { posture: 'sit', c: '耸肩，头向同侧侧屈、脸稍转向对侧', i: '另一手（或他人）向下压肩和头', force: [{ at: 'acromion', dir: [0, -1, 0] }, { at: 'headSide', dir: [0.5, -0.8, 0] }], frame: 'neck', view: V.rb }),
    '拉伸确认': STR({ 'gird.elev': -8, 'neck.lat': -30, 'neck.flex': 20, 'neck.rot': 15 }, { posture: 'sit', c: '压低肩膀，头向对侧侧屈 + 低头 + 脸转向同侧', frame: 'neck', view: V.rb }),
  },
  levator_scap: {
    '耸肩+同侧转头': ISO({ 'gird.elev': 6, 'neck.rot': 30, 'neck.flex': -10 }, { posture: 'sit', c: '轻微耸肩，头转向同侧并稍后伸', i: '手在头侧给阻力，保持', force: [{ at: 'headSideBack', dir: [0.4, 0, 1] }], frame: 'neck', view: V.rb }),
    '拉伸确认': STR({ 'gird.elev': -8, 'neck.flex': 30, 'neck.lat': -20, 'neck.rot': -30 }, { posture: 'sit', c: '压低肩膀，低头 + 向对侧侧屈 + 脸转向对侧', frame: 'neck', view: V.rb }),
  },
  splenius_capitis: {
    '抗阻后伸+同侧旋转': ISO({ 'neck.flex': -20, 'neck.rot': 20 }, { posture: 'sit', c: '头后仰并转向同侧', i: '手在后脑同侧向前给阻力', force: [{ at: 'occiput', dir: [0.3, 0, 1] }], frame: 'neck', view: V.rb }),
    '拉伸确认': STR({ 'neck.flex': 30, 'neck.lat': -20, 'neck.rot': -25 }, { posture: 'sit', c: '低头 + 向对侧侧屈 + 脸转向对侧', frame: 'neck', view: V.rb }),
  },
  splenius_colli: {
    '抗阻后伸+同侧旋转': ISO({ 'neck.flex': -20, 'neck.rot': 20 }, { posture: 'sit', c: '头后仰并转向同侧', i: '阻力放在颈部偏下', force: [{ at: 'neckBack', dir: [0.3, 0, 1] }], frame: 'neck', view: V.rb }),
    '拉伸确认': STR({ 'neck.flex': 30, 'neck.lat': -20, 'neck.rot': -25 }, { posture: 'sit', c: '低头 + 向对侧侧屈 + 脸转向对侧', frame: 'neck', view: V.rb }),
  },
  deep_neck_ext: {
    '四点跪位颈后伸': { posture: 'quad', dur: 5.5, keys: [[0, { 'head.flex': 6 }], [0.38, { 'neck.flex': 35, 'head.flex': 10 }], [0.5, { 'neck.flex': 35, 'head.flex': 10 }], [1, { 'head.flex': 6 }]],
      phases: [[0, 0.38, 'ecc', '收下巴保持中立，缓慢低头：颈深伸肌离心控制'], [0.38, 0.5, 'iso', '停顿'], [0.5, 1, 'con', '回到颈部中立：颈深伸肌向心收缩']], frame: 'upper', view: V.quadSide, bilateral: true },
    '拉伸确认': STR({ 'head.flex': 10, 'neck.flex': 35 }, { posture: 'sit', c: '收下巴后缓慢低头', frame: 'neck', view: V.sitSide, bilateral: true }),
  },
  suboccipital: {
    '小幅抬下巴': DYN({ 'head.flex': -15 }, { posture: 'sit', c: '只用头部轻轻仰下巴：枕下肌收缩，颈部其余不动', frame: 'head', view: [-1, 0.1, -0.3], bilateral: true }),
    '小幅转头': { posture: 'sit', dur: 4.5, keys: [[0, {}], [0.25, { 'head.rot': 15 }], [0.5, {}], [0.75, { 'head.rot': -15 }], [1, {}]],
      phases: [[0, 0.5, 'con', '头只做 10–20° 的左右转动：同侧枕下斜肌收缩'], [0.5, 1, 'con', '转向另一侧']], frame: 'head', view: [-0.4, 0.3, -1], bilateral: true },
    '拉伸确认': STR({ 'head.flex': 18, 'neck.flex': -5 }, { posture: 'sit', c: '收下巴 + 轻轻点头，拉长后枕下方', frame: 'head', view: V.sitSide, bilateral: true }),
  },
  platysma: {
    "做'苦脸'": PULSE({ pose: { 'jaw.open': 6 }, c: '用力下拉嘴角、咬紧牙', i: '保持：颈前皮肤出现纵向条索', frame: 'neck', view: V.face, bilateral: true }),
    '拉伸确认': STR({ 'neck.flex': -25, 'head.flex': -10, 'jaw.open': 14 }, { c: '头后仰、张口放松', frame: 'neck', view: V.rf, bilateral: true }),
  },
  pec_major: {
    '锁骨部抗阻': ISO({ 'sh.flex': 90, 'sh.er': -15, 'sh.hz': 18 }, { posture: 'supine', c: '手臂前举 90°、略内旋，向对侧肩方向斜上内收', i: '他人在前臂向外下方给阻力', force: [{ at: 'forearm', dir: [-1, -0.4, 0] }], frame: 'upper', view: V.supTop }),
    '胸肋部抗阻': ISO({ 'sh.flex': 135, 'sh.hz': 10 }, { posture: 'supine', start: { 'sh.flex': 150 }, c: '手臂斜上举约 135°', i: '朝对侧髋部方向斜下内收，他人向上外给阻力', force: [{ at: 'forearm', dir: [-0.5, 1, 0] }], frame: 'upper', view: V.supTop }),
    '拉伸确认': STR({ 'sh.abd': 90, 'sh.er': 70, 'sh.hz': -30, 'el.flex': 90 }, { c: '门框拉伸：前臂贴门框，身体前移', frame: 'shoulder', view: [-0.5, 0.35, 1] }),
  },
  pec_minor: {
    '抗阻肩前顶': ISO({ 'gird.prot': 12, 'gird.elev': -2 }, { posture: 'supine', c: '手臂放体侧，把肩膀向天花板方向顶起', i: '对侧手在肩前向床面给阻力', force: [{ at: 'acromion', dir: [0, 0, -1] }], frame: 'shoulder', view: V.supSide }),
    '长度观察': { posture: 'supine', dur: 4, keys: [[0, {}], [0.4, { 'gird.prot': 10 }], [1, { 'gird.prot': 10 }]],
      phases: [[0, 0.4, 'rel', '仰卧放松'], [0.4, 1, 'iso', '胸小肌短时，肩峰后缘离床面明显更高（肩膀前翘）']], frame: 'shoulder', view: [-1, 0.25, 0.1] },
    '拉伸确认': STR({ 'sh.abd': 130, 'sh.er': 60, 'sh.hz': -20, 'el.flex': 90, 'gird.prot': -8 }, { c: '墙角拉伸，手臂较高位（约 120–150°）', frame: 'shoulder', view: [-0.5, 0.35, 1] }),
  },
  serratus_ant: {
    '抗阻前推': ISO({ 'gird.prot': 14 }, { posture: 'supine', base: { 'sh.flex': 90 }, c: '手臂前举 90°，握拳向天花板「再推高一点」（只动肩胛）', i: '他人在拳头上向床面给阻力', force: [{ at: 'fist', dir: [0, 0, -1] }], frame: 'shoulder', view: V.supSide }),
    '翼状肩观察': { dur: 4.5, base: { 'sh.flex': 90, 'shO.flex': 90 }, keys: [[0, { 'el.flex': 70, 'elO.flex': 70, 'gird.prot': -8, 'girdO.prot': -8 }], [0.4, { 'gird.prot': 10, 'girdO.prot': 10 }], [0.55, { 'gird.prot': 10, 'girdO.prot': 10 }], [1, { 'el.flex': 70, 'elO.flex': 70, 'gird.prot': -8, 'girdO.prot': -8 }]],
      phases: [[0, 0.4, 'con', '推墙：肩胛骨向前贴住胸廓（前锯肌）'], [0.4, 0.55, 'iso', '看肩胛内侧缘是否翘起（翼状肩）'], [0.55, 1, 'ecc', '慢慢弯肘靠近墙']], frame: 'upper', view: [-0.6, 0.3, -1], bilateral: true },
    '拉伸确认': STR({ 'sh.flex': -25, 'shO.flex': -25, 'sh.er': 25, 'shO.er': 25, 'gird.prot': -10, 'girdO.prot': -10, 'trunk.flex': -8 }, { c: '双手在背后相扣，肩胛后缩挺胸', frame: 'upper', view: V.rf, bilateral: true }),
  },
  subclavius: {
    '无可靠的单独测试': PULSE({ pose: { 'gird.elev': -8 }, c: '肩下沉、锁骨下压', i: '感受锁骨下方深处', frame: 'shoulder', view: V.rf }),
    '拉伸确认': STR({ 'gird.elev': 12, 'gird.prot': -6 }, { c: '耸肩并稍后缩', frame: 'shoulder', view: V.rf }),
  },
  intercostals: {
    '深呼吸确认': BREATH('缓慢深吸气到底：肋间外肌收缩，肋骨上提；再用力呼气（肋间内肌参与）', { frame: 'upper', view: V.rf }),
    '转体+侧屈': { posture: 'sit', dur: 5.5, keys: [[0, {}], [0.38, { 'trunk.lat': -20, 'trunk.rot': -25 }], [0.62, { 'trunk.lat': -20, 'trunk.rot': -25 }], [1, {}]],
      phases: [[0, 0.38, 'str', '缓慢向对侧侧屈并转体：测试侧肋间被拉长'], [0.38, 0.62, 'str', '保持，留意是否诱发熟悉的痛'], [0.62, 1, 'rel', '回正']], frame: 'upper', view: V.rf },
    '拉伸确认': STR({ 'sh.flex': 170, 'trunk.lat': -25 }, { c: '手臂上举，向对侧侧屈，配合深吸气', frame: 'upper', view: V.front }),
  },
  diaphragm: {
    '腹式/侧肋呼吸确认': BREATH('用鼻慢吸气：膈肌收缩下降，腹部和下肋两侧向外扩张', { posture: 'supineKB', frame: 'trunk', view: V.supSide }),
  },
  rectus_abd: {
    '卷腹确认': DYN({ 'thor.flex': 32, 'neck.flex': 15 }, { posture: 'supineKB', c: '抬起头和肩胛骨，卷起上背：腹直肌向心收缩', frame: 'trunk', view: V.supSide, bilateral: true }),
    '腹直肌分离检查': DYN({ 'thor.flex': 28, 'neck.flex': 15 }, { posture: 'supineKB', c: '同卷腹抬头', i: '手指横放在肚脐上下中线，感受两侧腹直肌之间的间隙', frame: 'trunk', view: V.supTop, bilateral: true }),
    '拉伸确认': STR({ 'trunk.flex': -30, 'neck.flex': -15, 'sh.flex': 20, 'shO.flex': 20, 'el.flex': 60, 'elO.flex': 60 }, { posture: 'prone', c: '俯卧撑起上身（眼镜蛇式）', frame: 'trunk', view: V.proSide, bilateral: true }),
  },
  ext_oblique: {
    '斜向卷腹': DYN({ 'thor.flex': 28, 'trunk.rot': -25, 'neck.flex': 15 }, { posture: 'supineKB', c: '测试侧肩膀卷向对侧膝盖（躯干转向对侧）：腹外斜肌收缩', frame: 'trunk', view: V.supTop }),
    '拉伸确认': STR({ 'trunk.lat': -20, 'trunk.flex': -15, 'trunk.rot': 20 }, { c: '向对侧侧屈 + 后仰 + 躯干转向同侧', frame: 'trunk', view: V.rf }),
  },
  int_oblique: {
    '斜向卷腹': DYN({ 'thor.flex': 28, 'trunk.rot': 25, 'neck.flex': 15 }, { posture: 'supineKB', c: '对侧肩膀卷向测试侧膝盖（躯干转向测试侧）：腹内斜肌收缩', frame: 'trunk', view: V.supTop }),
    '拉伸确认': STR({ 'trunk.lat': -20, 'trunk.rot': -20 }, { c: '向对侧侧屈 + 躯干转向对侧', frame: 'trunk', view: V.rf }),
  },
  transversus_abd: {
    '腹部内收（收肚脐）': PULSE({ posture: 'supineKB', dur: 6, c: '轻轻把肚脐向脊柱收（约 30% 力）', i: '保持正常呼吸，骨盆不动', frame: 'trunk', view: V.supSide, bilateral: true }),
  },
  ql: {
    '站姿提髋': ISO({ 'pelvis.tilt': 11, 'trunk.lat': 11, 'hip.abd': -11, 'hipO.abd': 11 }, { c: '一腿悬空、膝伸直，只靠腰侧把悬空侧骨盆向上提', i: '保持', frame: 'trunk', view: V.back }),
    '侧桥': ISO({ 'root.y': 0.07, 'root.tilt': 4.9, 'trunk.lat': 12.6 }, { posture: 'side', c: '侧卧，前臂撑地，把骨盆抬离地面，身体成一直线', i: '保持：贴地一侧的腰方肌和腹斜肌发力', e: '慢慢放下骨盆', frame: 'body', view: [0, 0.35, 1] }),
    '拉伸确认': STR({ 'sh.flex': 170, 'trunk.lat': -25, 'hip.abd': -8 }, { c: '手臂上举，向对侧侧屈', frame: 'trunk', view: V.back }),
  },
  mid_trap: {
    '俯卧 T 字': DYN({ 'sh.hz': -18, 'shO.hz': -18, 'gird.prot': -10, 'girdO.prot': -10 }, { posture: 'prone', base: { 'sh.abd': 90, 'shO.abd': 90, 'sh.er': 80, 'shO.er': 80 },
      c: '手臂外展 90°、拇指朝上，向上抬离床面并夹肩胛', i: '保持', force: [{ at: 'forearm', dir: [0, 0, 1], ph: ['iso'] }], frame: 'upper', view: V.proTop, bilateral: true }),
    '拉伸确认': STR({ 'sh.flex': 90, 'shO.flex': 90, 'sh.hz': 35, 'shO.hz': 35, 'gird.prot': 12, 'girdO.prot': 12, 'trunk.flex': 15 }, { c: '双手抱肩、上背拱起，肩胛向两侧分开', frame: 'upper', view: V.rb, bilateral: true }),
  },
  lower_trap: {
    '俯卧 Y 字': DYN({ 'sh.hz': -15, 'shO.hz': -15, 'gird.elev': -6, 'girdO.elev': -6, 'gird.prot': -8, 'girdO.prot': -8 }, { posture: 'prone', base: { 'sh.abd': 135, 'shO.abd': 135, 'sh.er': 60, 'shO.er': 60 },
      c: '手臂斜上举成 Y 字、拇指朝上，抬离床面并把肩胛往下、往后收', i: '保持', frame: 'upper', view: V.proTop, bilateral: true }),
  },
  rhomboids: {
    '手背离腰': DYN({ 'sh.flex': -38, 'gird.prot': -10, 'gird.elev': 2 }, { posture: 'prone', base: { 'sh.flex': -15, 'sh.er': -75, 'el.flex': 100 },
      c: '手背放在下背部，把手抬离下背，同时把肩胛往脊柱方向夹', i: '保持', frame: 'upper', view: V.proTop }),
    '拉伸确认': STR({ 'sh.flex': 90, 'shO.flex': 90, 'sh.hz': 30, 'shO.hz': 30, 'gird.prot': 12, 'girdO.prot': 12, 'trunk.flex': 20, 'neck.flex': 20 }, { c: '双手前伸相扣，含胸拱上背，肩胛向外滑开', frame: 'upper', view: V.rb, bilateral: true }),
  },
  lats: {
    '抗阻下拉/后伸': ISO({ 'sh.flex': -30, 'gird.prot': -5 }, { posture: 'prone', base: { 'sh.er': -60 }, c: '手臂贴身、掌心朝上，向后上抬并向身体夹紧', i: '他人在前臂给阻力', force: [{ at: 'forearm', dir: [0, 0, 1] }], frame: 'upper', view: V.proSide }),
    '站姿下压': ISO({ 'sh.abd': -12 }, { base: { 'sh.abd': 65 }, c: '手臂侧举', i: '用力向下压桌面或墙，保持', force: [{ at: 'forearm', dir: [0, 1, 0] }], frame: 'upper', view: V.rb }),
    '拉伸确认': STR({ 'sh.flex': 175, 'sh.er': 20, 'trunk.lat': -25, 'trunk.flex': 5 }, { c: '手臂上举，向对侧侧屈', frame: 'upper', view: V.rb }),
  },
  iliocostalis: {
    '俯卧抬上身': ERECTOR_PRONE,
    '站姿侧屈回正': { dur: 5, keys: [[0, {}], [0.4, { 'trunk.lat': -25 }], [0.5, { 'trunk.lat': -25 }], [1, {}]],
      phases: [[0, 0.4, 'ecc', '向对侧侧屈：测试侧竖脊肌离心控制'], [0.4, 0.5, 'iso', '停顿'], [0.5, 1, 'con', '回到直立：测试侧竖脊肌收缩']], frame: 'trunk', view: V.back },
    '拉伸确认': STR({ 'trunk.flex': 35, 'trunk.lat': -15, 'neck.flex': 20 }, { posture: 'sit', c: '坐位含胸弯腰，并向对侧侧屈', frame: 'trunk', view: V.rb }),
  },
  longissimus: {
    '俯卧抬上身': ERECTOR_PRONE,
    '拉伸确认': STR({ 'trunk.flex': 38, 'trunk.lat': -10, 'neck.flex': 20 }, { posture: 'sit', c: '含胸弯腰；颈部：低头 + 向对侧侧屈', frame: 'trunk', view: V.rb }),
  },
  spinalis: {
    '俯卧抬上身': ERECTOR_PRONE,
    '拉伸确认': STR({ 'trunk.flex': 40, 'neck.flex': 22 }, { posture: 'sit', c: '含胸弯腰', frame: 'trunk', view: V.rb, bilateral: true }),
  },
  multifidus: {
    '俯卧多裂肌激活': PULSE({ posture: 'prone', dur: 5, c: '想象要抬腿但不真的抬', i: '腰椎旁的多裂肌轻轻鼓起，保持', frame: 'trunk', view: V.proTop }),
    '鸟狗式': { posture: 'quad', dur: 6, keys: [[0, {}], [0.38, { 'hip.flex': -78, 'kn.flex': -88, 'shO.flex': 82 }], [0.62, { 'hip.flex': -78, 'kn.flex': -88, 'shO.flex': 82 }], [1, {}]],
      phases: [[0, 0.38, 'con', '对侧手、同侧脚同时伸直'], [0.38, 0.62, 'iso', '保持骨盆不晃：多裂肌稳定腰椎'], [0.62, 1, 'ecc', '慢慢收回']], frame: 'body', view: V.quadSide },
    '拉伸确认': STR({ 'hip.flex': 70, 'hipO.flex': 70, 'kn.flex': 30, 'knO.flex': 30, 'trunk.flex': 12 }, { posture: 'supineKB', c: '仰卧抱膝团身', frame: 'trunk', view: V.supSide, bilateral: true }),
  },
};

// 深层肌肉：播放时把其他肌肉淡化，才看得见目标
const DEEP = new Set(['lat_pterygoid', 'med_pterygoid', 'deep_neck_flexors', 'splenius_colli', 'deep_neck_ext', 'suboccipital', 'scalene_ant', 'scalene_mid', 'scalene_post',
  'pec_minor', 'subclavius', 'intercostals', 'diaphragm', 'transversus_abd', 'int_oblique', 'ql', 'rhomboids', 'multifidus', 'iliocostalis', 'longissimus', 'spinalis', 'levator_scap']);
export function buildTestAnims(MUSCLES) {
  const out = {};
  for (const e of MUSCLES) {
    const defs = A[e.id]; if (!defs) continue;
    for (const [name, d] of Object.entries(defs)) {
      out[e.id + '|' + name] = { ...d, name: `${e.zh} · ${name}`, primary: e.bases, secondary: [], test: true, fade: DEEP.has(e.id) };
    }
  }
  return out;
}
export const TEST_ANIM_DEFS = A;
