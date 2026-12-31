/* Guarda la página en el aparato para que abra sin internet. Con conexión, siempre se busca primero la versión nueva. */
const V = '2d01bfa50b', CAJA = 'pgn-' + V, LETRAS = 'letras-1';
const TODO = ['./', 'icono.svg', 'manifest.webmanifest', ...['base', 'preguntas', 'comport', 'tarjetas', 'lecciones', 'cuadernos', 'codigo'].map(x => 'datos/' + x + '.json?v=' + V)];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CAJA);
  await Promise.all(TODO.map(async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' ' + r.status); await c.put(u, r); }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pgn-') && k !== CAJA) await caches.delete(k);
  await self.clients.claim();
})()));

/* La página: primero la red, con cinco segundos de espera; si no hay, la copia guardada. */
async function pagina(url) {
  const copia = () => caches.open(CAJA).then(c => c.match('./'));
  const corte = new AbortController(), t = setTimeout(() => corte.abort(), 5000);
  try {
    const r = await fetch(url, { signal: corte.signal, cache: 'no-cache' }); clearTimeout(t);
    if (r.ok) return r.redirected ? new Response(await r.blob(), { headers: r.headers }) : r;
    return (await copia()) || r;
  } catch (e) { return (await copia()) || new Response('Sin conexión. Vuelve a intentarlo cuando tengas internet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), raiz = new URL('./', self.location.href);
  if (r.method !== 'GET') return;
  if (u.origin === raiz.origin && u.pathname.startsWith(raiz.pathname)) {
    if (r.mode === 'navigate') { if (u.pathname === raiz.pathname || u.pathname === raiz.pathname + 'index.html') e.respondWith(pagina(r.url)); return; }
    e.respondWith(caches.open(CAJA).then(c => c.match(r)).then(x => x || fetch(r)));
  } else if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => { const c = await caches.open(LETRAS), x = await c.match(r); if (x) return x; const n = await fetch(r); if (n.ok) c.put(r, n.clone()); return n; })());
  }
});
