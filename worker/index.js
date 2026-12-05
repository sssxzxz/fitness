// 身体观察系统 · Cloudflare Worker（线上版）
// 静态页面与模型由 Workers 静态资源直接提供；这里只处理 /api/* 与 /media/*。
// 数据：D1（记录、训练、自定义说明），按登录邮箱分开保存。
// 媒体：绑定了 R2（BUCKET）就用 R2；否则用 KV（MEDIA），单个文件上限 25MB。
// 访问：页面和 3D 模型公开；个人数据接口（/api/*、/media/*）要先用密码登录（APP_PASSWORD）。
// 没登录的访客照常使用，记录只存在他自己的浏览器里。没设置密码时，所有人都是访客。

const COLL = new Set(['logs', 'workouts']);
const MEDIA_EXT = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' };
const KV_MAX = 25 * 1024 * 1024;
const R2_MAX = 95 * 1024 * 1024; // 免费版单次请求体上限约 100MB

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

// ---------- 密码登录 ----------
// 密码保存在 Cloudflare 的加密变量 APP_PASSWORD 里（在控制台设置，不进代码库）。
// 登录后发一个 30 天有效的签名 Cookie；改密码后旧的登录全部失效。
const COOKIE = '__Host-bo_session', SESSION_DAYS = 30, OWNER = 'me';
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sameBytes = (a, b) => { a = new Uint8Array(a); b = new Uint8Array(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; };
async function hmacKey(env) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('body-observer-session:' + env.APP_PASSWORD));
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function sign(env, msg) { return b64u(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(msg))); }
async function makeSession(env) {
  const exp = Date.now() + SESSION_DAYS * 86400e3, body = `${OWNER}.${exp}`;
  return `${body}.${await sign(env, body)}`;
}
function cookieOf(req, name) {
  const m = new RegExp('(?:^|;\\s*)' + name.replace(/[$]/g, '\\$&') + '=([^;]+)').exec(req.headers.get('Cookie') || '');
  return m && decodeURIComponent(m[1]);
}
async function sessionOwner(req, env) {
  if (env.INSECURE_DEV_NO_AUTH === '1') return OWNER;
  if (!env.APP_PASSWORD) return null;
  const v = cookieOf(req, COOKIE); if (!v) return null;
  const [who, exp, sig] = v.split('.');
  if (!who || !(+exp > Date.now()) || !sig) return null;
  return sameBytes(enc.encode(sig), enc.encode(await sign(env, `${who}.${exp}`))) ? who : null;
}
const setCookie = (val, maxAge) => `${COOKIE}=${val}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

async function login(req, env) {
  if (!env.APP_PASSWORD) return json({ error: '还没有设置登录密码（APP_PASSWORD）' }, 503);
  const ip = req.headers.get('CF-Connecting-IP') || 'x', rk = `login-fail:${ip}`;
  const fails = env.MEDIA ? +(await env.MEDIA.get(rk) || 0) : 0;
  if (fails >= 10) return json({ error: '尝试次数太多，请 15 分钟后再试' }, 429);
  let pw = '';
  try { pw = String((await readJson(req, 4096)).password || ''); } catch {}
  const [a, b] = await Promise.all([pw, env.APP_PASSWORD].map(x => crypto.subtle.digest('SHA-256', enc.encode(x))));
  if (!sameBytes(a, b)) {
    if (env.MEDIA) await env.MEDIA.put(rk, String(fails + 1), { expirationTtl: 900 });
    return json({ error: '密码不对' }, 401);
  }
  return new Response('{}', { headers: { 'Content-Type': 'application/json', 'Set-Cookie': setCookie(await makeSession(env), SESSION_DAYS * 86400) } });
}

function loginPage(env, next) {
  const ready = !!env.APP_PASSWORD;
  return new Response(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>登录 · 身体观察</title><link rel="icon" href="data:,">
<style>:root{--bg:#14171c;--panel:#1c2027;--line:#323a46;--txt:#e6e9ee;--mut:#9aa4b2;--acc:#4fb3ff;--red:#ef5350}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--txt);font:15px/1.6 -apple-system,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif}
form{width:min(340px,90vw);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:28px 24px}
h1{font-size:20px;margin:0 0 4px}p{margin:0 0 18px;color:var(--mut);font-size:13px}
input{width:100%;font:inherit;color:var(--txt);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin-bottom:12px}
input:focus{outline:2px solid var(--acc);border-color:transparent}
button{width:100%;font:inherit;font-weight:600;color:#04121f;background:var(--acc);border:0;border-radius:8px;padding:10px;cursor:pointer}button:disabled{opacity:.5}
#err{color:var(--red);font-size:13px;min-height:1.4em;margin-top:10px}</style></head><body>
<form id="f"><h1>身体观察</h1><p>${ready ? '站长登录后，记录会保存到云端，电脑和手机共用。30 天内不用再输密码。' : '还没有设置登录密码：请在 Cloudflare 控制台给 Worker 添加加密变量 APP_PASSWORD。'}</p>
<input id="pw" type="password" autocomplete="current-password" placeholder="密码" ${ready ? 'autofocus' : 'disabled'} required>
<button ${ready ? '' : 'disabled'}>登录</button><div id="err"></div><p style="margin:14px 0 0"><a href="/" style="color:var(--acc)">不登录，直接浏览 →</a></p></form>
<script>const next=${JSON.stringify(next)};document.getElementById('f').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button'),err=document.getElementById('err');b.disabled=true;err.textContent='';
try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:document.getElementById('pw').value})});
if(r.ok){location.replace(next);return}err.textContent=(await r.json().catch(()=>({}))).error||'登录失败'}catch{err.textContent='网络错误，请重试'}b.disabled=false};</script></body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' } });
}
const safeNext = n => (typeof n === 'string' && /^\/(?![\/\\])/.test(n)) ? n : '/';
class HttpErr extends Error { constructor(status, msg) { super(msg); this.status = status; } }

// ---------- D1 ----------
let schemaReady = false;
async function db(env) {
  if (!schemaReady) {
    await env.DB.batch([
      env.DB.prepare('CREATE TABLE IF NOT EXISTS items (owner TEXT NOT NULL, coll TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (owner, coll, id))'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS custom (owner TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (owner, k))'),
    ]);
    schemaReady = true;
  }
  return env.DB;
}
async function readJson(req, limit = 5e6) {
  const t = await req.text();
  if (t.length > limit) throw new HttpErr(413, '内容过大');
  return JSON.parse(t);
}

// ---------- 媒体 ----------
const extOf = n => (/\.[^.\/\\]+$/.exec(n) || [''])[0].toLowerCase();
const safeName = n => /^[\w一-鿿.-]{1,120}$/.test(n) && !n.startsWith('.');
const mkey = (owner, name) => `m:${owner}:${name}`;
function stamp() { const d = new Date().toISOString(); return d.slice(0, 10).replace(/-/g, '') + '-' + d.slice(11, 19).replace(/:/g, ''); }

async function upload(req, env, owner, url) {
  const orig = url.searchParams.get('name') || 'file', ext = extOf(orig);
  if (!MEDIA_EXT[ext]) return json({ error: '只支持视频或图片' }, 400);
  const n = +req.headers.get('Content-Length') || 0, max = env.BUCKET ? R2_MAX : KV_MAX;
  if (n <= 0) return json({ error: '文件为空' }, 400);
  if (n > max) return json({ error: `线上版单个文件不能超过 ${max / 1048576 | 0}MB，可以先压缩，或改用视频链接` }, 413);
  let name;
  if (url.searchParams.get('keep') === '1' && safeName(orig)) name = orig;   // 迁移旧数据时保留原文件名
  else {
    const stem = orig.slice(0, orig.length - ext.length).split(/[\\/]/).pop().replace(/[^\w一-鿿-]+/g, '_').slice(0, 40) || 'file';
    name = `${stamp()}-${stem}${ext}`;
  }
  if (env.BUCKET) await env.BUCKET.put(mkey(owner, name), req.body, { httpMetadata: { contentType: MEDIA_EXT[ext] } });
  else {
    const buf = await req.arrayBuffer();
    if (buf.byteLength > KV_MAX) return json({ error: '文件超过 25MB' }, 413);
    await env.MEDIA.put(mkey(owner, name), buf, { metadata: { type: MEDIA_EXT[ext], size: buf.byteLength } });
  }
  return json({ src: 'media/' + name, name });
}

function parseRange(h, size) {
  const m = /bytes=(\d*)-(\d*)/.exec(h || '');
  if (!m || !(m[1] || m[2])) return null;
  let start = m[1] ? +m[1] : Math.max(0, size - +m[2]);
  let end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return start > end ? 'bad' : { start, end };
}

async function serveMedia(req, env, owner, name) {
  if (!safeName(name)) return new Response('not found', { status: 404 });
  const key = mkey(owner, name), type = MEDIA_EXT[extOf(name)] || 'application/octet-stream';
  const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=86400' };
  if (env.BUCKET) {
    const head = await env.BUCKET.head(key);
    if (head) {
      const r = parseRange(req.headers.get('Range'), head.size);
      if (r === 'bad') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${head.size}` } });
      const obj = await env.BUCKET.get(key, r ? { range: { offset: r.start, length: r.end - r.start + 1 } } : {});
      if (r) return new Response(obj.body, { status: 206, headers: { ...base, 'Content-Range': `bytes ${r.start}-${r.end}/${head.size}`, 'Content-Length': String(r.end - r.start + 1) } });
      return new Response(obj.body, { headers: { ...base, 'Content-Length': String(head.size) } });
    }
  }
  if (!env.MEDIA) return new Response('not found', { status: 404 });
  const buf = await env.MEDIA.get(key, 'arrayBuffer');
  if (!buf) return new Response('not found', { status: 404 });
  const r = parseRange(req.headers.get('Range'), buf.byteLength);
  if (r === 'bad') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.byteLength}` } });
  if (r) return new Response(buf.slice(r.start, r.end + 1), { status: 206, headers: { ...base, 'Content-Range': `bytes ${r.start}-${r.end}/${buf.byteLength}` } });
  return new Response(buf, { headers: base });
}

async function deleteMedia(env, owner, name) {
  if (!safeName(name)) return;
  if (env.BUCKET) await env.BUCKET.delete(mkey(owner, name));
  if (env.MEDIA) await env.MEDIA.delete(mkey(owner, name));
}

// ---------- 路由 ----------
async function api(req, env, url, owner) {
  const p = decodeURIComponent(url.pathname), seg = p.split('/'), m = req.method;

  if (p.startsWith('/media/') && (m === 'GET' || m === 'HEAD')) return serveMedia(req, env, owner, p.slice(7));
  if (p === '/api/whoami') return json({ user: owner });

  if (seg[1] === 'api' && COLL.has(seg[2])) {
    const D = await db(env), coll = seg[2];
    if (seg.length === 3 && m === 'GET') {
      const { results } = await D.prepare('SELECT data FROM items WHERE owner = ? AND coll = ? ORDER BY updated').bind(owner, coll).all();
      return json(results.map(r => JSON.parse(r.data)));
    }
    if (seg.length === 3 && m === 'POST') {
      const it = await readJson(req);
      if (!it || !it.id) return json({ error: 'no id' }, 400);
      await D.prepare('INSERT INTO items (owner, coll, id, data, updated) VALUES (?, ?, ?, ?, ?) ON CONFLICT (owner, coll, id) DO UPDATE SET data = excluded.data, updated = excluded.updated')
        .bind(owner, coll, String(it.id), JSON.stringify(it), Date.now()).run();
      return json({});
    }
    if (seg.length === 4 && m === 'DELETE') {
      await D.prepare('DELETE FROM items WHERE owner = ? AND coll = ? AND id = ?').bind(owner, coll, seg[3]).run();
      return json({});
    }
  }
  if (p === '/api/custom') {
    const D = await db(env);
    if (m === 'GET') {
      const { results } = await D.prepare('SELECT k, v FROM custom WHERE owner = ?').bind(owner).all();
      return json(Object.fromEntries(results.map(r => [r.k, JSON.parse(r.v)])));
    }
    if (m === 'POST') {
      const { key, value } = await readJson(req);
      if (!key) return json({ error: 'no key' }, 400);
      if (value == null) await D.prepare('DELETE FROM custom WHERE owner = ? AND k = ?').bind(owner, key).run();
      else await D.prepare('INSERT INTO custom (owner, k, v) VALUES (?, ?, ?) ON CONFLICT (owner, k) DO UPDATE SET v = excluded.v').bind(owner, key, JSON.stringify(value)).run();
      return json({});
    }
  }
  if (p === '/api/upload' && m === 'POST') return upload(req, env, owner, url);
  if (p.startsWith('/api/media/') && m === 'DELETE') { await deleteMedia(env, owner, p.slice(11)); return json({}); }
  return json({}, 405);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p === '/api/login' && req.method === 'POST') return await login(req, env);
      if (p === '/api/logout') return new Response(null, { status: 302, headers: { Location: '/login', 'Set-Cookie': setCookie('', 0) } });
      const owner = await sessionOwner(req, env);
      if (p === '/login') return owner ? Response.redirect(url.origin + '/', 302) : loginPage(env, safeNext(url.searchParams.get('next')));
      if (p === '/api/session') return json({ online: true, loggedIn: !!owner });
      // 个人数据（记录、训练、自定义说明、上传的视频图片）必须登录；其余页面和模型公开
      if (p.startsWith('/api/') || p.startsWith('/media/')) {
        if (!owner) return json({ error: '未登录', guest: true }, 401);
        return await api(req, env, url, owner);
      }
      if (p === '/import.html' || p === '/import') {
        if (!owner) return new Response(null, { status: 302, headers: { Location: '/login?next=%2Fimport.html', 'Cache-Control': 'no-store' } });
      }
      const res = await env.ASSETS.fetch(req);
      const out = new Response(res.body, res);
      if (!/^\/(models|vendor)\//.test(p)) out.headers.set('Cache-Control', 'no-cache');
      return out;
    } catch (e) { return json({ error: e.message || String(e) }, e.status || 500); }
  },
};
