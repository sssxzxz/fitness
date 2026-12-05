// 身体观察系统 · Cloudflare Worker（线上版）
// 静态页面与模型由 Workers 静态资源直接提供；这里只处理 /api/* 与 /media/*。
// 数据：D1（记录、训练、自定义说明），按登录邮箱分开保存。
// 媒体：绑定了 R2（BUCKET）就用 R2；否则用 KV（MEDIA），单个文件上限 25MB。
// 身份：只认 Cloudflare Access 签发的 JWT（ACCESS_TEAM_DOMAIN + ACCESS_AUD）。没配置时数据接口一律拒绝。

const COLL = new Set(['logs', 'workouts']);
const MEDIA_EXT = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' };
const KV_MAX = 25 * 1024 * 1024;
const R2_MAX = 95 * 1024 * 1024; // 免费版单次请求体上限约 100MB

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

// ---------- Cloudflare Access JWT ----------
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
let certCache = { at: 0, keys: [] };
async function accessKeys(team) {
  if (Date.now() - certCache.at < 3600e3 && certCache.keys.length) return certCache.keys;
  const r = await fetch(`https://${team}/cdn-cgi/access/certs`);
  const { keys } = await r.json();
  certCache = { at: Date.now(), keys };
  return keys;
}
function tokenOf(req) {
  const h = req.headers.get('Cf-Access-Jwt-Assertion');
  if (h) return h;
  const m = /(?:^|;\s*)CF_Authorization=([^;]+)/.exec(req.headers.get('Cookie') || '');
  return m && m[1];
}
async function whoami(req, env) {
  if (env.INSECURE_DEV_NO_AUTH === '1') return 'dev@local';
  const team = (env.ACCESS_TEAM_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/$/, ''), aud = env.ACCESS_AUD;
  if (!team || !aud) throw new HttpErr(503, '登录保护（Cloudflare Access）尚未配置，数据接口已关闭');
  const tok = tokenOf(req);
  if (!tok) throw new HttpErr(401, '未登录');
  const [h, p, s] = tok.split('.');
  if (!s) throw new HttpErr(401, '登录凭证无效');
  const head = JSON.parse(new TextDecoder().decode(b64u(h)));
  const body = JSON.parse(new TextDecoder().decode(b64u(p)));
  let jwk = (await accessKeys(team)).find(k => k.kid === head.kid);
  if (!jwk) { certCache.at = 0; jwk = (await accessKeys(team)).find(k => k.kid === head.kid); }
  if (!jwk) throw new HttpErr(401, '登录凭证无效');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(s), new TextEncoder().encode(h + '.' + p));
  const auds = [].concat(body.aud || []);
  if (!ok || !auds.includes(aud) || body.iss !== `https://${team}` || !(body.exp * 1000 > Date.now()) || !body.email)
    throw new HttpErr(401, '登录凭证无效或已过期');
  return String(body.email).toLowerCase();
}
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
async function api(req, env, url) {
  const p = decodeURIComponent(url.pathname), seg = p.split('/'), m = req.method;
  const owner = await whoami(req, env);

  if (p.startsWith('/media/') && (m === 'GET' || m === 'HEAD')) return serveMedia(req, env, owner, p.slice(7));
  if (p === '/api/whoami') return json({ email: owner });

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
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) {
      try { return await api(req, env, url); }
      catch (e) { return json({ error: e.message || String(e) }, e.status || 500); }
    }
    return env.ASSETS.fetch(req);
  },
};
