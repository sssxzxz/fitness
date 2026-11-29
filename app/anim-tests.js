// 头颈、躯干确认动作的 3D 动画（第一版）
// 关节自由度（角度，单位：度；默认测右侧，测左侧时自动镜像）：
//   trunk / neck / head：flex 前屈+（thor.flex 只弯胸椎） · lat 向测试侧侧屈+ · rot 向测试侧旋转+
//   jaw：open 张口+ · fwd 前伸（米）· shift 向测试侧平移（米）
//   gird（肩带）：elev 上提+ · prot 前伸+；sh（肩）：flex 前屈 · abd 外展 · er 外旋 · hz 水平内收
//   el：flex；fa：pro 前臂旋前+（0 = 解剖位掌心朝前）；wr：flex 屈腕+ · dev 桡偏+
//   hip：flex abd er；kn：flex · ir 小腿内旋+；an：df 背屈+ · inv 内翻+；pelvis：tilt 测试侧骨盆上提+
//   root.pitch：整体绕左右轴转（仰卧时负值 = 头端放低，臀桥用）
//   后缀 O = 对侧，如 shO.flex
// 姿势 posture：stand 站 · sit 坐 · supine 仰卧 · supineKB 仰卧屈膝 · prone 俯卧 · quad 四点跪 · side 侧卧（测试侧贴地）· sideU 侧卧（测试侧在上）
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
    '侧桥': ISO({ 'root.y': 0.07, 'root.tilt': 4.9, 'trunk.lat': 12.6 }, { posture: 'side', base: { 'root.tilt': 7.4, 'sh.abd': 90, 'el.flex': 90, 'trunk.lat': -12.6 }, c: '侧卧，前臂撑地，把骨盆抬离地面，身体成一直线', i: '保持：贴地一侧的腰方肌和腹斜肌发力', e: '慢慢放下骨盆', frame: 'body', view: [0, 0.35, 1] }),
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


// ═════════ 上肢、下肢、骨盆 ═════════
const ARMF = { 'sh.flex': 80 };                       // 手臂向前伸直（掌心朝上）
const ARMF_PRO = { 'sh.flex': 80, 'fa.pro': 150 };    // 手臂向前伸直、掌心朝下
const SIT_EL = { 'el.flex': 90 };
const STAND1 = { 'hipO.flex': 40, 'knO.flex': 80 };   // 单腿站（对侧抬起）
const LUNGE = { 'hip.flex': -12, 'hipO.flex': 30, 'knO.flex': 40, 'anO.df': 18, 'root.y': -0.04, 'trunk.flex': 8, 'sh.flex': 75, 'shO.flex': 75 };
const RAISE = (o = {}) => ({ dur: 4, keys: [[0, {}], [0.35, { 'root.y': 0.075, 'an.df': -38, ...(o.both ? { 'anO.df': -38 } : {}), ...(o.inv ? { 'an.inv': o.inv, 'anO.inv': o.inv } : {}) }], [0.5, { 'root.y': 0.075, 'an.df': -38, ...(o.both ? { 'anO.df': -38 } : {}), ...(o.inv ? { 'an.inv': o.inv, 'anO.inv': o.inv } : {}) }], [1, {}]],
  phases: [[0, 0.35, 'con', o.c || '踮脚到最高'], [0.35, 0.5, 'iso', o.i || '顶端停一下'], [0.5, 1, 'ecc', o.e || '慢慢放下，再重复，数次数']], frame: 'lower', view: o.view || V.rb, ...o });
const PULSE_HAND = (c, i, o = {}) => PULSE({ base: { 'el.flex': 90, ...(o.base || {}) }, c, i, frame: 'forearm', view: [-0.8, 0.5, 0.6], ...o });
const SLR = er => STR({ 'hip.flex': 70, 'hip.er': er }, { posture: 'supine', c: '仰卧，膝伸直，用毛巾把腿慢慢抬高', i: '保持 20–30 秒：大腿后侧被拉长（黄色）', frame: 'legs', view: V.supSide });

