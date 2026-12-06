// 「学习」面板：动作 → 肌肉反查、按神经 / 神经根找肌肉、专题课程、参考来源
import { DYN, V } from './anim-tests.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let C;   // 由 app.js 传入的上下文
const MOVES = new Map((window.MOVEMENTS || []).map(m => [m.id, m]));
const GROUPS = window.MOVE_GROUPS || [];
const FACTS = window.MUSCLE_FACTS || {};
const LIMB_GROUPS = new Set(['scap', 'sh', 'el', 'wr', 'hand', 'hip', 'kn', 'foot']);
const ROLE = { P: '主动肌', S: '协同肌', A: '拮抗肌' };
const sideZh = s => s === 'l' ? '左' : '右';

// ───────── 结构化数据索引 ─────────
const parseTok = t => { const m = /^([\w.]+):([PS])([IC]?)(?:\|(.+))?$/.exec(t); return m && { code: m[1], role: m[2], dir: m[3], re: m[4] ? new RegExp(m[4].replace(/_/g, ' '), 'i') : null }; };
const INDEX = new Map();   // 动作代码 → [{ e, role, dir, re }]
export function movesOf(id) { return (FACTS[id]?.mv || []).map(parseTok).filter(Boolean); }
function buildIndex() {
  for (const e of window.MUSCLES || []) for (const x of movesOf(e.id)) {
    if (!INDEX.has(x.code)) INDEX.set(x.code, []);
    INDEX.get(x.code).push({ e, ...x });
  }
}
const isSided = mv => LIMB_GROUPS.has(mv.g) || !!mv.axial || mv.id === 'pel.hike';
const other = s => s === 'r' ? 'l' : 'r';

// 某个动作（某一侧）由哪些肌肉完成：返回 [{ e, role:'P'|'S'|'A', side, re }]
export function resolveMove(id, side = 'r') {
  const mv = MOVES.get(id); if (!mv) return [];
  const list = INDEX.get(id) || [], out = [];
  const sided = isSided(mv);
  for (const x of list) {
    let s = sided ? side : null;
    if (mv.axial === 'rot') s = x.dir === 'C' ? other(side) : side;
    out.push({ e: x.e, role: x.role, side: s, re: x.re });
  }
  // 拮抗肌：相反动作的主动肌；分左右的躯干动作 = 另一侧做同一动作的主动肌
  if (mv.axial) {
    for (const x of list) if (x.role === 'P') {
      const s = mv.axial === 'rot' ? (x.dir === 'C' ? side : other(side)) : other(side);
      out.push({ e: x.e, role: 'A', side: s, re: x.re });
    }
  } else if (mv.opp) {
    for (const x of INDEX.get(mv.opp) || []) if (x.role === 'P') out.push({ e: x.e, role: 'A', side: sided ? side : null, re: x.re });
  }
  return out;
}
function meshesOf(items) {
  return C.meshes.filter(m => m.userData.sys === 'muscular' && items.some(x =>
    x.e.bases.includes(m.userData.base) && (!x.re || x.re.test(m.userData.base)) && (!x.side || !m.userData.side || m.userData.side === x.side)));
}

