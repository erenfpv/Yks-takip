// Service worker'ın bildirim bölümü; vite.config.ts içinden eklenir. Gönderen: bildirim/worker.js
self.addEventListener('push', (olay) => {
  let veri = {};
  try {
    veri = olay.data.json().data ?? {};
  } catch {
    // Boş ya da tanınmayan bildirim: tarayıcı yine de bir şey gösterilmesini ister.
  }
  olay.waitUntil(
    self.registration.showNotification(veri.baslik || 'YKS Takip', {
      body: veri.metin || '',
      icon: 'icon-192.png',
      tag: veri.etiket,
      lang: 'tr',
    }),
  );
});

self.addEventListener('notificationclick', (olay) => {
  olay.notification.close();
  olay.waitUntil(
    (async () => {
      const pencereler = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const acik = pencereler.find((p) => p.url.startsWith(self.registration.scope));
      // Uygulama zaten Haftalık Programım ile açılır; açıksa oraya geçmesi söylenir.
      if (!acik) return self.clients.openWindow(self.registration.scope);
      acik.postMessage({ tur: 'programi-ac' });
      return acik.focus();
    })(),
  );
});