const L = {
  delt_ant: {
    '抗阻前举': ISO({ 'sh.flex': 90 }, { posture: 'sit', c: '手臂伸直向前举到与肩同高，拇指朝上', i: '他人在前臂向下压，保持', force: [{ at: 'forearm', dir: [0, -1, 0] }], frame: 'shoulder', view: V.rf }),
    '拉伸确认': STR({ 'sh.flex': -35, 'shO.flex': -35, 'sh.er': 20, 'shO.er': 20, 'gird.prot': -6, 'girdO.prot': -6 }, { c: '双手在背后相扣，伸直手臂向后上抬', frame: 'upper', view: V.rf, bilateral: true }),
  },
  delt_mid: {
    '抗阻侧举': ISO({ 'sh.abd': 90, 'el.flex': 90 }, { c: '手臂侧抬到 90°、屈肘 90°', i: '他人在肘外侧向下压，保持', force: [{ at: 'arm', dir: [0, -1, 0] }], frame: 'shoulder', view: V.front }),
    '拉伸确认': STR({ 'sh.flex': -15, 'sh.abd': -20, 'sh.er': -50, 'el.flex': 70 }, { c: '手臂放到背后，向对侧拉（背后内收）', frame: 'shoulder', view: V.rb }),
  },
  delt_post: {
    '俯卧水平外展': ISO({ 'sh.abd': 88, 'el.flex': 90 }, { posture: 'prone', start: { 'sh.flex': 85, 'el.flex': 90 }, c: '手臂垂在床边、屈肘 90°，把上臂向天花板方向抬到与身体平', i: '他人在肘上方向下压，保持', force: [{ at: 'arm', dir: [0, 0, 1] }], frame: 'shoulder', view: V.proSide }),
    '拉伸确认': STR({ 'sh.flex': 90, 'sh.hz': 40 }, { c: '交叉臂拉伸：手臂横过胸前，另一手拉向胸口', frame: 'shoulder', view: V.front }),
  },
  supraspinatus: {
    '空罐试验': ISO({ 'sh.abd': 88, 'shO.abd': 88, 'sh.hz': 30, 'shO.hz': 30, 'sh.er': -90, 'shO.er': -90 }, { c: '双臂在身体前斜 30° 方向抬到 90°，拇指朝下', i: '他人在双前臂向下压，比较两侧', force: [{ at: 'forearm', dir: [0, -1, 0] }, { at: 'forearmO', dir: [0, -1, 0] }], frame: 'upper', view: V.front, bilateral: true }),
    '疼痛弧观察': { dur: 7, keys: [[0, {}], [0.45, { 'sh.abd': 170, 'sh.er': 45 }], [0.55, { 'sh.abd': 170, 'sh.er': 45 }], [1, {}]],
      phases: [[0, 0.2, 'con', '手臂从体侧慢慢侧抬'], [0.2, 0.36, 'con', '60°–120°：这一段疼痛、过了又减轻，提示肩峰下撞击'], [0.36, 0.55, 'con', '抬到头顶'], [0.55, 1, 'ecc', '慢慢放下，再留意中段']], frame: 'upper', view: V.front },
    '拉伸确认': STR({ 'sh.flex': -10, 'sh.er': -80, 'el.flex': 95, 'sh.hz': 10 }, { c: '手背贴在下背部，另一手把手肘轻轻向前拉', frame: 'shoulder', view: V.rf }),
  },
  infraspinatus: {
    '抗阻外旋': ISO({ 'el.flex': 90, 'sh.er': 35 }, { start: { 'el.flex': 90 }, c: '上臂贴身、屈肘 90°，前臂向外转', i: '他人在前臂外侧向内给阻力，保持', force: [{ at: 'forearm', dir: [1, 0, 0] }], frame: 'upper', view: [-0.25, 0.55, 1] }),
    '拉伸确认': STR({ 'sh.er': -55 }, { posture: 'side', base: { 'sh.flex': 90, 'el.flex': 90, 'sh.er': -90 }, c: '睡姿拉伸：侧卧压在测试侧，上臂与身体成 90°、屈肘 90°', i: '另一手把前臂向床面压（内旋），保持', frame: 'shoulder', view: [0, 0.6, 1] }),
  },
  subscapularis: {
    '离背试验': ISO({ 'sh.er': -22 }, { base: { 'sh.flex': -15, 'sh.er': -78, 'el.flex': 100 }, c: '手背放在下背部，把手抬离背部', i: '他人在手掌给轻阻力，保持', force: [{ at: 'hand', dir: [0, 0, 1] }], frame: 'shoulder', view: [-0.6, 0.2, -1] }),
    '压腹试验': PULSE({ base: { 'el.flex': 95, 'sh.er': -62, 'sh.flex': 18 }, c: '手掌放在肚子上，手肘保持在身体前方', i: '用力把手掌压向肚子，手肘不要往后掉', frame: 'shoulder', view: V.rf }),
    '拉伸确认': STR({ 'el.flex': 90, 'sh.er': 60 }, { start: { 'el.flex': 90 }, c: '门框外旋拉伸：上臂贴身、屈肘 90°，前臂抵住门框，身体转开', frame: 'shoulder', view: [-0.3, 0.7, 1] }),
  },
  teres_major: {
    '抗阻后伸内收': ISO({ 'sh.flex': -20 }, { posture: 'prone', base: { 'sh.flex': -15, 'sh.er': -75, 'el.flex': 100 }, c: '手背放在腰后，把手肘向上抬', i: '他人在手肘向下、向外压，保持', force: [{ at: 'arm', dir: [-0.5, 0, 1] }], frame: 'upper', view: V.proTop }),
    '拉伸确认': STR({ 'sh.flex': 175, 'sh.er': 40, 'trunk.lat': -20 }, { c: '手臂上举过头并外旋，向对侧侧屈', frame: 'upper', view: V.rb }),
  },
  biceps: {
    '抗阻屈肘旋后': ISO({ 'el.flex': 95, 'fa.pro': -15 }, { posture: 'sit', start: SIT_EL, c: '掌心朝上、屈肘 90°，试图把掌心再往外转', i: '他人向下压前臂，保持', force: [{ at: 'forearm', dir: [0, -1, 0] }], frame: 'arm', view: V.rf }),
    'Speed 试验（长头腱）': ISO({ 'sh.flex': 75 }, { c: '手臂伸直、掌心朝上，向前抬到 60°–90°', i: '他人在前臂向下压，留意肩前方是否痛', force: [{ at: 'forearm', dir: [0, -1, 0] }], frame: 'shoulder', view: V.rf }),
    '拉伸确认': STR({ 'sh.flex': -40, 'sh.abd': 20, 'fa.pro': 90 }, { c: '手臂伸直放在身后墙上，掌心朝下，身体慢慢转开', frame: 'shoulder', view: V.rf }),
  },
  brachialis: {
    '掌心朝下抗阻屈肘': ISO({ 'el.flex': 95, 'fa.pro': 150 }, { posture: 'sit', start: { 'el.flex': 90, 'fa.pro': 150 }, c: '掌心朝下屈肘 90°', i: '他人向下压前臂，保持', force: [{ at: 'forearm', dir: [0, -1, 0] }], frame: 'arm', view: V.rf }),
    '拉伸确认': STR({ 'el.flex': -6 }, { c: '把肘完全伸直，轻轻再往后压', frame: 'arm', view: V.right }),
  },
  coracobrachialis: {
    '抗阻前屈内收': ISO({ 'sh.flex': 60, 'sh.hz': 20, 'el.flex': 140 }, { c: '屈肘到底、掌心朝上，手臂向前并向内抬', i: '他人在肘部向外下方推，保持', force: [{ at: 'arm', dir: [-1, -0.5, 0] }], frame: 'shoulder', view: V.rf }),
    '拉伸确认': STR({ 'sh.flex': -30, 'sh.abd': 40, 'sh.er': 30 }, { c: '手臂向后伸展并外展', frame: 'shoulder', view: V.rf }),
  },
  triceps: {
    '抗阻伸肘': ISO({ 'el.flex': 82 }, { posture: 'sit', start: SIT_EL, c: '屈肘 90°，向下伸肘', i: '他人向上托住前臂给阻力，保持', force: [{ at: 'forearm', dir: [0, 1, 0] }], frame: 'arm', view: V.right }),
    '举手过头伸肘（长头）': ISO({ 'sh.flex': 170, 'el.flex': 100 }, { start: { 'sh.flex': 170, 'el.flex': 135 }, c: '手臂举过头，屈肘让手落到颈后，再向上伸肘', i: '他人在前臂给阻力，保持', force: [{ at: 'forearm', dir: [0, -1, 0] }], frame: 'upper', view: V.rb }),
    '拉伸确认': STR({ 'sh.flex': 175, 'el.flex': 150 }, { c: '手臂举过头、屈肘让手落到背后，另一手把肘向后下方推', frame: 'upper', view: V.rb }),
  },
  brachioradialis: {
    '拇指朝上抗阻屈肘': ISO({ 'el.flex': 95, 'fa.pro': 80 }, { posture: 'sit', start: { 'el.flex': 90, 'fa.pro': 80 }, c: '拇指朝上、屈肘 90°', i: '他人向下压前臂，保持', force: [{ at: 'forearm', dir: [0, -1, 0] }], frame: 'arm', view: V.rf }),
    '拉伸确认': STR({ ...ARMF_PRO, 'wr.flex': 60 }, { c: '肘伸直、掌心朝下，把手腕向下屈', frame: 'forearm', view: V.rf }),
  },
  pronator_teres: {
    '抗阻旋前': ISO({ 'el.flex': 90, 'fa.pro': 45 }, { posture: 'sit', start: SIT_EL, c: '屈肘 90°、掌心朝上，用力把掌心转向下', i: '他人握住你的手对抗，保持', frame: 'forearm', view: [-0.6, 0.6, 1] }),
    '拉伸确认': STR({ ...ARMF, 'fa.pro': -25 }, { c: '肘伸直、掌心朝上，把前臂继续往外转（旋后）', frame: 'forearm', view: V.rf }),
  },
  supinator: {
    '伸肘抗阻旋后': ISO({ ...ARMF, 'fa.pro': 100 }, { start: ARMF_PRO, c: '肘伸直、掌心朝下，把掌心转向上', i: '他人握住手对抗，保持', frame: 'forearm', view: [-0.6, 0.6, 1] }),
    '拉伸确认': STR({ ...ARMF, 'fa.pro': 165 }, { c: '肘伸直，把前臂旋前到底', frame: 'forearm', view: V.rf }),
  },
  wrist_flexors: {
    '高尔夫球肘试验': ISO({ ...ARMF, 'wr.flex': 35 }, { start: ARMF, c: '肘伸直、掌心朝上，用力屈腕', i: '他人压住手掌对抗，留意肘内侧是否痛', force: [{ at: 'hand', dir: [0, -1, 0] }], frame: 'forearm', view: V.rf }),
    '拉伸确认': STR({ ...ARMF, 'wr.flex': -65 }, { c: '肘伸直、掌心朝前，另一手把手指和手掌向后扳', frame: 'forearm', view: V.rf }),
  },
  finger_flexors: {
    '分离屈指': PULSE_HAND('其他手指按住伸直，只弯一根手指的中间关节（指浅屈肌）', '再固定中间关节，只弯指尖关节（指深屈肌）', {}),
    '拉伸确认': STR({ ...ARMF, 'wr.flex': -65 }, { c: '肘伸直、掌心朝前，把手指和手腕一起向后扳', frame: 'forearm', view: V.rf }),
  },
  wrist_extensors: {
    '网球肘试验（Cozen）': ISO({ ...ARMF_PRO, 'wr.flex': -35 }, { start: ARMF_PRO, c: '肘伸直、掌心朝下、握拳，用力伸腕', i: '他人压住手背对抗，留意肘外侧是否痛', force: [{ at: 'hand', dir: [0, -1, 0] }], frame: 'forearm', view: V.rf }),
    '中指抗阻伸直（Maudsley）': PULSE({ base: ARMF_PRO, c: '手臂伸直、掌心朝下、手指伸直', i: '他人向下压中指，你保持中指伸直', force: [{ at: 'hand', dir: [0, -1, 0] }], frame: 'forearm', view: V.rf }),
    '拉伸确认': STR({ ...ARMF_PRO, 'wr.flex': 70, 'wr.dev': -15 }, { c: '肘伸直、掌心朝下，把手背向下压，略向小指侧偏', frame: 'forearm', view: V.rf }),
  },
  finger_extensors: {
    '抗阻伸指': PULSE_HAND('手掌朝下放平，把手指一根根抬起', '他人在指背给阻力，保持', { base: { 'el.flex': 90, 'fa.pro': 150 }, force: [{ at: 'hand', dir: [0, -1, 0] }] }),
    '拉伸确认': STR({ ...ARMF_PRO, 'wr.flex': 70 }, { c: '握拳，再把手腕向下屈', frame: 'forearm', view: V.rf }),
  },
  apl_epb: {
    '握拳尺偏试验（Finkelstein / Eichhoff）': { dur: 5, base: { 'sh.flex': 50, 'el.flex': 30, 'fa.pro': 80 }, keys: [[0, {}], [0.38, { 'wr.dev': -30 }], [0.62, { 'wr.dev': -30 }], [1, {}]],
      phases: [[0, 0.38, 'str', '拇指握在拳头里，把手腕向小指侧弯'], [0.38, 0.62, 'str', '手腕拇指侧尖锐疼痛、明显重于对侧 → 提示腱鞘炎'], [0.62, 1, 'rel', '回正']], frame: 'forearm', view: V.front },
    '抗阻伸拇': PULSE_HAND('拇指向外上方张开', '他人向内压拇指，保持', { base: { 'el.flex': 90, 'fa.pro': 80 } }),
    '拉伸确认': STR({ 'wr.dev': -18 }, { base: { 'sh.flex': 50, 'el.flex': 30, 'fa.pro': 80 }, c: '拇指收进拳头，轻轻向小指侧弯（不痛的范围）', frame: 'forearm', view: V.front }),
  },
  thenar: {
    '抗阻对掌': PULSE_HAND('拇指尖和小指尖捏成「O」形', '他人试图把两指拉开，保持', {}),
    '夹纸试验（Froment 征）': PULSE_HAND('拇指与示指侧面夹住一张纸', '他人往外抽纸，观察拇指末节是否弯曲代偿', { base: { 'el.flex': 90, 'fa.pro': 80 } }),
  },

  gmax: {
    '俯卧屈膝伸髋': ISO({ 'hip.flex': -14 }, { posture: 'prone', base: { 'kn.flex': 90 }, c: '俯卧屈膝 90°，把大腿抬离床面', i: '他人在大腿后面向下压，保持', force: [{ at: 'thigh', dir: [0, 0, 1] }], frame: 'lower', view: V.proSide }),
    '单腿臀桥': { posture: 'supineKB', dur: 5, keys: [[0, { 'knO.flex': -110 }], [0.35, { 'root.y': 0.2, 'root.pitch': -22, 'hip.flex': -45, 'kn.flex': -15, 'hipO.flex': -45, 'knO.flex': -110 }], [0.6, { 'root.y': 0.2, 'root.pitch': -22, 'hip.flex': -45, 'kn.flex': -15, 'hipO.flex': -45, 'knO.flex': -110 }], [1, { 'knO.flex': -110 }]],
      phases: [[0, 0.35, 'con', '对侧腿伸直抬起，测试侧脚跟发力把骨盆抬高'], [0.35, 0.6, 'iso', '保持 5 秒，骨盆不下沉、不转动'], [0.6, 1, 'ecc', '慢慢放下']], frame: 'lower', view: V.supSide },
    '拉伸确认': STR({ 'hip.flex': 70, 'hip.abd': -15, 'kn.flex': 20 }, { posture: 'supineKB', c: '仰卧抱膝，把膝盖拉向对侧肩膀', frame: 'lower', view: V.supSide }),
  },
  gmed: {
    '侧卧抗阻外展': ISO({ 'hip.abd': 30, 'hip.flex': -6, 'hip.er': -5 }, { posture: 'sideU', c: '侧卧，上方腿伸直、略向后、脚尖略朝下，向上抬', i: '他人在脚踝上方向下压，保持', force: [{ at: 'shin', dir: [1, 0, 0] }], frame: 'legs', view: [0, 0.4, 1] }),
    '单腿站立（Trendelenburg）': ISO(STAND1, { c: '抬起对侧腿，用测试侧单腿站立', i: '保持 30 秒：臀中肌弱时，抬腿侧骨盆会下沉', e: '放下', frame: 'lower', view: V.back }),
    '拉伸确认': STR({ 'hip.abd': -15, 'hip.flex': -8, 'trunk.lat': -10, 'hipO.flex': 5 }, { c: '站立交叉腿，测试侧腿在后，髋向测试侧推出', frame: 'lower', view: V.back }),
  },
  gmin: {
    '侧卧外展+内旋': ISO({ 'hip.abd': 28, 'hip.flex': 10, 'hip.er': -25 }, { posture: 'sideU', c: '侧卧，上方腿略向前、脚尖向内转，向上抬', i: '他人在脚踝上方向下压，保持', force: [{ at: 'shin', dir: [1, 0, 0] }], frame: 'legs', view: [0, 0.4, 1] }),
    '拉伸确认': STR({ 'hip.flex': 50, 'hip.er': 40, 'hip.abd': 25, 'hipO.flex': 45 }, { posture: 'supineKB', c: '仰卧，测试侧脚踝放在对侧膝上，把对侧膝拉向胸口', frame: 'lower', view: V.supTop }),
  },
  tfl: {
    '抗阻屈髋外展内旋': ISO({ 'hip.flex': 30, 'hip.abd': 20, 'hip.er': -20 }, { posture: 'supine', c: '仰卧，腿伸直略抬起、向外展、脚尖向内', i: '他人在小腿外侧向内下方压，保持', force: [{ at: 'shin', dir: [0.6, 0, -1] }], frame: 'legs', view: V.supTop }),
    'Ober 试验（紧张度）': { posture: 'sideU', dur: 6, keys: [[0, { 'kn.flex': 90 }], [0.3, { 'hip.abd': 30, 'hip.flex': -10, 'kn.flex': 90 }], [0.45, { 'hip.abd': 30, 'hip.flex': -10, 'kn.flex': 90 }], [0.75, { 'hip.abd': -6, 'hip.flex': -10, 'kn.flex': 90 }], [1, { 'kn.flex': 90 }]],
      phases: [[0, 0.45, 'rel', '他人托住上方腿，屈膝 90°，把大腿向后伸、向外展'], [0.45, 0.75, 'str', '放手让大腿自然落下：落不到水平线以下 → 阔筋膜张肌 / 髂胫束偏紧'], [0.75, 1, 'rel', '放松']], frame: 'legs', view: [0, 0.4, 1] },
    '拉伸确认': STR({ 'hip.abd': -15, 'hip.flex': -15, 'trunk.lat': -15 }, { c: '站立交叉腿，测试侧腿在后，髋向外推，上身向对侧侧屈', frame: 'lower', view: V.back }),
  },
  piriformis: {
    '坐姿抗阻外旋': ISO({ 'hip.er': 30 }, { posture: 'sit', c: '坐在床边，把脚往内侧摆（髋外旋）', i: '他人在脚踝内侧向外给阻力，保持', force: [{ at: 'shin', dir: [-1, 0, 0] }], frame: 'legs', view: V.front }),
    'FAIR 试验': { posture: 'sideU', dur: 5.5, keys: [[0, { 'hip.flex': 60, 'kn.flex': 90 }], [0.38, { 'hip.flex': 60, 'kn.flex': 90, 'hip.abd': -22, 'hip.er': -20 }], [0.65, { 'hip.flex': 60, 'kn.flex': 90, 'hip.abd': -22, 'hip.er': -20 }], [1, { 'hip.flex': 60, 'kn.flex': 90 }]],
      phases: [[0, 0.38, 'str', '侧卧，测试侧在上，屈髋 60°、屈膝，膝盖向床面落（屈曲—内收—内旋）'], [0.38, 0.65, 'str', '保持：臀部深处痛或向大腿后侧放射 → 提示梨状肌'], [0.65, 1, 'rel', '回位']], frame: 'legs', view: [0, 0.5, 1] },
    '拉伸确认': STR({ 'hip.flex': 50, 'hip.er': 45, 'hip.abd': 25, 'hipO.flex': 45 }, { posture: 'supineKB', c: '仰卧 4 字：测试侧脚踝放在对侧膝上，把对侧大腿拉向胸口', frame: 'lower', view: V.supTop }),
  },
  iliopsoas: {
    '坐姿高位屈髋': ISO({ 'hip.flex': 22 }, { posture: 'sit', c: '坐在床边，把膝盖抬离床面（屈髋超过 90°）', i: '他人在大腿上向下压，保持', force: [{ at: 'thigh', dir: [0, -1, 0] }], frame: 'legs', view: V.sitSide }),
    'Thomas 试验（紧张度）': { posture: 'supine', dur: 5, keys: [[0, {}], [0.4, { 'hipO.flex': 120, 'knO.flex': 130, 'hip.flex': -12, 'kn.flex': 75 }], [1, { 'hipO.flex': 120, 'knO.flex': 130, 'hip.flex': -12, 'kn.flex': 75 }]],
      phases: [[0, 0.4, 'rel', '仰卧在床边，抱紧对侧膝盖，测试侧腿自然垂下'], [0.4, 1, 'str', '垂下的大腿翘离床面 → 髂腰肌偏紧（此处演示正常：大腿贴床）']], frame: 'lower', view: V.supSide },
    '拉伸确认': STR({ 'hip.flex': -15, 'trunk.flex': -5 }, { base: { 'root.y': -0.38, 'hipO.flex': 90, 'knO.flex': 90, 'kn.flex': 95, 'hip.flex': -5, 'an.df': -40 }, c: '半跪，后膝着地：夹臀、骨盆后倾，身体略前移', frame: 'lower', view: V.right }),
  },
  pelvic_floor: {
    '盆底收缩确认': PULSE({ posture: 'supineKB', dur: 6, c: '想象憋住尿和忍住排气，把会阴部向上、向内提起', i: '保持 5–10 秒，正常呼吸，不憋气、不夹臀', e: '完全放松 10 秒', frame: 'lower', view: [-0.6, 0.6, 0.8], bilateral: true }),
    '咳嗽观察': PULSE({ c: '用力咳嗽或原地跳', i: '盆底应同步收紧，不漏尿', frame: 'lower', view: V.rf, bilateral: true }),
    '拉伸确认': STR({}, { base: { 'root.y': -0.42, 'hip.flex': 105, 'hipO.flex': 105, 'kn.flex': 120, 'knO.flex': 120, 'an.df': 30, 'anO.df': 30, 'hip.abd': 15, 'hipO.abd': 15, 'trunk.flex': 20, 'sh.flex': 70, 'shO.flex': 70 },
      c: '深蹲扶住支撑物', i: '吸气时让会阴部放松下沉（盆底被拉长）', frame: 'lower', view: V.rf, bilateral: true }),
  },
  rectus_femoris: {
    '抗阻伸膝+屈髋': ISO({ 'kn.flex': -85, 'hip.flex': 10 }, { posture: 'sit', c: '坐在床边，把小腿伸直并把大腿略抬起', i: '他人在小腿前面向下压，保持', force: [{ at: 'shin', dir: [0, -1, 0] }], frame: 'legs', view: V.sitSide }),
    'Thomas 试验': { posture: 'supine', dur: 5, keys: [[0, {}], [0.4, { 'hipO.flex': 120, 'knO.flex': 130, 'hip.flex': -12, 'kn.flex': 45 }], [1, { 'hipO.flex': 120, 'knO.flex': 130, 'hip.flex': -12, 'kn.flex': 45 }]],
      phases: [[0, 0.4, 'rel', '同 Thomas 姿势：抱紧对侧膝盖'], [0.4, 1, 'str', '垂下的小腿伸直前翘、屈不到 90° → 股直肌偏紧（此处演示偏紧）']], frame: 'lower', view: V.supSide },
    '拉伸确认': STR({ 'kn.flex': 140, 'hip.flex': -10 }, { c: '站立，把脚跟拉向臀部，夹臀、骨盆后倾', frame: 'lower', view: V.right }),
  },
  quads_vasti: {
    '抗阻伸膝': ISO({ 'kn.flex': -80 }, { posture: 'sit', c: '坐在床边，从屈膝 90° 开始伸膝', i: '他人在小腿前面向下压；接近伸直时再测一次', force: [{ at: 'shin', dir: [0, -1, 0] }], frame: 'legs', view: V.sitSide }),
    '单腿下台阶': DYN({ 'root.y': -0.09, 'hip.flex': 35, 'kn.flex': 60, 'an.df': 25, 'trunk.flex': 10, 'hipO.flex': 15, 'knO.flex': 5 }, { c: '单脚站在台阶边，慢慢屈膝让另一只脚跟轻触地面', i: '膝盖对准第二脚趾，不内扣', e: '站回来', frame: 'lower', view: V.rf }),
    '拉伸确认': STR({ 'kn.flex': 140 }, { posture: 'prone', c: '俯卧，把脚跟拉向臀部', frame: 'lower', view: V.proSide }),
  },
  sartorius: {
    '抗阻盘腿': ISO({ 'hip.flex': 10, 'hip.abd': 25, 'hip.er': 40, 'kn.flex': 20 }, { posture: 'sit', c: '坐姿，把测试侧脚跟往对侧膝盖方向滑（4 字）', i: '他人一手推膝外侧、一手推脚踝内侧，保持', force: [{ at: 'thigh', dir: [1, 0, 0] }, { at: 'shin', dir: [-1, 0, 0] }], frame: 'legs', view: V.front }),
    '拉伸确认': STR({ 'kn.flex': 130, 'hip.flex': -15, 'hip.abd': -10 }, { posture: 'sideU', c: '侧卧股四头肌拉伸，大腿略向后伸并内收', frame: 'legs', view: [0, 0.4, 1] }),
  },
  adductors: {
    '仰卧夹球（挤压试验）': PULSE({ posture: 'supineKB', base: { 'hip.abd': -4, 'hipO.abd': -4 }, c: '仰卧屈膝，双膝间夹球', i: '用最大力夹紧 5 秒，留意腹股沟或大腿内侧是否痛', frame: 'lower', view: V.supTop, bilateral: true }),
    '侧卧抗阻内收': ISO({ 'hip.abd': -20 }, { posture: 'side', base: { 'hipO.flex': 60, 'knO.flex': 80 }, c: '侧卧，测试侧在下，下方腿伸直向上抬', i: '他人在膝内侧向下压，保持', force: [{ at: 'thigh', dir: [-1, 0, 0] }], frame: 'legs', view: [0, 0.4, 1] }),
    '拉伸确认': STR({ 'hip.abd': 35, 'hipO.abd': 35, 'hip.er': 45, 'hipO.er': 45, 'kn.flex': 30, 'knO.flex': 30 }, { posture: 'sit', c: '蝴蝶式：脚掌相对，膝盖向下压', frame: 'legs', view: V.front, bilateral: true }),
  },
  hams_lat: {
    '俯卧屈膝（脚尖朝外）': ISO({ 'kn.flex': 60, 'kn.ir': -15 }, { posture: 'prone', c: '俯卧，屈膝约 60°，脚尖朝外（小腿外旋）', i: '他人在脚跟后面向下压，保持', force: [{ at: 'heel', dir: [0, -0.5, 1] }], frame: 'legs', view: V.proSide }),
    '拉伸确认': SLR(-10),
  },
  hams_med: {
    '俯卧屈膝（脚尖朝内）': ISO({ 'kn.flex': 60, 'kn.ir': 15 }, { posture: 'prone', c: '俯卧，屈膝约 60°，脚尖朝内（小腿内旋）', i: '他人在脚跟后面向下压，保持', force: [{ at: 'heel', dir: [0, -0.5, 1] }], frame: 'legs', view: V.proSide }),
    '拉伸确认': SLR(10),
  },
  gastrocnemius: {
    '直膝单腿提踵': RAISE({ base: STAND1, c: '单腿站立，膝伸直，踮脚到最高' }),
    '拉伸确认': STR({ 'an.df': 18 }, { base: LUNGE, c: '面墙弓步，后腿伸直、脚跟着地，身体前倾', frame: 'lower', view: V.right }),
  },
  soleus: {
    '屈膝单腿提踵': RAISE({ base: { ...STAND1, 'hip.flex': 15, 'kn.flex': 30, 'an.df': 15, 'root.y': -0.03 }, c: '单腿站立，膝盖弯约 30°，踮脚到最高' }),
    '拉伸确认': STR({ 'an.df': 25, 'kn.flex': 25, 'hip.flex': 10 }, { base: { ...LUNGE, 'hip.flex': -2, 'root.y': -0.06 }, c: '面墙弓步，后腿屈膝、脚跟着地', frame: 'lower', view: V.right }),
  },
  tibialis_anterior: {
    '抗阻勾脚内翻': ISO({ 'an.df': 20, 'an.inv': 15 }, { posture: 'sit', c: '坐姿，脚向上勾并向内转', i: '他人在脚背内侧向下外方压，保持', force: [{ at: 'foot', dir: [-0.6, -1, 0] }], frame: 'foot', view: [-0.6, 0.4, 1] }),
    '脚跟走路': DYN({ 'an.df': 25, 'anO.df': 25, 'root.y': 0.02 }, { c: '抬起脚尖，只用脚跟站 / 走', i: '保持：脚尖抬不起、拍地 → 胫骨前肌无力', frame: 'lower', view: V.right, bilateral: true }),
    '拉伸确认': STR({ 'an.df': -45 }, { posture: 'sit', c: '脚背绷直（跪坐在脚背上的效果）', frame: 'foot', view: V.right }),
  },
  fibularis: {
    '抗阻外翻': ISO({ 'an.df': -15, 'an.inv': -20 }, { posture: 'sit', start: { 'an.df': -15 }, c: '坐姿，脚尖略向下，把脚底向外转', i: '他人在脚外侧向内给阻力，保持', force: [{ at: 'footLat', dir: [1, 0, 0] }], frame: 'foot', view: [-0.6, 0.4, 1] }),
    '单腿站立平衡': ISO(STAND1, { c: '赤脚单腿站立', i: '保持 30 秒，再闭眼尝试：明显摇晃 → 踝外侧稳定性不足', e: '放下', frame: 'lower', view: V.rf }),
    '拉伸确认': STR({ 'an.inv': 25, 'an.df': 15 }, { posture: 'sit', c: '把脚底向内转并勾脚', frame: 'foot', view: [-0.6, 0.4, 1] }),
  },
  tibialis_posterior: {
    '抗阻跖屈内翻': ISO({ 'an.df': -25, 'an.inv': 20 }, { posture: 'sit', c: '坐姿，脚尖向下并向内转', i: '他人在脚内侧缘向外给阻力，保持', force: [{ at: 'footMed', dir: [-1, 0, 0] }], frame: 'foot', view: [-0.3, 0.4, 1] }),
    '提踵看脚跟': RAISE({ both: true, inv: 8, c: '双脚同时踮脚到最高', i: '从后面看：正常时脚跟向内转、足弓升高', view: V.back, bilateral: true }),
    '拉伸确认': STR({ 'an.df': 18, 'an.inv': -8 }, { base: LUNGE, c: '面墙小腿拉伸，让后脚足弓略塌', frame: 'lower', view: V.right }),
  },
  popliteus: {
    '抗阻小腿内旋': ISO({ 'kn.ir': 20 }, { posture: 'sit', c: '坐在床边，屈膝 90°，把脚尖向内转（小腿内旋）', i: '他人在脚内侧对抗，保持', frame: 'legs', view: V.front }),
    '拉伸确认': STR({ 'kn.flex': -88, 'kn.ir': -15 }, { posture: 'sit', c: '膝伸直，小腿轻轻外旋（脚尖向外）', frame: 'legs', view: V.sitSide }),
  },
  toe_flexors: {
    '抗阻屈趾': PULSE({ posture: 'sit', c: '把大脚趾（再换其余脚趾）向下压', i: '他人在趾腹向上顶，保持', force: [{ at: 'toes', dir: [0, 1, 0] }], frame: 'foot', view: [-0.8, 0.2, 1] }),
    '拉伸确认': STR({ 'an.df': 20 }, { posture: 'sit', c: '把脚趾向上扳，同时勾脚', frame: 'foot', view: V.right }),
  },
  foot_intrinsic: {
    '短足练习确认': PULSE({ posture: 'sit', c: '脚平放，大脚趾根部和脚跟贴地，不卷脚趾', i: '把足弓向上提起，保持 5–10 秒', frame: 'foot', view: [-0.3, 0.5, 1] }),
    '脚趾分离（趾瑜伽）': PULSE({ posture: 'sit', c: '只抬起大脚趾、其余四趾压地', i: '再反过来：大脚趾压地、其余四趾抬起', frame: 'foot', view: [-0.3, 0.5, 1] }),
    '拉伸确认': STR({ 'an.df': 15 }, { posture: 'sit', c: '把脚趾向上扳，拉长足底', frame: 'foot', view: V.right }),
  },
};
Object.assign(A, L);