// ───────── 反查：在模型上着色 ─────────
let curMove = null, curSide = 'r';
async function paintMove(id, side, frame = true) {
  const r = resolveMove(id, side);
  const by = k => r.filter(x => x.role === k);
  await C.paint({ P: meshesOf(by('P')), S: meshesOf(by('S')), A: meshesOf(by('A')), frame });
}
function uniqEntries(items) { const seen = new Set(); return items.filter(x => { const k = x.e.id + '|' + x.side; if (seen.has(k)) return false; seen.add(k); return true; }); }
function moveCardHTML(id, side) {
  const mv = MOVES.get(id), r = resolveMove(id, side), sided = isSided(mv);
  const part = k => {
    const xs = uniqEntries(r.filter(x => x.role === k)); if (!xs.length) return '';
    return `<div class="mv-role"><span class="sw-${k}"></span><b>${ROLE[k]}</b><div class="links">${xs.map(x =>
      `<button type="button" class="lnk" data-lentry="${x.e.id}">${esc(x.e.zh.replace(/（.*?）/, ''))}${mv.axial && x.side ? `<small>（${sideZh(x.side)}）</small>` : ''}</button>`).join('')}</div></div>`;
  };
  const sideBtns = sided ? `<div class="seg">${['r', 'l'].map(s => `<button type="button" data-mvside="${s}" class="${s === side ? 'on' : ''}">${mv.axial ? (mv.id === 'pel.hike' ? sideZh(s) + '侧' : '向' + sideZh(s)) : sideZh(s) + '侧'}</button>`).join('')}</div>` : '';
  const ex = relatedExercises(r);
  return `<div class="mv-card">
    <div class="mv-head"><b>${esc(mv.zh)}</b>${sideBtns}</div>
    <p class="hint" style="margin:4px 0 8px">${esc(mv.desc || '')}</p>
    ${part('P')}${part('S')}${part('A')}
    ${!r.some(x => x.role === 'P') ? '<p class="hint">这个动作的主动肌还没有对应条目。</p>' : ''}
    <div class="row">${mv.demo ? `<button type="button" class="primary" data-mvplay="${id}">▶ 3D 演示</button>` : '<span class="hint">骨架还不能做这个动作，只在模型上标出肌肉。</span>'}
      <button type="button" data-mvclear>清除着色</button></div>
    ${ex.length ? `<h4 class="sec">练到这些肌肉的训练动作</h4><div class="links">${ex.map(e => `<button type="button" class="lnk" data-lex="${e.id}">${esc(e.zh)}</button>`).join('')}</div>` : ''}
    ${mv.opp ? `<p class="hint">相反动作：<button type="button" class="lnk" data-move="${mv.opp}">${esc(MOVES.get(mv.opp).zh)}</button></p>` : ''}
  </div>`;
}
function relatedExercises(r) {
  const P = new Set(), S = new Set();
  for (const x of r) for (const b of x.e.bases) if (!x.re || x.re.test(b)) (x.role === 'P' ? P : x.role === 'S' ? S : new Set()).add(b);
  return (window.EXERCISES || []).map(ex => {
    let sc = 0;
    (ex.primaryBases || []).forEach(b => { if (P.has(b)) sc += 3; else if (S.has(b)) sc += 1; });
    (ex.secondaryBases || []).forEach(b => { if (P.has(b)) sc += 1; });
    return [ex, sc];
  }).filter(([, s]) => s >= 3).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([ex]) => ex);
}
export async function lookupMove(id, side = 'r', { play = false, open = true } = {}) {
  const mv = MOVES.get(id); if (!mv) return;
  curMove = id; curSide = side;
  if (open) { C.gotoTab('learn'); showSection('move'); }
  renderMoveList(); showMoveCard();
  C.closeSideMobile();
  await paintMove(id, side);
  if (play) playDemo(id, side);
}
function showMoveCard() {   // 结果显示在详情面板（电脑右侧 / 手机底部），模型着色同时可见
  C.openLearnInfo(`<p class="hint" style="margin:0 0 6px">动作 → 肌肉</p>${moveCardHTML(curMove, curSide)}`);
}
function playDemo(id, side) {
  const mv = MOVES.get(id); if (!mv?.demo) return;
  const d = mv.demo, key = 'move|' + id;
  const def = DYN(d.pose, { start: d.start || {}, frame: d.frame, view: V[d.view] || V.front, bilateral: !!d.bi || !isSided(mv),
    c: '向心收缩：主动肌缩短（蓝）', i: '保持', e: '离心：慢慢回到起始，拮抗肌（粉）被拉长后放松' });
  C.registerAnim(key, { ...def, name: mv.zh, paint: s => { if (s) curSide = s; paintMove(id, curSide, false); if (curMove === id && !$('#info').classList.contains('hidden')) showMoveCard(); } });
  C.closeSideMobile();
  C.playAnim(key, side);
}

