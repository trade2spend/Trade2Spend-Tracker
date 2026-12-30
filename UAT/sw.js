const CACHE = 't2s-uat-v1';

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { self.clients.claim(); });

self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.title || 'Trade2Spend', {
    body: d.body || 'New update',
    icon: '../logo.png',
    badge: '../logo.png',
    tag: d.tag || 't2s-notif',
    renotify: true,
    data: { url: d.url || './uat.html#updates' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data || {}).url || './uat.html';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
      const w = ws.find(c => c.url.includes('trade2spend') || c.url.includes('app.trade2spend') || c.url.includes('uat.html'));
      if (w) { w.navigate(url).then(() => w.focus()); return; }
      return clients.openWindow(url);
    })
  );
});