// ═════════ 手部小肌肉、面部、眼、舌 ═════════
const HAND = { 'el.flex': 90 }, HANDP = { 'el.flex': 90, 'fa.pro': 150 };
const FACE = (c, i) => PULSE({ c, i, frame: 'head', view: V.face, bilateral: true });
const S = {
  interossei: { '抗阻张指': PULSE({ posture: 'sit', base: HANDP, c: '手掌朝下，手指尽量张开', i: '他人在示指、小指外侧向内推，保持（手指关节没有单独动画，用颜色表示发力）', frame: 'forearm', view: [-0.5, 0.9, 0.5] }),
    '夹纸并指': PULSE({ posture: 'sit', base: HANDP, c: '手指伸直并拢夹纸', i: '他人往外抽纸，用力夹住', frame: 'forearm', view: [-0.5, 0.9, 0.5] }),
    '拉伸确认': STR({ 'sh.flex': 80, 'wr.flex': -50 }, { c: '手指张开、向手背方向扳', frame: 'forearm', view: V.rf }) },
  lumbricals: { '桌面手抗阻': PULSE({ posture: 'sit', base: HAND, c: '手指伸直，只弯掌指关节成「桌面手」', i: '他人在近节指骨向伸直方向推，保持', frame: 'forearm', view: [-0.8, 0.5, 0.6] }) },
  hypothenar: { '小指抗阻外展': PULSE({ posture: 'sit', base: HANDP, c: '小指向外张开', i: '他人在小指外侧向内推，保持', frame: 'forearm', view: [-0.5, 0.9, 0.5] }),
    '小指对掌': PULSE({ posture: 'sit', base: HAND, c: '小指尖与拇指尖相碰成「O」', i: '他人试图拉开，保持', frame: 'forearm', view: [-0.8, 0.5, 0.6] }) },
  fpl: { '抗阻屈拇指尖': PULSE({ posture: 'sit', base: HAND, c: '固定拇指近节，只弯拇指尖', i: '他人在指腹给阻力，保持', frame: 'forearm', view: [-0.8, 0.5, 0.6] }),
    '「OK」手势': PULSE({ posture: 'sit', base: { 'el.flex': 90, 'fa.pro': 60 }, c: '拇指尖和示指尖用力捏成圆圈', i: '观察末节是否保持弯曲', frame: 'forearm', view: [-0.8, 0.5, 0.6] }),
    '拉伸确认': STR({ 'sh.flex': 80, 'wr.flex': -60 }, { c: '肘伸直、手腕背伸，把拇指向手背方向扳', frame: 'forearm', view: V.rf }) },
  epl: { '拇指离桌试验': PULSE({ posture: 'sit', base: HANDP, c: '手掌平放，只把拇指向上抬离桌面', i: '保持，他人可轻压拇指背面', frame: 'forearm', view: [-0.5, 0.9, 0.5] }),
    '拉伸确认': STR({ 'sh.flex': 60, 'fa.pro': 80, 'wr.flex': 55 }, { c: '拇指收进拳头，屈腕', frame: 'forearm', view: V.rf }) },
  pronator_quadratus: { '屈肘到底抗阻旋前': ISO({ 'el.flex': 140, 'fa.pro': 45 }, { posture: 'sit', start: { 'el.flex': 140 }, c: '肘弯到最大、掌心朝上，把掌心转向下', i: '他人握住手腕对抗，保持', frame: 'forearm', view: [-0.6, 0.6, 1] }),
    '拉伸确认': STR({ 'el.flex': 90, 'fa.pro': -25 }, { posture: 'sit', c: '屈肘 90°，前臂旋后到底', frame: 'forearm', view: V.rf }) },
  orbicularis_oculi: { '用力闭眼抗阻': FACE('用力闭紧双眼', '他人轻轻向上推上眼睑，比较两侧'), '眨眼观察': FACE('自然眨眼', '观察两侧是否同步、完全闭合') },
  corrugator_procerus: { '皱眉确认': FACE('用力皱眉', '眉间竖纹、鼻根横纹两侧对称出现') },
  nasalis: { '张缩鼻孔': FACE('用力扩张鼻孔', '再压窄鼻孔，观察两侧是否对称') },
  orbicularis_oris: { '鼓腮漏气试验': FACE('紧闭嘴唇鼓起两腮', '他人轻按一侧脸颊，观察嘴角是否漏气'), '噘嘴确认': FACE('用力噘嘴', '两侧嘴角对称地向中间聚拢') },
  zygomaticus: { '大笑确认': FACE('露齿大笑', '两侧口角对称向外上方提起') },
  levator_labii: { '露上牙确认': FACE('把上唇向上提、露出上排牙', '两侧对称上提') },
  risorius: { '咧嘴确认': FACE('闭嘴，把口角水平向外拉', '两侧对称') },
  buccinator: { '吹气抗阻': FACE('鼓腮后用力吹气', '再把两颊吸瘪，两侧对称绷紧') },
  mouth_depressors: { '下拉嘴角确认': { ...FACE('用力把口角向下拉', '露出下排牙，两侧对称'), keys: [[0, {}], [0.3, { 'jaw.open': 3 }], [0.65, { 'jaw.open': 3 }], [1, {}]] } },
  mentalis: { '撅下巴确认': FACE('把下唇向前推、下巴皮肤皱起', '两侧对称出现皱纹') },
  extraocular: { '「H」字形追视': FACE('头不动，眼睛跟着手指画「H」', '每个方向停 1–2 秒，留意重影和疼痛（眼球没有单独动画，用颜色表示）'), '遮盖观察': FACE('注视远处，交替遮住一只眼', '移开遮挡时看那只眼是否移动') },
  levator_palpebrae: { '睁眼与上视观察': { ...FACE('自然平视，再向上看', '比较两侧上眼睑的高度'), keys: [[0, {}], [0.3, { 'head.flex': -8 }], [0.65, { 'head.flex': -8 }], [1, {}]] } },
  tongue: { '伸舌观察': PULSE({ pose: { 'jaw.open': 14 }, c: '张口，把舌头笔直伸出', i: '保持 3 秒，看舌尖是否居中', frame: 'head', view: V.face, bilateral: true }),
    '舌顶腮抗阻': PULSE({ c: '舌头用力顶向一侧脸颊内侧', i: '他人在脸颊外侧对抗，比较两侧', frame: 'head', view: V.face }),
    '拉伸确认': STR({ 'jaw.open': 20 }, { c: '张口，舌头尽量向下伸出', frame: 'head', view: V.face, bilateral: true }) },
};
Object.assign(A, S);

