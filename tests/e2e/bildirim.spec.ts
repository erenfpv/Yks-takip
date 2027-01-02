import { expect, test, type Page } from '@playwright/test';
import { bolum, programliAc, satir } from './programYardim';
import { cevrimdisiHazir, davetKodunuKur, esitlendi, sekme, sunucudaki, sunucudanSil } from './yardim';

test.beforeAll(() => davetKodunuKur());
// Hafif "headless shell" bildirimi hiç göstermez; bu dosya tam Chromium ile çalışır.
test.use({ channel: 'chromium' });

const ayarlar = (p: Page) => p.getByRole('dialog', { name: 'Ayarlar' });
const bildirimler = (p: Page) => ayarlar(p).getByRole('region', { name: 'Bildirimler' });
const kart = (p: Page) => bolum(p, 'Bildirimleri aç');
const ayarlariAc = (p: Page) => p.getByRole('button', { name: 'Ayarlar', exact: true }).click();
const gorunen = (p: Page) =>
  p.evaluate(async () => {
    const k = await navigator.serviceWorker.ready;
    return (await k.getNotifications()).map((b) => [b.title, b.body]);
  });

/** Firebase'in bildirim sunucusu ve tarayıcının abonelik hizmeti taklit edilir; testler dışarıya istek atmaz. */
async function sunucuyuTaklitEt(p: Page) {
  const kayitli: string[] = [];
  await p.context().route(/firebaseinstallations\.googleapis\.com/, async (r) => {
    const istek = r.request();
    if (istek.method() === 'DELETE') return r.fulfill({ status: 200, json: {} });
    const { fid } = istek.postDataJSON() as { fid?: string };
    const jeton = { token: 'ornek', expiresIn: '604800s' };
    return r.fulfill({ status: 200, json: fid ? { fid, refreshToken: 'ornek', authToken: jeton } : jeton });
  });
  await p.context().route(/fcmregistrations\.googleapis\.com/, async (r) => {
    const fid = await kimlik(p);
    kayitli.push(fid);
    return r.fulfill({ status: 200, json: { name: `projects/demo-yks/registrations/${fid}` } });
  });
  await p.addInitScript(() => {
    let acik = localStorage.getItem('test:abone') === '1';
    const abone = () => ({
      endpoint: 'https://ornek.test/1',
      getKey: () => new Uint8Array([1, 2, 3]).buffer,
      async unsubscribe() {
        acik = false;
        localStorage.removeItem('test:abone');
        return true;
      },
    });
    PushManager.prototype.getSubscription = async () => {
      // Bir sonraki okuma ağır işler: araya başka dokunuş girebilsin.
      if (localStorage.getItem('test:yavas') === '1') {
        localStorage.setItem('test:yavas', 'suruyor');
        await new Promise((r) => setTimeout(r, 1500));
        localStorage.setItem('test:yavas', 'bitti');
      }
      return (acik ? abone() : null) as unknown as PushSubscription;
    };
    PushManager.prototype.subscribe = async () => {
      acik = true;
      localStorage.setItem('test:abone', '1');
      return abone() as unknown as PushSubscription;
    };
  });
  return kayitli;
}
/** Kayıt isteği kimliği taşımaz; tarayıcının kendi deposundan okunur. */
async function kimlik(p: Page): Promise<string> {
  return p.evaluate(
    () =>
      new Promise<string>((al, olmadi) => {
        const ac = indexedDB.open('firebase-installations-database');
        ac.onerror = () => olmadi(ac.error);
        ac.onsuccess = () => {
          const oku = ac.result.transaction('firebase-installations-store').objectStore('firebase-installations-store').getAll();
          oku.onsuccess = () => al((oku.result as { fid: string }[])[0]!.fid);
        };
      }),
  );
}

