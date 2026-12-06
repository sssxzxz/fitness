// 专题引导课程 + 参考来源
// 每一步：t 标题 · x 讲解（\n 分段）· P 重点（蓝）· S 相关（橙）· A 对照 / 拮抗（粉）
//   P/S/A 里写肌肉条目 id，或「系统:模型英文名」（骨骼、韧带、滑囊等）
//   side：'r' 只标右侧 · view：front/back/left/right/head/trunk/arm/leg（不写就自动对准重点结构）
//   sys：这一步需要先加载的系统（如 joints 关节与韧带）· move：可以跳到「动作反查」看的动作 · fade:false 不淡化其他肌肉
// 内容为整理初稿；主要对照 Moore《Clinically Oriented Anatomy》、Neumann《Kinesiology of the Musculoskeletal System》、Kenhub、Physiopedia。
window.LESSONS = [
  { id: 'rotator_cuff', zh: '肩袖与肩关节稳定', intro: '肩关节为什么灵活又容易出问题：四块肩袖肌如何把肱骨头「按」在关节盂里。',
    refs: [['Kenhub：Rotator cuff', 'https://www.kenhub.com/en/search?q=rotator%20cuff'], ['Physiopedia：Rotator Cuff', 'https://www.physio-pedia.com/index.php?search=rotator%20cuff']],
    steps: [
      { t: '先看骨头：一个大球放在一个浅碟上', x: '肱骨头（球）和肩胛骨的关节盂（碟）面积相差约 3 倍，关节盂又很浅，所以肩关节活动范围是全身最大的，但骨性结构几乎不提供稳定。\n关节盂周围一圈纤维软骨（盂唇）把「碟子」加深了一点，但主要的稳定来自肌肉——尤其是肩袖。', P: ['skeletal:Scapula', 'skeletal:Humerus'], S: ['skeletal:Clavicle', 'joints:Glenoid labrum'], side: 'r', sys: ['joints'], view: 'right' },
      { t: '冈上肌：启动外展，最常受伤', x: '冈上肌在肩胛冈上方，肌腱从肩峰下面穿过，止于肱骨大结节上部。它负责启动肩外展（最初约 15°），并在整个举臂过程中把肱骨头往关节盂里压。\n因为肌腱要从狭窄的肩峰下间隙穿过，冈上肌腱是肩袖里最容易被挤压、磨损和撕裂的。', P: ['supraspinatus'], S: ['skeletal:Scapula', 'skeletal:Humerus'], side: 'r', move: 'sh.abd' },
      { t: '冈下肌与小圆肌：外旋，拉住肱骨头不往前跑', x: '冈下肌和小圆肌在肩胛骨后面，止于大结节的中部和下部，负责肩外旋。\n举臂和投掷时，它们把肱骨头向后下方拉，防止它向上撞到肩峰、向前滑出关节盂。圆肩、长时间伏案的人这两块肌肉往往偏弱。', P: ['infraspinatus'], S: ['supraspinatus'], side: 'r', view: 'back', move: 'sh.er' },
      { t: '肩胛下肌：唯一在前面的肩袖', x: '肩胛下肌贴在肩胛骨前面（贴着肋骨），止于小结节，负责肩内旋，是肱骨头前方最重要的动态稳定结构。\n它和后方的冈下肌、小圆肌一前一后形成「横向力偶」，把肱骨头夹在中间。', P: ['subscapularis'], A: ['infraspinatus'], side: 'r', move: 'sh.ir' },
      { t: '合起来：肩袖像一只手握住球', x: '四块肩袖肌的肌腱融合成一圈「袖口」，包住肱骨头的上、前、后三面。它们单独看力量不大，主要工作是把肱骨头稳定在关节盂中心，让大肌肉（三角肌、胸大肌、背阔肌）能有效地发力。', P: ['supraspinatus', 'infraspinatus', 'subscapularis'], side: 'r', view: 'right' },
      { t: '三角肌与肩袖的分工', x: '侧举手臂时，三角肌中束是主力，但它的拉力方向接近垂直，单独收缩会把肱骨头往上顶、撞向肩峰。\n冈下肌、小圆肌、肩胛下肌同时向下拉住肱骨头，抵消这个向上的分力，这就是三角肌—肩袖的「垂直力偶」。肩袖弱的人侧举时更容易出现肩峰下撞击。', P: ['delt_mid'], S: ['supraspinatus', 'infraspinatus', 'subscapularis'], side: 'r', view: 'front', move: 'sh.abd' },
      { t: '肩峰下间隙：撞击发生的地方', x: '肩峰、喙肩韧带构成肩关节的「屋顶」，下面是肩峰下滑囊和冈上肌腱。手臂上举时这里的空间变小；如果肩胛上回旋不足（见「肩胛骨的稳定」课程）或肩袖控制差，滑囊和肌腱就容易被夹。\n训练提示：肩袖训练用小重量、慢速、多次数（如弹力带外旋），重点是控制而不是力量极限。', P: ['joints:Coraco-acromial ligament', 'joints:Subacromial bursa'], S: ['supraspinatus', 'skeletal:Scapula'], side: 'r', sys: ['joints'], view: 'right' },
    ] },
  { id: 'scapula', zh: '肩胛骨的稳定', intro: '举手过头时肩胛骨要跟着转：上回旋力偶、前锯肌和「夹肩胛」的肌肉。',
    refs: [['Physiopedia：Scapular Dyskinesia', 'https://www.physio-pedia.com/index.php?search=scapular%20dyskinesis']],
    steps: [
      { t: '肩胛骨浮在胸廓上', x: '肩胛骨和躯干之间只有锁骨这一根骨头相连，其余全靠肌肉固定。所以肩胛骨能上下、前后滑动和旋转——这些动作统称肩胸「关节」。\n举手过头 180°，大约 120° 来自肩关节本身，60° 来自肩胛骨的上回旋（约 2:1 的「肩肱节律」）。', P: ['skeletal:Scapula'], S: ['skeletal:Clavicle', 'skeletal:Humerus'], view: 'back' },
      { t: '上回旋力偶：三块肌肉合作转动肩胛', x: '上斜方肌把肩胛骨外侧端往上提，下斜方肌把内侧往下拉，前锯肌把下角往前外拉——三个方向的力合起来让肩胛骨像方向盘一样转动，关节盂朝上。\n任何一块偏弱（最常见是下斜方肌、前锯肌），上斜方肌就会代偿，表现为举臂时耸肩。', P: ['upper_trap', 'lower_trap', 'serratus_ant'], view: 'back', move: 'scap.up' },
      { t: '前锯肌：让肩胛骨贴紧胸廓', x: '前锯肌从肋骨侧面发出，止于肩胛骨内侧缘的前面。它把肩胛骨向前推（前伸）、上回旋，并把它压在胸廓上。\n前锯肌无力时肩胛骨内侧缘会翘起来，叫「翼状肩胛」。俯卧撑最高点再往上推一下（Push-up plus）是常用的训练。', P: ['serratus_ant'], S: ['skeletal:Scapula'], side: 'r', view: 'right', move: 'scap.prot' },
      { t: '夹肩胛的肌肉：中斜方肌与菱形肌', x: '中斜方肌和菱形肌把肩胛骨拉向脊柱（后缩）。菱形肌同时让肩胛骨下回旋，所以它和前锯肌在旋转上是拮抗的。\n划船类动作结束时「夹一下肩胛」主要练的就是它们。', P: ['mid_trap', 'rhomboids'], A: ['serratus_ant'], view: 'back', move: 'scap.retr' },
      { t: '圆肩的元凶之一：胸小肌', x: '胸小肌从第 3–5 肋连到肩胛骨的喙突，缩短时把肩胛骨拉向前下并前倾——这就是常说的「圆肩」。它还会压迫从下面穿过的臂丛神经和腋血管。\n纠正圆肩通常是两手抓：拉伸胸小肌 + 加强下斜方肌和前锯肌。', P: ['pec_minor'], S: ['lower_trap', 'serratus_ant'], side: 'r', view: 'front' },
    ] },
  { id: 'core', zh: '核心：腹壁四层与深层稳定', intro: '腹直肌只是最外层。腹横肌、多裂肌、膈肌和盆底肌组成真正的「核心罐子」。',
    refs: [['Physiopedia：Core Stability', 'https://www.physio-pedia.com/index.php?search=core%20stability']],
    steps: [
      { t: '最外层：腹直肌', x: '腹直肌从耻骨连到第 5–7 肋软骨，中间被几条腱划分成「六块 / 八块」。主要作用是躯干前屈（卷腹）和骨盆后倾。\n它在腹壁里最显眼，但对腰椎稳定的贡献比深层肌肉小。', P: ['rectus_abd'], view: 'front', move: 'tr.flex' },
      { t: '第二、三层：腹外斜肌与腹内斜肌', x: '腹外斜肌纤维方向像把手插进裤兜（向内下），腹内斜肌大致与它垂直（向内上）。\n一侧的腹外斜肌和另一侧的腹内斜肌连成一条斜线，负责躯干旋转：向右转身时，左腹外斜肌 + 右腹内斜肌一起收缩。', P: ['ext_oblique'], S: ['int_oblique'], view: 'front', move: 'tr.rot' },
      { t: '最深层：腹横肌——天然的腰带', x: '腹横肌纤维横向环绕腹部，后方连到胸腰筋膜。收缩时像系紧腰带，提高腹内压、绷紧胸腰筋膜，让腰椎在承重前就先稳住。\n研究发现腰痛人群的腹横肌常常「启动晚了」。练习：仰卧轻轻收肚脐（不憋气、不弓背），保持 10 秒。', P: ['transversus_abd'], S: ['ext_oblique', 'int_oblique'], view: 'front', move: 'core.brace' },
      { t: '后面：多裂肌稳住每一节腰椎', x: '多裂肌是一束束短小的肌肉，跨 2–4 节椎骨，贴在棘突两侧。它不负责大幅度的动作，而是精细控制每一节椎骨，防止某一节过度活动。\n腰痛后多裂肌常会萎缩，而且疼痛消失后也不一定自己恢复，需要针对性训练（如鸟狗式）。', P: ['multifidus'], S: ['skeletal:Sacrum'], view: 'back' },
      { t: '顶和底：膈肌与盆底肌', x: '把核心想成一个罐子：前面和侧面是腹横肌和腹斜肌，后面是多裂肌，顶是膈肌，底是盆底肌。\n深吸气时膈肌下降、盆底肌配合，腹内压上升，脊柱被从里面撑住——这就是大重量深蹲、硬拉前「吸气撑腹」的原理。', P: ['diaphragm', 'pelvic_floor'], S: ['transversus_abd', 'multifidus'], view: 'front', move: 'core.brace' },
      { t: '腰方肌：侧面的稳定', x: '腰方肌在腰椎两侧，从髂嵴连到第 12 肋。单侧收缩时侧屈躯干、上提同侧骨盆（提髋），在单腿站和单手提重物（农夫行走）时稳定躯干侧面。\n侧平板是训练它的常用动作。', P: ['ql'], S: ['ext_oblique', 'int_oblique'], view: 'back', move: 'tr.lat' },
    ] },
  { id: 'hip', zh: '髋：臀肌与骨盆稳定', intro: '臀大肌负责发力，臀中肌负责站稳；再看深层外旋肌和最强的屈髋肌。',
    refs: [['Physiopedia：Trendelenburg Sign', 'https://www.physio-pedia.com/index.php?search=trendelenburg']],
    steps: [
      { t: '骨盆与股骨', x: '髋关节是一个深的球窝关节：股骨头嵌在骨盆的髋臼里，比肩关节稳定得多。大转子是股骨外上方的突起，臀中肌、臀小肌和深层外旋肌都止于它附近。', P: ['skeletal:Hip bone', 'skeletal:Femur'], S: ['skeletal:Sacrum'], view: 'back' },
      { t: '臀大肌：伸髋的主力', x: '臀大肌是全身最大的肌肉，主要作用是伸髋（从屈髋位站起来、爬坡、冲刺）和髋外旋。\n深蹲、硬拉、臀桥、上台阶都重点用它。久坐的人常见「臀肌失忆」，伸髋时由腘绳肌和腰部代偿。', P: ['gmax'], S: ['hams_med', 'hams_lat'], A: ['iliopsoas'], view: 'back', move: 'hip.ext' },
      { t: '臀中肌：单腿站立时的守门员', x: '臀中肌在臀大肌上外方，主要作用是髋外展。更重要的是：单腿站立时，支撑腿一侧的臀中肌收缩，防止对侧骨盆下沉。\n臀中肌无力时，走路会出现骨盆左右摇摆（Trendelenburg 征），膝盖也容易内扣，和髌股疼痛、髂胫束综合征都有关。', P: ['gmed'], S: ['gmin', 'tfl'], view: 'back', move: 'hip.abd' },
      { t: '深层外旋肌：梨状肌和它的邻居', x: '梨状肌、上下孖肌、闭孔内肌、股方肌在臀大肌深面，把股骨头向后拉、外旋髋关节，像肩袖一样稳定股骨头。\n坐骨神经通常从梨状肌下方穿出（少数人从中间穿过），所以梨状肌紧张有时会引起类似坐骨神经痛的臀腿痛。', P: ['piriformis'], S: ['gmax'], view: 'back', move: 'hip.er' },
      { t: '髂腰肌：最强的屈髋肌', x: '腰大肌从腰椎侧面发出，髂肌从髂窝发出，两者汇合止于股骨小转子，是最主要的屈髋肌。\n久坐时它一直处于缩短状态，可能变紧，站立时把骨盆往前拉（骨盆前倾、腰椎前凸加大）。弓步拉伸可以拉到它。', P: ['iliopsoas'], S: ['rectus_femoris', 'tfl'], A: ['gmax'], view: 'front', move: 'hip.flex' },
    ] },
  { id: 'knee', zh: '膝关节：伸膝装置与稳定结构', intro: '股四头肌—髌骨—髌韧带组成伸膝装置；交叉韧带、半月板、侧副韧带各管什么。',
    refs: [['Kenhub：Knee joint', 'https://www.kenhub.com/en/search?q=knee%20joint'], ['Physiopedia：Knee', 'https://www.physio-pedia.com/index.php?search=knee%20anatomy']],
    steps: [
      { t: '骨头：股骨、胫骨与髌骨', x: '膝关节由股骨下端和胫骨上端组成，腓骨不参与膝关节。髌骨（膝盖骨）嵌在股四头肌腱里，在股骨前面的滑车沟里滑动，像一个滑轮，增加股四头肌的力臂。', P: ['skeletal:Femur', 'skeletal:Tibia', 'skeletal:Patella'], S: ['skeletal:Fibula'], side: 'r', view: 'leg' },
      { t: '伸膝装置：股四头肌', x: '股直肌、股外侧肌、股中间肌、股内侧肌四个头汇成一条肌腱，包住髌骨后延续为髌韧带，止于胫骨粗隆。\n股内侧肌斜头（VMO）负责把髌骨往内侧拉，平衡股外侧肌的外拉力；它偏弱时髌骨轨迹偏外，是髌股疼痛的常见原因之一。', P: ['quads_vasti', 'rectus_femoris'], S: ['skeletal:Patella'], A: ['hams_med', 'hams_lat'], side: 'r', view: 'leg', move: 'kn.ext' },
      { t: '后面：腘绳肌', x: '股二头肌在外侧，半腱肌、半膜肌在内侧，从坐骨结节跨过髋和膝，所以既伸髋又屈膝。\n冲刺时腘绳肌在离心阶段（伸膝摆腿末期）承受很大的力，是最容易拉伤的肌肉之一；北欧挺（Nordic curl）是被证实能降低拉伤风险的训练。', P: ['hams_lat', 'hams_med'], A: ['quads_vasti'], side: 'r', view: 'back', move: 'kn.flex' },
      { t: '交叉韧带：防止前后滑动', x: '前交叉韧带（ACL）防止胫骨相对股骨向前滑动、过度内旋；后交叉韧带（PCL）防止胫骨向后滑动。\nACL 损伤常见于急停、变向、落地时膝内扣扭转。股四头肌单独收缩会把胫骨往前拉，腘绳肌会往后拉，所以腘绳肌力量是保护 ACL 的重要因素。', P: ['joints:Anterior cruciate ligament', 'joints:Posterior cruciate ligament'], side: 'r', sys: ['joints'] },
      { t: '半月板：减震垫', x: '内侧、外侧半月板是两块 C 形纤维软骨，垫在股骨和胫骨之间，加深关节面、分散压力。内侧半月板和内侧副韧带相连，活动度小，更容易在扭转时撕裂。', P: ['joints:Medial meniscus', 'joints:Lateral meniscus'], side: 'r', sys: ['joints'] },
      { t: '侧副韧带：防止左右开合', x: '内侧（胫侧）副韧带防止膝向内塌（外翻），外侧（腓侧）副韧带防止膝向外开（内翻）。膝内扣、外侧受撞击时内侧副韧带最容易受伤。', P: ['joints:Superficial part of tibial collateral ligament', 'joints:Fibular collateral ligament'], S: ['skeletal:Femur', 'skeletal:Tibia', 'skeletal:Fibula'], side: 'r', sys: ['joints'] },
      { t: '腘肌：膝关节的钥匙', x: '膝完全伸直时会轻微「锁住」（胫骨相对外旋）。开始屈膝前，腘肌先让胫骨内旋，把膝关节「解锁」。它还协助防止股骨在胫骨上向前滑。', P: ['popliteus'], S: ['hams_med'], side: 'r', view: 'back', move: 'kn.tir' },
    ] },
  { id: 'foot', zh: '小腿、踝与足弓', intro: '腓肠肌和比目鱼肌的区别、为什么容易崴脚、谁在撑住足弓。',
    refs: [['Physiopedia：Ankle Sprain', 'https://www.physio-pedia.com/index.php?search=ankle%20sprain']],
    steps: [
      { t: '小腿三头肌：腓肠肌与比目鱼肌', x: '腓肠肌跨过膝和踝两个关节，比目鱼肌只跨踝。两者汇成跟腱，止于跟骨。\n直腿提踵时腓肠肌出力多；屈膝提踵（坐姿提踵）时腓肠肌被放松，主要练比目鱼肌。拉伸也一样：直腿拉腓肠肌，屈膝拉比目鱼肌。', P: ['gastrocnemius', 'soleus'], S: ['muscular:Calcaneal tendon'], side: 'r', view: 'back', move: 'an.pf' },
      { t: '胫骨前肌：勾脚', x: '胫骨前肌在小腿前外侧，负责踝背屈（勾脚），走路时让脚尖抬起不拖地，脚跟着地后控制脚掌慢慢落下（离心）。\n它无力时走路会「啪嗒」拍地或拖脚尖（足下垂，多与腓深神经 / L5 有关）。', P: ['tibialis_anterior'], A: ['gastrocnemius', 'soleus'], side: 'r', view: 'front', move: 'an.df' },
      { t: '腓骨肌与崴脚', x: '最常见的崴脚是脚底向内翻（内翻扭伤），首先受伤的通常是外踝前面的距腓前韧带，其次是跟腓韧带。\n腓骨长肌、腓骨短肌在外侧，负责足外翻，是对抗内翻扭伤的「动态护具」。崴脚后要练平衡和腓骨肌，否则容易反复扭伤。', P: ['fibularis'], S: ['joints:Anterior talofibular ligament', 'joints:Calcaneofibular ligament'], side: 'r', sys: ['joints'], view: 'right', move: 'ft.ev' },
      { t: '撑住足弓的肌肉', x: '足内侧纵弓由骨、韧带（足底腱膜、跟舟足底韧带）和肌肉共同维持。主动支撑足弓的主要是胫骨后肌（从深处绕过内踝托住足弓）、趾长屈肌、拇长屈肌和足底内在肌。\n胫骨后肌功能不全是成人获得性扁平足最常见的原因。', P: ['tibialis_posterior'], S: ['toe_flexors', 'foot_intrinsic', 'muscular:Plantar aponeurosis'], side: 'r', view: 'right', move: 'arch' },
    ] },
  { id: 'neck', zh: '颈部：浅层与深层', intro: '低头族的颈部发生了什么：深层颈屈肌、枕下肌、斜角肌与胸锁乳突肌。',
    refs: [['Physiopedia：Deep Neck Flexors', 'https://www.physio-pedia.com/index.php?search=deep%20neck%20flexors']],
    steps: [
      { t: '胸锁乳突肌：最显眼的颈部肌肉', x: '胸锁乳突肌从胸骨和锁骨斜向耳后的乳突。单侧收缩：头向同侧侧屈、脸转向对侧；双侧收缩：屈颈。\n转头向右时，用力的是左侧的胸锁乳突肌——这是记忆旋转方向的好例子。', P: ['scm'], view: 'head', move: 'neck.rot' },
      { t: '斜角肌与胸廓出口', x: '前、中、后斜角肌从颈椎横突连到第 1、2 肋，侧屈颈部并在用力吸气时上提肋骨。\n臂丛神经和锁骨下动脉从前、中斜角肌之间穿出。斜角肌紧张或肥大时可能压迫它们，引起手臂麻木（胸廓出口综合征之一）。', P: ['scalene_ant', 'scalene_mid', 'scalene_post'], S: ['scm'], view: 'head', move: 'neck.lat' },
      { t: '深层颈屈肌：容易被忽略的稳定肌', x: '颈长肌、头长肌贴在颈椎前面，负责「点头」和保持颈椎前凸的稳定。\n头前伸（低头看手机）的姿势下，它们长期处于无力状态，胸锁乳突肌和斜角肌代偿。收下巴训练（Chin tuck）就是练它们。', P: ['deep_neck_flexors'], A: ['suboccipital'], view: 'head', move: 'neck.nod' },
      { t: '枕下肌群：头痛的常见来源', x: '枕下肌是头颅底部的四对小肌肉，负责头部小幅后伸和旋转，精细调节头的位置（含有大量本体感受器）。\n头前伸时为了让眼睛平视，枕下肌持续收缩抬下巴，常变紧，是紧张性头痛、颈源性头痛的常见来源。', P: ['suboccipital'], S: ['splenius_capitis', 'upper_trap'], view: 'back', move: 'neck.uext' },
      { t: '颈后浅层：上斜方肌与肩胛提肌', x: '上斜方肌和肩胛提肌都能上提肩胛、侧屈颈部。长期伏案、压力大时这两块肌肉最容易「扛事」，形成肩颈酸痛。\n肩胛提肌还会把颈部转向同侧，所以拉伸它要低头 + 转向对侧（看对侧腋窝）。', P: ['upper_trap', 'levator_scap'], view: 'back', move: 'scap.elev' },
    ] },
  { id: 'breathing', zh: '呼吸肌', intro: '膈肌是主力；用力吸气、用力呼气时还有哪些肌肉加入。',
    steps: [
      { t: '膈肌：主要的吸气肌', x: '膈肌是一块穹窿形的肌肉，把胸腔和腹腔分开。收缩时穹顶下降，胸腔变大，空气被吸进来；平静呼吸时约 70% 的工作由它完成。\n膈神经来自 C3–C5（「C3、4、5 让膈肌活下去」），所以高位颈髓损伤会影响呼吸。', P: ['diaphragm'], view: 'front', move: 'br.in' },
      { t: '肋间肌', x: '肋间外肌把肋骨往上提（协助吸气），肋间内肌和最内肌把肋骨往下拉（协助用力呼气）。它们也让胸壁保持一定张力，吸气时肋间不会被吸进去。', P: ['intercostals'], S: ['diaphragm'], view: 'right' },
      { t: '辅助吸气肌：用力或气短时才加入', x: '剧烈运动、哮喘发作或姿势不良时，斜角肌、胸锁乳突肌、胸小肌、上斜方肌会帮忙上提胸廓上部——表现为「用肩膀呼吸」。\n平时如果安静状态下也用胸口和肩膀呼吸，这些颈肩肌肉会长期紧张。腹式呼吸训练的目标是让膈肌重新成为主力。', P: ['scalene_ant', 'scm', 'pec_minor'], S: ['diaphragm'], view: 'front' },
      { t: '用力呼气：腹肌', x: '平静呼气是被动的（膈肌放松、肺回弹）。用力呼气、咳嗽、吹气球、喊叫时，腹横肌、腹内外斜肌、腹直肌收缩，把腹腔内容物往上推，膈肌被顶高。', P: ['transversus_abd', 'ext_oblique', 'int_oblique', 'rectus_abd'], view: 'front', move: 'br.out' },
    ] },
  { id: 'forearm', zh: '前臂与手', intro: '屈肌在掌侧、伸肌在背侧；网球肘、高尔夫球肘；手的精细动作靠谁。',
    refs: [['Physiopedia：Lateral Epicondylitis', 'https://www.physio-pedia.com/index.php?search=lateral%20epicondylitis']],
    steps: [
      { t: '记住一条规律：掌侧屈，背侧伸', x: '前臂掌侧（手心一侧）的肌肉大多起于肱骨内上髁（屈肌总腱），负责屈腕、屈指、旋前；背侧的大多起于外上髁（伸肌总腱），负责伸腕、伸指、旋后。', P: ['wrist_flexors', 'finger_flexors'], A: ['wrist_extensors', 'finger_extensors'], side: 'r', view: 'arm', move: 'wr.flex' },
      { t: '网球肘与高尔夫球肘', x: '网球肘（外上髁炎）是伸肌总腱，尤其桡侧腕短伸肌起点的劳损，常见于反复抓握、敲键盘、拧毛巾；高尔夫球肘（内上髁炎）是屈肌总腱起点的劳损。\n两者都不是「炎症」为主，而是肌腱退变；离心和等长训练通常比单纯休息效果好。', P: ['wrist_extensors'], S: ['wrist_flexors'], side: 'r', view: 'arm', move: 'wr.ext' },
      { t: '旋前与旋后', x: '旋后（掌心向上）：旋后肌 + 肱二头肌（屈肘时肱二头肌是最强的旋后肌）。旋前（掌心向下）：旋前圆肌 + 旋前方肌。\n拧螺丝时右手顺时针拧紧用的是旋后，所以螺丝设计成顺时针拧紧——对右撇子更省力。', P: ['supinator', 'biceps'], A: ['pronator_teres', 'pronator_quadratus'], side: 'r', view: 'arm', move: 'fa.sup' },
      { t: '手的精细动作：鱼际、小鱼际与骨间肌', x: '拇指根部的鱼际肌让拇指对掌——人类抓握的关键；小鱼际在小指侧。骨间肌让手指张开、并拢，蚓状肌屈掌指关节同时伸指间关节。\n这些手内在肌大多由尺神经支配（鱼际大部分由正中神经），所以尺神经损伤会出现「爪形手」，正中神经损伤（腕管综合征）会出现鱼际萎缩。', P: ['thenar', 'interossei'], S: ['hypothenar', 'lumbricals'], side: 'r', view: 'arm', move: 'th.opp' },
    ] },
];

