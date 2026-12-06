// 手机 / 窄屏交互：侧边菜单好收起、底部详情面板可拖动、手机返回键先关面板、点空白处关闭小菜单
const $ = s => document.querySelector(s);
export const MOBILE_MQ = matchMedia('(max-width:820px), (max-height:500px) and (orientation:landscape)');
export const LAND_MQ = matchMedia('(max-height:500px) and (orientation:landscape)');
export const mobileLayout = () => MOBILE_MQ.matches;
export const landscapeLayout = () => LAND_MQ.matches;

let C;   // { closeInfo }

// ───────── 手机返回键：先关掉最上层的面板，而不是离开网站 ─────────
const stack = [];          // [{ name, close }]
let skipPop = 0;
function opened(name, close) {
  if (!mobileLayout() || stack.some(s => s.name === name)) return;
  stack.push({ name, close });
  history.pushState({ overlay: name }, '');
}
function closed(name) {   // 用户用按钮 / 点空白关掉的：把对应的历史记录也退掉
  const i = stack.findIndex(s => s.name === name); if (i < 0) return;
  stack.splice(i, 1); skipPop++; history.back();
}
addEventListener('popstate', () => {
  if (skipPop) { skipPop--; return; }
  const top = stack.pop(); if (top) top.close();
});
function watch(el, isOpen, name, close, attr = ['class']) {
  let was = isOpen();
  new MutationObserver(() => { const now = isOpen(); if (now === was) return; was = now; now ? opened(name, close) : closed(name); })
    .observe(el, { attributes: true, attributeFilter: attr });
}

// ───────── 侧边菜单 ─────────
function setSide(open) { $('#side').classList.toggle('open', open); }
function initDrawer() {
  const side = $('#side');
  const sync = () => document.body.classList.toggle('side-open', side.classList.contains('open') && mobileLayout());
  new MutationObserver(sync).observe(side, { attributes: true, attributeFilter: ['class'] }); sync();
  MOBILE_MQ.addEventListener('change', () => { if (!mobileLayout()) setSide(false); sync(); });
  $('#scrim').addEventListener('click', () => setSide(false));
  $('#sideClose').addEventListener('click', () => setSide(false));
  watch(side, () => side.classList.contains('open'), 'side', () => setSide(false));
  // 向左滑收起
  let sx = 0, sy = 0, dx = 0, drag = false, id = null;
  side.addEventListener('pointerdown', e => { if (!mobileLayout() || e.pointerType === 'mouse') return; id = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; drag = false; });
  side.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const mx = e.clientX - sx, my = e.clientY - sy;
    if (!drag) { if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.3 && mx < 0) { drag = true; side.classList.add('dragging'); } else return; }
    dx = Math.min(0, mx); side.style.transform = `translateX(${dx}px)`;
  });
  const end = e => {
    if (e.pointerId !== id) return; id = null;
    if (!drag) return;
    side.classList.remove('dragging'); side.style.transform = '';
    if (dx < -Math.min(90, side.offsetWidth * 0.28)) setSide(false);
    drag = false;
  };
  side.addEventListener('pointerup', end); side.addEventListener('pointercancel', end);
  addEventListener('keydown', e => { if (e.key === 'Escape' && side.classList.contains('open') && mobileLayout()) setSide(false); });
}

// ───────── 底部详情面板：拖动条（下拉收起 / 上拉展开 / 点一下切换）─────────
function initSheet() {
  const info = $('#info'), grip = $('#sheetGrip');
  const isOpen = () => !info.classList.contains('hidden');
  watch(info, isOpen, 'info', () => C.closeInfo());
  // 每次重新打开时恢复到默认高度
  let wasOpen = isOpen();
  new MutationObserver(() => { const o = isOpen(); if (o && !wasOpen) info.classList.remove('peek', 'full'); wasOpen = o; })
    .observe(info, { attributes: true, attributeFilter: ['class'] });
  const vh = () => (visualViewport?.height || innerHeight);
  const snapTo = h => {
    info.style.height = ''; info.classList.remove('dragging', 'peek', 'full');
    const peek = 116, half = Math.min(info.scrollHeight + 2, vh() * 0.58), full = vh() * 0.88;
    if (h < peek * 0.6) return C.closeInfo();
    if (h < (peek + half) / 2) info.classList.add('peek');
    else if (h > (half + full) / 2) info.classList.add('full');
    if (!info.classList.contains('peek')) info.scrollTop = 0;
  };
  let sy = 0, h0 = 0, moved = false, id = null;
  grip.addEventListener('pointerdown', e => {
    if (landscapeLayout()) return;
    id = e.pointerId; sy = e.clientY; h0 = info.offsetHeight; moved = false;
    try { grip.setPointerCapture(id); } catch {}
    e.preventDefault();
  });
  grip.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const d = e.clientY - sy; if (!moved && Math.abs(d) < 6) return;
    if (!moved) { moved = true; info.classList.add('dragging'); info.classList.remove('peek', 'full'); }
    info.style.height = Math.max(40, Math.min(vh() * 0.92, h0 - d)) + 'px';
  });
  const end = e => {
    if (e.pointerId !== id) return; id = null;
    if (moved) return snapTo(info.offsetHeight);
    // 只是点了一下：收起 ↔ 展开
    if (info.classList.contains('peek')) info.classList.remove('peek'); else info.classList.add('peek');
  };
  grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
}

// ───────── 对话框：手机返回键关闭 ─────────
function initDialogs() {
  document.querySelectorAll('dialog').forEach((d, i) => watch(d, () => d.open, 'dlg' + i, () => d.close(), ['open']));
}

// ───────── 点空白处关闭小菜单（层次滑块、淡化菜单）─────────
function initOutsideTaps() {
  document.addEventListener('pointerdown', e => {
    const lp = $('#layerPop');
    if (lp && !lp.classList.contains('hidden') && !e.target.closest('#layerPop,[data-act=layers]') && mobileLayout()) lp.classList.add('hidden');
    const lm = $('#label .lb-menu');
    if (lm && !lm.classList.contains('hidden') && !e.target.closest('#label')) lm.classList.add('hidden');
  }, true);
}

export function initMobile(ctx) {
  C = ctx;
  initDrawer(); initSheet(); initDialogs(); initOutsideTaps();
  window.__mobile = { stack, mobileLayout, landscapeLayout };
}