test('bildirim: kart bir kez çıkar, açınca örnek gösterilir, seçim saklanır, kapatılır', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  const kayitli = await sunucuyuTaklitEt(page);
  await programliAc(page);
  await kart(page).getByRole('button', { name: 'Ayarlar’a git' }).click();
  await expect(bildirimler(page)).toContainText('Yalnızca telefonda açman yeterli.');
  await bildirimler(page).getByRole('button', { name: 'Bildirimleri aç' }).click();
  const aksam = bildirimler(page).getByRole('checkbox', { name: '17.30' });
  const gece = bildirimler(page).getByRole('checkbox', { name: '23.00' });
  await expect(aksam).toBeChecked();
  await expect(gece).toBeChecked();
  expect(await gorunen(page)).toEqual([['Örnek bildirim', 'Bildirimlerin böyle görünecek.']]);
  expect(kayitli).toHaveLength(1);
  await aksam.click();
  await expect(aksam).not.toBeChecked();
  await esitlendi(page);

  await page.reload();
  await expect(satir(page, 'Örnek test')).toBeVisible();
  await expect(kart(page)).toHaveCount(0);
  await ayarlariAc(page);
  await expect(aksam).not.toBeChecked();
  await expect(gece).toBeChecked();
  await bildirimler(page).getByRole('button', { name: 'Bu cihazda kapat' }).click();
  await expect(bildirimler(page).getByRole('button', { name: 'Bildirimleri aç' })).toBeEnabled();
  await page.reload();
  await expect(satir(page, 'Örnek test')).toBeVisible();
  await ayarlariAc(page);
  await expect(bildirimler(page).getByRole('button', { name: 'Bildirimleri aç' })).toBeEnabled();
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('açılışta kayıt tazelenirken kapatılan bildirim kapalı kalır', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  const kayitli = await sunucuyuTaklitEt(page);
  await programliAc(page);
  await ayarlariAc(page);
  await bildirimler(page).getByRole('button', { name: 'Bildirimleri aç' }).click();
  await expect(bildirimler(page).getByRole('checkbox', { name: '17.30' })).toBeChecked();
  await esitlendi(page);
  const yavas = () => page.evaluate(() => localStorage.getItem('test:yavas'));
  await page.evaluate(() => localStorage.setItem('test:yavas', '1'));
  await page.reload();
  await expect.poll(yavas).toBe('suruyor');
  await ayarlariAc(page);
  await bildirimler(page).getByRole('button', { name: 'Bu cihazda kapat' }).click();
  await expect.poll(yavas).toBe('bitti');
  // Tazeleme sürseydi cihaz bu arada yeniden kaydolurdu.
  await page.waitForTimeout(1000);
  await expect(bildirimler(page).getByRole('button', { name: 'Bildirimleri aç' })).toBeEnabled();
  expect(kayitli).toHaveLength(1);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('bildirim izni reddedilmişse nasıl açılacağı yazar; kart çıkmaz', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Notification, 'permission', { get: () => 'denied' }));
  await programliAc(page);
  await expect(kart(page)).toHaveCount(0);
  await ayarlariAc(page);
  await expect(bildirimler(page)).toContainText('Bu cihazda bildirim izni kapalı.');
  await expect(bildirimler(page)).toContainText('Uygulama bilgileri → Bildirimler');
  await expect(bildirimler(page).getByRole('button')).toHaveCount(0);
});

test('gönderen program kaydı silmişse cihaz açılışta aynı seçimle yeniden kaydolur', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  const kayitli = await sunucuyuTaklitEt(page);
  const eposta = await programliAc(page);
  await ayarlariAc(page);
  await bildirimler(page).getByRole('button', { name: 'Bildirimleri aç' }).click();
  await bildirimler(page).getByRole('checkbox', { name: '23.00' }).click();
  await esitlendi(page);
  const cihazlar = () => sunucudaki(eposta, 'cihazlar');
  const [ilk] = await cihazlar();
  expect(ilk).toMatchObject({ aksam: true, gece: false });
  await sunucudanSil(eposta, 'cihazlar', ilk!.id);

  await page.reload();
  await expect.poll(cihazlar).toMatchObject([{ aksam: true, gece: false }]);
  expect((await cihazlar())[0]!.id).not.toBe(ilk!.id);
  expect(new Set(kayitli).size).toBe(2);
  // Hesaptan çıkınca o cihazın bildirimi kapanır.
  await ayarlariAc(page);
  await expect(bildirimler(page).getByRole('checkbox', { name: '17.30' })).toBeChecked();
  await esitlendi(page);
  await page.getByRole('button', { name: 'Hesaptan çık' }).click();
  await page.getByRole('button', { name: 'Çık', exact: true }).click();
  await expect(page.getByLabel('E-posta')).toBeVisible();
  expect(await cihazlar()).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('test:abone'))).toBeNull();
});

test('gelen bildirim gösterilir; dokununca açık uygulama Haftalık Programım’a geçer', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await programliAc(page);
  await cevrimdisiHazir(page);
  const cdp = await context.newCDPSession(page);
  const no = new Promise<string>((al) =>
    cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations: [k] }) => k && al(k.registrationId)),
  );
  await cdp.send('ServiceWorker.enable');
  // Tarayıcının deneme aracı, yeni açılmışken bildirimi bazen iletmez; aynı etiketli ikincisi ilkinin yerine geçer.
  await expect(async () => {
    await cdp.send('ServiceWorker.deliverPushMessage', {
      origin: new URL(page.url()).origin,
      registrationId: await no,
      data: JSON.stringify({ data: { baslik: 'Bugün için bunlar kaldı', metin: 'Kimya: 1 iş', etiket: 'a' }, from: '1' }),
    });
    await expect.poll(() => gorunen(page), { timeout: 3000 }).toEqual([['Bugün için bunlar kaldı', 'Kimya: 1 iş']]);
  }).toPass();

  await sekme(page, 'Denemelerim');
  await ayarlariAc(page);
  const [calisan] = context.serviceWorkers();
  await calisan!.evaluate(async () => {
    const sw = self as any;
    const [notification] = await sw.registration.getNotifications();
    sw.dispatchEvent(new sw.NotificationEvent('notificationclick', { notification }));
  });
  await expect(ayarlar(page)).toHaveCount(0);
  await expect(satir(page, 'Örnek test')).toBeVisible();
  await expect.poll(() => gorunen(page)).toEqual([]);
});