// ───────── 动作列表 ─────────
function renderMoveList() {
  $('#mvList').innerHTML = GROUPS.map(g => {
    const items = [...MOVES.values()].filter(m => m.g === g.id);
    return `<details ${items.some(m => m.id === curMove) ? 'open' : ''}><summary>${esc(g.zh)}<small>${items.length}</small></summary><div class="chips">${items.map(m =>
      `<button type="button" class="chip ${m.id === curMove ? 'on' : ''}" data-move="${m.id}">${esc(m.zh.replace(/（.*?）/, ''))}</button>`).join('')}</div></details>`;
  }).join('');
}

// ───────── 按神经 / 神经根找肌肉 ─────────
const SEG = [...Array(8)].map((_, i) => 'C' + (i + 1)).concat([...Array(12)].map((_, i) => 'T' + (i + 1)), [...Array(5)].map((_, i) => 'L' + (i + 1)), [...Array(5)].map((_, i) => 'S' + (i + 1)));
export function rootsOf(id) {
  const s = FACTS[id]?.roots || '', out = new Set();
  for (const m of s.matchAll(/CN ([IVX]+)/g)) out.add('CN ' + m[1]);
  for (const m of s.matchAll(/\b([CTLS])(\d)(?:\s*[–-]\s*([CTLS])(\d))?/g)) {
    const a = SEG.indexOf(m[1] + m[2]), b = m[3] ? SEG.indexOf(m[3] + m[4]) : a;
    if (a >= 0 && b >= a) for (let i = a; i <= b; i++) out.add(SEG[i]);
  }
  if (/后支/.test(s) && !out.size) out.add('后支');
  return out;
}
function renderFilters() {
  const M = window.MUSCLES || [];
  const nerves = C.nerveKeys().map(k => [k, M.filter(e => (e.nerve || '').includes(k))]).filter(([, l]) => l.length).sort((a, b) => b[1].length - a[1].length);
  const segCount = SEG.map(s => [s, M.filter(e => rootsOf(e.id).has(s)).length]).filter(([, n]) => n);
  const cn = ['CN III', 'CN IV', 'CN V', 'CN VI', 'CN VII', 'CN XI', 'CN XII'].map(s => [s, M.filter(e => rootsOf(e.id).has(s)).length]).filter(([, n]) => n);
  $('#nfNerve').innerHTML = '<option value="">选择神经…</option>' + nerves.map(([k, l]) => `<option value="${esc(k)}">${esc(k)}（${l.length}）</option>`).join('');
  $('#nfRoot').innerHTML = '<option value="">选择节段…</option>' + segCount.map(([s, n]) => `<option value="${s}">${s}（${n}）</option>`).join('')
    + '<optgroup label="脑神经">' + cn.map(([s, n]) => `<option value="${s}">${s}（${n}）</option>`).join('') + '</optgroup>'
    + `<option value="后支">脊神经后支（分节支配）</option>`;
}
async function showFilter(kind, val) {
  const M = window.MUSCLES || [];
  if (!val) { $('#nfResult').innerHTML = ''; return; }
  const list = kind === 'nerve' ? M.filter(e => (e.nerve || '').includes(val)) : M.filter(e => rootsOf(e.id).has(val));
  const title = kind === 'nerve' ? `由「${val}」支配的肌肉` : val.startsWith('CN') ? `由 ${val} 支配的肌肉` : val === '后支' ? '由脊神经后支分节支配的肌肉' : `有 ${val} 节段参与支配的肌肉（肌节）`;
  $('#nfResult').innerHTML = `<p><b>${esc(title)}</b>（${list.length}）</p><div class="links">${list.map(e => `<button type="button" class="lnk" data-lentry="${e.id}">${esc(e.zh.replace(/（.*?）/, ''))}<small> ${esc(FACTS[e.id]?.roots || '')}</small></button>`).join('')}</div>
    <p class="hint">模型上已用蓝色标出全部。${kind === 'root' && !val.startsWith('CN') ? '同一节段受损时，这些肌肉可能一起变弱（肌节检查的原理）；但多数肌肉由 2–3 个节段共同支配。' : ''}</p>`;
  const items = list.map(e => ({ e, side: null, re: null }));
  await C.paint({ P: meshesOf(items), S: [], A: [], frame: true });
  if (kind === 'nerve') C.showNerve?.(val);
}

