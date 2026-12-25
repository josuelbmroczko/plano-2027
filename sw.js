// Service worker: deixa o app abrir sem internet.
// Estratégia "rede primeiro": com internet sempre pega a versão nova; sem internet usa a cópia guardada.
const CACHE = 'plano2027-v6';
const ARQUIVOS = [
  '/', '/index.html', '/css/app.css', '/manifest.webmanifest',
  '/js/app.js', '/js/api.js', '/js/rules.js', '/js/help.js', '/js/data.js', '/js/util.js',
  '/js/rotina.js', '/js/taco.js', '/js/alimentos.js', '/js/prato.js', '/js/hoje.js', '/js/avisos.js', '/js/fisico.js', '/js/jogo.js', '/js/amigo.js', '/js/trilha.js', '/js/efeitos.js', '/fonts/bricolage.woff2',
  '/icons/icon-192.png', '/icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return; // dados pessoais não vão para o cache
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copia));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('/index.html'))),
  );
});

/* ---------- Avisos ---------- */

self.addEventListener('push', (e) => {
  let a = {};
  try { a = e.data.json(); } catch { /* aviso sem conteúdo */ }
  e.waitUntil(self.registration.showNotification(a.titulo || 'Plano 2027', {
    body: a.corpo || '', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', lang: 'pt-BR',
    tag: a.id && a.id.startsWith('agua') ? 'agua' : a.id || 'plano', // água nova troca a antiga
    renotify: true, // sem isto, o aviso que troca outro chega mudo
    requireInteraction: !!a.fixo, // refeição fica na tela do notebook até você ver
    data: { url: a.url || '/#/hoje', dia: a.data, agua: a.agua }, actions: a.acoes || [],
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { url, dia, agua } = e.notification.data || {};
  e.waitUntil(e.action === 'agua' && dia ? beberAgua(dia, agua || 0.5) : abrir(url || '/#/hoje'));
});

async function abrir(url) {
  const [janela] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (!janela) return self.clients.openWindow(url);
  janela.postMessage({ abrir: url });
  return janela.focus();
}

// Botão "Bebi…" do aviso: registra sem abrir o app
async function beberAgua(data, litros) {
  try {
    const res = await fetch('/api/planilha', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'addDay', payload: { data, op: crypto.randomUUID(), somar: { agua: litros } } }),
    });
    if (!(await res.json()).ok) throw new Error();
    (await self.clients.matchAll({ type: 'window' })).forEach((c) => c.postMessage({ atualizar: true }));
  } catch {
    await self.registration.showNotification('A água não foi registrada', { body: 'Toque para abrir o app e registrar.', icon: '/icons/icon-192.png', tag: 'agua', data: { url: '/#/hoje' } });
  }
}