// 深层肌肉：播放时把其他肌肉淡化，才看得见目标
const DEEP = new Set(['lat_pterygoid', 'med_pterygoid', 'deep_neck_flexors', 'splenius_colli', 'deep_neck_ext', 'suboccipital', 'scalene_ant', 'scalene_mid', 'scalene_post',
  'pec_minor', 'subclavius', 'intercostals', 'diaphragm', 'transversus_abd', 'int_oblique', 'ql', 'rhomboids', 'multifidus', 'iliocostalis', 'longissimus', 'spinalis', 'levator_scap',
  'supraspinatus', 'subscapularis', 'coracobrachialis', 'brachialis', 'supinator', 'pronator_teres', 'finger_flexors', 'apl_epb', 'thenar', 'gmed', 'gmin', 'piriformis', 'iliopsoas', 'pelvic_floor',
  'adductors', 'tibialis_posterior', 'popliteus', 'toe_flexors', 'foot_intrinsic', 'teres_major', 'infraspinatus',
  'interossei', 'lumbricals', 'fpl', 'pronator_quadratus', 'extraocular', 'levator_palpebrae', 'tongue', 'corrugator_procerus', 'buccinator']);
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
export { V, ISO, DYN, STR, PULSE, BREATH, RAISE, LUNGE, STAND1, SLR };