// ───────── 专题课程 ─────────
let lesson = null, step = 0;
const LESSONS = () => window.LESSONS || [];
function renderLessonList() {
  $('#lsList').innerHTML = LESSONS().map(l => `<button type="button" class="lesson" data-lesson="${l.id}"><b>${esc(l.zh)}</b><span>${esc(l.intro)}</span><small>${l.steps.length} 步</small></button>`).join('');
}
function refItems(list, step) {
  // 课程里的结构：肌肉条目 id，或「系统:英文名」（骨、韧带等）
  const out = [];
  for (const it of list || []) {
    if (it.includes(':')) { const [, base] = it.split(':'); out.push({ base, side: step.side || null }); }
    else { const e = (window.MUSCLES || []).find(x => x.id === it); if (e) out.push({ e, side: step.side || null, re: null }); }
  }
  return out;
}
function lessonMeshes(items) {
  const ent = items.filter(x => x.e), bases = items.filter(x => x.base);
  return [...meshesOf(ent), ...C.meshes.filter(m => bases.some(b => m.userData.base === b.base && (!b.side || !m.userData.side || m.userData.side === b.side)))];
}
export async function startLesson(id, k = 0) {
  lesson = LESSONS().find(l => l.id === id); if (!lesson) return;
  step = Math.max(0, Math.min(lesson.steps.length - 1, k));
  C.closeSideMobile();
  await showStep();
}
async function showStep() {
  const st = lesson.steps[step], n = lesson.steps.length;
  for (const s of st.sys || []) await C.ensureSystem(s);
  const P = lessonMeshes(refItems(st.P, st)), S = lessonMeshes(refItems(st.S, st)), A = lessonMeshes(refItems(st.A, st));
  if (st.view) C.view(st.view);
  const deep = (st.sys || []).includes('joints');   // 韧带、半月板在骨头里面：把骨头也淡化，镜头对准重点
  await C.paint({ P, S, A, frame: !st.view, fade: st.fade !== false, fadeSys: deep ? ['muscular', 'skeletal', 'joints'] : ['muscular'], frameOn: deep && P.length ? P : null });
  const mv = st.move && MOVES.get(st.move);
  C.openLearnInfo(`
    <div class="ls-top"><span class="hint">专题课程 · ${esc(lesson.zh)}</span><span class="hint">${step + 1} / ${n}</span></div>
    <div class="ls-prog"><i style="width:${(step + 1) / n * 100}%"></i></div>
    <h2 style="margin:10px 0 6px">${esc(st.t)}</h2>
    ${st.x.split('\n').map(p => `<p class="ls-text">${esc(p)}</p>`).join('')}
    ${(P.length || S.length || A.length) ? `<div class="legend">${P.length ? '<span><i class="sw-P"></i>本步重点</span>' : ''}${S.length ? '<span><i class="sw-S"></i>相关结构</span>' : ''}${A.length ? '<span><i class="sw-A"></i>对照 / 拮抗</span>' : ''}</div>` : ''}
    <div class="row">${mv ? `<button type="button" data-lsmove="${mv.id}">看「${esc(mv.zh.replace(/（.*?）/, ''))}」的动作反查</button>` : ''}
      ${(st.P || []).filter(x => !x.includes(':')).slice(0, 3).map(id => { const e = (window.MUSCLES || []).find(m => m.id === id); return e ? `<button type="button" class="lnk" data-lentry="${e.id}">${esc(e.zh.replace(/（.*?）/, ''))} 详情</button>` : ''; }).join('')}</div>
    <div class="ls-nav"><button type="button" data-lsstep="-1" ${step === 0 ? 'disabled' : ''}>← 上一步</button>
      ${step < n - 1 ? '<button type="button" class="primary" data-lsstep="1">下一步 →</button>' : '<button type="button" class="primary" data-lsend>完成课程 ✓</button>'}</div>
    ${step === n - 1 && lesson.refs ? `<p class="hint" style="margin-top:14px">延伸阅读：${lesson.refs.map(r => `<a href="${esc(r[1])}" target="_blank" rel="noopener">${esc(r[0])}</a>`).join(' · ')}</p>` : ''}
    <p class="hint" style="margin-top:12px">可以随时转动、缩放模型，或点选结构；点「下一步」会重新标出本步的重点。</p>`);
}

