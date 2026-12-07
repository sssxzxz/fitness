// 离线缓存（添加到主屏幕后像 App 一样用；没网时也能打开学解剖）
// - 页面、脚本、数据：先用缓存秒开，同时在后台从网上取新版（下次打开就是新版）
// - 3D 模型（体积大、很少变）：有缓存就直接用
// - 个人数据（/api/*、/media/*）：永远走网络，不缓存
const VERSION = 'v2.8';
const SHELL = 'bo-shell-' + VERSION;
const MODELS = 'bo-models-1';   // 模型文件更新时才改这个名字

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(['./', './index.html', './style.css', './app.js', './manifest.webmanifest'])).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL && k !== MODELS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const p = url.pathname;
  if (p.startsWith('/api/') || p.startsWith('/media/') || p.startsWith('/login') || p.endsWith('/sw.js')) return;
  if (p.includes('/models/')) { e.respondWith(cacheFirst(req, MODELS)); return; }
  e.respondWith(staleWhileRevalidate(req, e));
});

async function cacheFirst(req, name) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.status === 200) c.put(req, res.clone());
  return res;
}
async function staleWhileRevalidate(req, e) {
  const c = await caches.open(SHELL), url = new URL(req.url);
  const key = req.mode === 'navigate' && (url.pathname === '/' || url.pathname.endsWith('/index.html')) ? './' : req;
  const hit = await c.match(key, { ignoreSearch: req.mode === 'navigate' });
  const net = fetch(req).then(res => {
    // 只缓存正常的页面 / 文件；没登录被跳到登录页之类的不缓存
    if (res.ok && res.status === 200 && !res.redirected) c.put(key, res.clone());
    return res;
  }).catch(() => hit || Response.error());
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  return net;
}

// 页面请求「下载全部模型供离线使用」
self.addEventListener('message', e => {
  if (e.data?.type !== 'cache-models') return;
  e.waitUntil((async () => {
    const c = await caches.open(MODELS), list = e.data.urls || [];
    let done = 0;
    for (const u of list) {
      try { if (!(await c.match(u))) { const r = await fetch(u); if (r.ok) await c.put(u, r); } } catch {}
      done++;
      e.source?.postMessage({ type: 'cache-progress', done, total: list.length });
    }
  })());
});