// 参考来源（「学习 → 参考来源」）
window.REFERENCES = [
  { zh: '教材与图谱', items: [
    { name: 'Moore, Dalley, Agur《Clinically Oriented Anatomy》（摩尔临床解剖学）', note: '起止点、神经支配、血供的主要对照来源' },
    { name: 'Kendall 等《Muscles: Testing and Function with Posture and Pain》', note: '徒手肌力测试与确认动作' },
    { name: 'Neumann《Kinesiology of the Musculoskeletal System》', note: '关节动作、力偶、主动肌与拮抗肌' },
    { name: 'Netter《Atlas of Human Anatomy》（奈特人体解剖图谱）', note: '对照结构位置' },
    { name: 'Travell & Simons《Myofascial Pain and Dysfunction》', note: '常见不适 / 牵涉痛分布' },
  ] },
  { zh: '在线资料（免费，可直接核对）', items: [
    { name: 'Kenhub', url: 'https://www.kenhub.com', note: '解剖文章与图，每块肌肉都有条目' },
    { name: 'TeachMeAnatomy', url: 'https://teachmeanatomy.info', note: '按部位整理的解剖与临床要点' },
    { name: 'Physiopedia', url: 'https://www.physio-pedia.com', note: '康复、测试方法与常见伤病' },
    { name: 'Wikipedia（英文）', url: 'https://en.wikipedia.org', note: '模型自带的英文释义来源' },
  ] },
  { zh: '3D 模型', items: [
    { name: 'Z-Anatomy', url: 'https://www.z-anatomy.com', note: '本系统的 3D 模型（CC BY-SA 4.0），源自 BodyParts3D' },
  ] },
];