// ───────── 面板 ─────────
function showSection(k) {
  document.querySelectorAll('#pane-learn .lsec').forEach(s => s.classList.toggle('on', s.dataset.sec === k));
  document.querySelectorAll('#learnNav button').forEach(b => b.classList.toggle('on', b.dataset.sec === k));
}
function refsHTML() {
  const R = window.REFERENCES || [];
  return `<p class="hint">本系统的解剖、确认动作和训练内容是整理初稿，没有经过专业审校。下面是整理时对照的资料，有疑问时以它们为准；每个肌肉条目底部也有「查证」链接，直接搜索该肌肉。</p>
    ${R.map(g => `<h4 class="sec">${esc(g.zh)}</h4><ul class="refs">${g.items.map(r => `<li>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>` : `<b>${esc(r.name)}</b>`}${r.note ? `<span>${esc(r.note)}</span>` : ''}</li>`).join('')}</ul>`).join('')}`;
}
export function initLearn(ctx) {
  C = ctx; buildIndex();
  renderMoveList(); renderLessonList(); renderFilters();
  $('#refBody').innerHTML = refsHTML();
  const onClick = e => {
    const t = e.target.closest('button'); if (!t) return;
    const d = t.dataset;
    if (d.sec) showSection(d.sec);
    if (d.move) lookupMove(d.move, isSided(MOVES.get(d.move)) ? curSide : 'r');
    if (d.mvside) lookupMove(curMove, d.mvside);
    if (d.mvplay != null) playDemo(d.mvplay, curSide);
    if (d.mvclear != null) { C.clearPaint(); curMove = null; renderMoveList(); C.closeInfo(); }
    if (d.lentry) C.openEntry(d.lentry);
    if (d.lex) C.openExercise(d.lex);
    if (d.lesson) startLesson(d.lesson);
    if (d.lsstep) { step += +d.lsstep; showStep(); }
    if (d.lsend != null) { lesson = null; C.clearPaint(); C.closeInfo(); }
    if (d.lsmove) lookupMove(d.lsmove, 'r');
  };
  $('#pane-learn').addEventListener('click', onClick);
  $('#infoBody').addEventListener('click', onClick);   // 课程、反查结果和肌肉详情里的「参与的动作」都显示在详情面板
  $('#nfNerve').onchange = e => { $('#nfRoot').value = ''; showFilter('nerve', e.target.value); };
  $('#nfRoot').onchange = e => { $('#nfNerve').value = ''; showFilter('root', e.target.value); };
  window.__learn = { lookupMove, resolveMove, startLesson, rootsOf, movesOf, MOVES };
}
// 给肌肉详情面板用：「参与的动作」
export function entryMovesHTML(id) {
  const xs = movesOf(id); if (!xs.length) return '';
  const seen = new Set(), row = k => xs.filter(x => x.role === k && !seen.has(x.code) && seen.add(x.code)).map(x => {
    const mv = MOVES.get(x.code); if (!mv) return '';
    const dir = x.dir === 'I' ? '（转向同侧）' : x.dir === 'C' ? '（转向对侧）' : '';
    const part = x.re ? `<small>（${esc(x.re.source.replace(/\\/g, '').split('|').join(' / '))}）</small>` : '';
    return `<button type="button" class="lnk" data-move="${x.code}">${esc(mv.zh.replace(/（.*?）/, ''))}${dir}${part}</button>`;
  }).join('');
  const P = row('P'), S = row('S');
  return `<dt>参与的动作</dt><dd>${P ? `<div class="links"><span class="tag tP">主动肌</span>${P}</div>` : ''}${S ? `<div class="links"><span class="tag tS">协同肌</span>${S}</div>` : ''}<p class="hint" style="margin:4px 0 0">点动作 → 看这个动作还有哪些肌肉参与、谁是拮抗肌。</p></dd>`;
}
