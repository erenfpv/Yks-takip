import { expect, test, type Page } from '@playwright/test';
import { ADRES, baslat, cevrimdisiHazir, cihaz, cik, davetKodunuKur, girisYap, sekme, uyeOl, yeniEposta } from './yardim';

test.beforeAll(() => davetKodunuKur());

const renk = (p: Page) =>
  p.evaluate(() => [
    document.documentElement.dataset.renk,
    getComputedStyle(document.body).backgroundColor,
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content,
  ]);
const AHUDUDU = ['ahududu', 'rgb(251, 239, 239)', '#FBEFEF'];
const CAM = ['cam', 'rgb(14, 33, 27)', '#0E211B'];

test('renk: ilk açılışta Ahududu; değişince kronometre durmaz, yarım yazı silinmez; yalnız o cihazda saklanır', async ({
  page,
  browser,
}) => {
  const eposta = yeniEposta();
  await page.goto(ADRES);
  expect(await renk(page)).toEqual(AHUDUDU);
  await uyeOl(page, eposta);
  await sekme(page, 'Denemelerim');
  await page.getByRole('button', { name: 'Deneme ekle' }).click();
  await page.getByLabel('Ad', { exact: true }).fill('Yarım yazı');
  await sekme(page, 'Kronometre');
  await baslat(page, 'TYT', 'Fizik');
  // Sayfa yenilenirse bu iz kaybolur.
  await page.evaluate(() => Object.assign(window, { iz: 'duruyor' }));

  await page.getByRole('button', { name: 'Ayarlar' }).click();
  const secenek = (ad: string) => page.getByRole('region', { name: 'Renk' }).getByRole('button', { name: ad });
  await expect(secenek('Ahududu, açık')).toHaveAttribute('aria-pressed', 'true');
  await secenek('Çam, koyu').click();
  await expect(secenek('Çam, koyu')).toHaveAttribute('aria-pressed', 'true');
  await expect(secenek('Ahududu, açık')).toHaveAttribute('aria-pressed', 'false');
  expect(await renk(page)).toEqual(CAM);
  await page.getByRole('button', { name: 'Kapat' }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Durdur' })).toBeEnabled();
  await sekme(page, 'Denemelerim');
  await expect(page.getByLabel('Ad', { exact: true })).toHaveValue('Yarım yazı');
  expect(await page.evaluate(() => (window as unknown as { iz?: string }).iz)).toBe('duruyor');

  // Öbür cihaz etkilenmez.
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  expect(await renk(tablet)).toEqual(AHUDUDU);
  await baglam.close();

  // Yeniden açılınca ilk andan itibaren seçilen renktir: uygulama çalışmadan sayfanın kendisi bilir.
  await page.route(/\/assets\/.*\.js/, (y) => y.abort());
  await page.context().route(/\/assets\/.*\.js/, (y) => y.abort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  expect((await renk(page))[0]).toBe('cam');
  await page.unroute(/\/assets\/.*\.js/);
  await page.context().unroute(/\/assets\/.*\.js/);
  await page.reload();
  await sekme(page, 'Kronometre');
  await expect(page.getByRole('timer')).toBeVisible();
  expect(await renk(page)).toEqual(CAM);

  // Hesaptan çıkınca da kalır.
  await page.getByRole('button', { name: 'Durdur' }).click();
  await expect(page.getByText('Eşitlendi', { exact: true })).toBeVisible({ timeout: 25_000 });
  await cik(page);
  await expect(page.getByRole('button', { name: 'Giriş yap' })).toBeVisible();
  expect(await renk(page)).toEqual(CAM);
});

test('tarayıcı saklamaya izin vermezse renk yine değişir', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await page.evaluate(() => {
    const asil = Storage.prototype.setItem;
    Storage.prototype.setItem = function (anahtar: string, deger: string) {
      if (anahtar === 'yks-takip:renk') throw new DOMException('dolu', 'QuotaExceededError');
      asil.call(this, anahtar, deger);
    };
  });
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await page.getByRole('button', { name: 'Çam, koyu' }).click();
  expect(await renk(page)).toEqual(CAM);
});

test('yazı tipi siteyle gelir, internetsiz de çalışır', async ({ page }) => {
  const disari: string[] = [];
  page.on('request', (i) => {
    const yazi = ['font', 'stylesheet'].includes(i.resourceType());
    if (yazi && new URL(i.url()).hostname !== '127.0.0.1') disari.push(i.url());
  });
  await uyeOl(page, yeniEposta());
  const yuklu = () =>
    page.evaluate(async () => {
      const adlar = ['Sofia Sans', 'Sofia Sans Condensed'];
      const dosyalar = await Promise.all(adlar.map((ad) => document.fonts.load(`500 16px "${ad}"`, 'ağış')));
      return dosyalar.map((d) => d.length > 0 && d.every((f) => f.status === 'loaded'));
    });
  expect(await yuklu()).toEqual([true, true]);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/^"?Sofia Sans/);
  await cevrimdisiHazir(page);
  await page.context().setOffline(true);
  await page.reload();
  await sekme(page, 'Kronometre');
  await expect(page.getByRole('heading', { name: 'Ne çalışacaksın?' })).toBeVisible();
  expect(await yuklu()).toEqual([true, true]);
  expect(disari).toEqual([]);
});
