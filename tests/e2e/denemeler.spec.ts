import { expect, test, type Page } from '@playwright/test';
import {
  baslat,
  cevrimdisiHazir,
  cihaz,
  davetKodunuKur,
  durdur,
  esitlendi,
  girisYap,
  kapatAc,
  satirlar,
  sekme,
  uyeOl,
  yeniEposta,
} from './yardim';

test.beforeAll(() => davetKodunuKur());

const denemeler = (p: Page) => p.locator('.deneme-listesi li');
const ders = (p: Page, ad: string) => p.getByRole('group', { name: ad, exact: true });
const kaydet = (p: Page) => p.getByRole('button', { name: 'Kaydet' }).click();

async function yazDers(p: Page, ad: string, d: number, y: number) {
  await ders(p, ad).getByLabel('Doğru').fill(String(d));
  await ders(p, ad).getByLabel('Yanlış').fill(String(y));
}

async function hizliEkle(p: Page, ad: string, d = 20, tarih = '2026-03-01') {
  await p.getByRole('button', { name: 'Deneme ekle' }).click();
  await p.getByLabel('Ad', { exact: true }).fill(ad);
  await p.getByLabel('Tarih').fill(tarih);
  await yazDers(p, 'Türkçe', d, 0);
  await yazDers(p, 'Matematik', 10, 0);
  await yazDers(p, 'Fen', 5, 0);
  await kaydet(p);
  await expect(p.getByRole('heading', { name: 'Deneme ekle' })).toHaveCount(0);
}

const tyt = (ad: string, tarih: string, ek: object = {}) => ({
  tarih,
  ad,
  sinav: 'TYT',
  dersler: { Türkçe: [30, 6, 4], Matematik: [20, 4, 16], Fen: [10, 4, 6] },
  ...ek,
});

async function iceAktar(p: Page, liste: object[]) {
  await p.getByRole('button', { name: 'İçe aktar' }).click();
  await p.getByLabel('Deneme metni').fill(JSON.stringify({ denemeler: liste }));
  await p.getByRole('button', { name: 'Listeyi göster' }).click();
}

test('üç sekme: açılışta Haftalık Programım, tek satır, geçişte kronometre durmaz', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await uyeOl(page, yeniEposta());
  await page.reload();
  const sekmeler = page.getByRole('navigation', { name: 'Sayfalar' }).getByRole('button');
  await expect(sekmeler).toHaveText(['Denemelerim', 'Kronometre', 'Haftalık Programım']);
  await expect(sekmeler.nth(2)).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'Günlük Hedeflerim' })).toBeVisible();
  const kutular = await Promise.all([0, 1, 2].map((i) => sekmeler.nth(i).boundingBox()));
  expect(new Set(kutular.map((k) => k!.y)).size).toBe(1);
  const tasan = await sekmeler.evaluateAll((d) => d.some((b) => b.scrollWidth > b.clientWidth));
  expect(tasan).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await sekme(page, 'Kronometre');
  await baslat(page, 'TYT', 'Türkçe');
  await sekme(page, 'Haftalık Programım');
  await expect(page.getByRole('heading', { name: 'Günlük Hedeflerim' })).toBeVisible();
  await expect(page.getByRole('timer')).toBeHidden();
  await sekme(page, 'Denemelerim');
  await expect(page.getByText('Henüz deneme yok')).toBeVisible();
  await sekme(page, 'Kronometre');
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(page.getByRole('timer')).not.toHaveText('0:00:00');
});

test('deneme eklenir, sayfası açılır, düzeltilir, silinir; öbür cihazda da görünür', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await sekme(page, 'Denemelerim');
  await page.getByRole('button', { name: 'Deneme ekle' }).click();
  await kaydet(page);
  await expect(page.getByRole('alert')).toContainText('Denemeye bir ad yaz.');
  await expect(page.getByRole('alert')).toContainText('En az bir dersin');

  await page.getByLabel('Ad', { exact: true }).fill('Örnek 1');
  await page.getByLabel('Tarih').fill('2026-01-10');
  await page.getByLabel('Süre (dakika)').fill('165');
  await yazDers(page, 'Türkçe', 30, 6);
  await expect(ders(page, 'Türkçe')).toContainText('Boş 4');
  await expect(ders(page, 'Türkçe')).toContainText('Net 28,5');
  await yazDers(page, 'Matematik', 30, 11);
  await expect(ders(page, 'Matematik')).toContainText('toplamı 41, ama 40 soru var');
  await kaydet(page);
  await expect(page.getByRole('alert')).toContainText('Kırmızı yazılı');
  await yazDers(page, 'Matematik', 0, 6);
  await yazDers(page, 'Sosyal', 10, 4);
  await expect(ders(page, 'Matematik')).toContainText('Net −1,5');
  await kaydet(page);

  await expect(denemeler(page)).toHaveCount(1);
  await expect(denemeler(page).first()).toContainText('36 net');
  // Fen girilmedi: 0 sayılmaz, eksik toplam grafiğe konmaz.
  await expect(page.getByText('Bütün dersleri girilmemiş 1 deneme bu grafikte yok')).toBeVisible();
  await expect(page.getByLabel('Ders grafikleri')).toContainText('Türkçe');
  await expect(page.getByLabel('Ders grafikleri')).not.toContainText('Fen');
  await esitlendi(page);

  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await sekme(tablet, 'Denemelerim');
  await denemeler(tablet).first().getByRole('button').click();
  await expect(tablet.getByRole('heading', { name: 'Örnek 1' })).toBeVisible();
  await expect(tablet.getByRole('row', { name: /Matematik/ })).toHaveText('Matematik400634−1,5−%3,8');
  await tablet.getByRole('button', { name: 'Düzelt' }).click();
  await yazDers(tablet, 'Fen', 10, 4);
  await kaydet(tablet);
  await expect(tablet.getByRole('row', { name: /Fen/ })).toHaveText('Fen2010469%45');
  await expect(tablet.locator('.buyuk:visible')).toHaveText('45');
  await expect(tablet.getByText('Sosyal hariç')).toHaveCount(0);

  await expect(denemeler(page).first()).toContainText('45 net');
  await expect(page.getByRole('img', { name: 'TYT toplam net: 1 deneme, ilk 45, son 45' })).toBeVisible();

  await tablet.getByRole('button', { name: 'Sil', exact: true }).click();
  await tablet.getByRole('button', { name: 'Vazgeç' }).click();
  await tablet.getByRole('button', { name: 'Sil', exact: true }).click();
  await tablet.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(tablet.getByText('Henüz deneme yok')).toBeVisible();
  await expect(page.getByText('Henüz deneme yok')).toBeVisible();
  await esitlendi(tablet);
  await expect(tablet.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('içe aktar: önce gösterir, hatalıyı ve var olanı atlar', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await sekme(page, 'Denemelerim');
  await esitlendi(page);
  const liste = [
    tyt('Örnek 1', '2026-01-10', { sure: 165, alt: { Geometri: [4, 1, 5] } }),
    tyt('Örnek 2', '2026-02-10', {
      dersler: { Türkçe: [32, 4, 4], Sosyal: [10, 4, 6], Matematik: [24, 4, 12], Fen: [12, 0, 8] },
    }),
    tyt('Bozuk', '2026-03-10', { dersler: { Türkçe: [30, 6, 5] } }),
    { tarih: '2026-03-12', ad: 'Örnek AYT', sinav: 'AYT', dersler: { Matematik: [20, 4, 16], Fen: [16, 8, 16] } },
    { tarih: '2026-03-15', ad: 'Örnek branş', sinav: 'TYT Branş', dersler: { Matematik: [15, 4, 6] } },
  ];
  await iceAktar(page, liste);
  await expect(page.getByText('4 deneme kaydedilecek, 1 deneme hatalı.')).toBeVisible();
  await expect(page.locator('.aktar-listesi .hatali')).toContainText('Türkçe: toplam 41, olması gereken 40.');
  await expect(denemeler(page)).toHaveCount(0);
  await page.getByRole('button', { name: '4 denemeyi kaydet' }).click();
  await expect(page.getByText('4 deneme eklendi.')).toBeVisible();
  await expect(denemeler(page)).toHaveCount(4);
  await expect(denemeler(page).first()).toContainText('Örnek branş');
  await esitlendi(page);

  // TYT toplamına Sosyal her zaman girer, seçimi yoktur: 31+9+23+12 = 75.
  await expect(page.getByLabel('Genel net').getByRole('button')).toHaveCount(0);
  await expect(page.getByText('Sosyal hariç')).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'TYT toplam net: 1 deneme, ilk 75, son 75' })).toBeVisible();
  await expect(page.getByText("Sosyal'i girilmemiş 1 deneme bu grafikte yok.")).toBeVisible();
  await expect(page.getByRole('img', { name: 'AYT toplam net: 1 deneme, ilk 33, son 33' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'TYT Matematik branş neti: 1 deneme, ilk 14, son 14' })).toBeVisible();

  // Derse dokununca grafiği açılır. Branş da girer; yüzde kendi soru sayısına göredir.
  const dersKaresi = (ad: string) => page.getByLabel('Ders grafikleri').getByRole('button', { name: ad });
  await expect(dersKaresi('Matematik')).toContainText('14');
  await dersKaresi('Matematik').click();
  await expect(page.getByRole('img', { name: 'Matematik: 3 deneme, ilk 19, son 14' })).toBeVisible();
  await page.getByRole('button', { name: 'Yüzde' }).click();
  await expect(page.getByRole('img', { name: 'Matematik: 3 deneme, ilk %47,5, son %56' })).toBeVisible();
  await dersKaresi('Matematik').click();
  await expect(page.getByRole('img', { name: /^Matematik:/ })).toHaveCount(0);
  await page.getByLabel('Ders grafikleri').getByRole('button', { name: 'AYT' }).click();
  await dersKaresi('Fen').click();
  await expect(page.getByRole('img', { name: 'Fen: 1 deneme, ilk %35, son %35' })).toBeVisible();

  await iceAktar(page, liste);
  await expect(page.getByText('0 deneme kaydedilecek, 4 deneme zaten var, 1 deneme hatalı.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Kaydedilecek deneme yok' })).toBeDisabled();
  await page.goBack();
  await expect(denemeler(page)).toHaveCount(4);
});

test('grafikte dokunulan denemenin sayısı yazar', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await sekme(page, 'Denemelerim');
  await esitlendi(page);
  await iceAktar(page, [
    tyt('Örnek 1', '2026-01-10', { dersler: { Türkçe: [30, 6, 4], Sosyal: [10, 4, 6], Matematik: [20, 4, 16], Fen: [10, 4, 6] } }),
    tyt('Örnek 2', '2026-02-10', { dersler: { Türkçe: [40, 0, 0], Sosyal: [20, 0, 0], Matematik: [40, 0, 0], Fen: [20, 0, 0] } }),
  ]);
  await page.getByRole('button', { name: '2 denemeyi kaydet' }).click();
  const grafik = page.locator('figure', { hasText: 'TYT toplam net' });
  // Son denemenin neti ve farkı en üstte yazar.
  await expect(page.getByRole('region', { name: 'Son deneme' })).toContainText('120TYT toplam net');
  await expect(page.getByRole('region', { name: 'Son deneme' })).toContainText('54,5 net fazla');
  await expect(grafik.locator('text.deger-yazisi')).toHaveText(['120', '65,5']);
  await grafik.getByRole('img').click({ position: { x: 45, y: 100 } });
  await expect(grafik.locator('figcaption')).toContainText('65,5');
  await expect(grafik.locator('figcaption')).toContainText('10 Ocak 2026, Örnek 1');
  await page.keyboard.press('ArrowRight');
  await expect(grafik.locator('figcaption')).toContainText('Örnek 2');
});

test('aynı deneme elle de ikinci kez eklenmez', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await sekme(page, 'Denemelerim');
  await hizliEkle(page, 'Örnek');
  await page.getByRole('button', { name: 'Deneme ekle' }).click();
  await page.getByLabel('Ad', { exact: true }).fill(' ÖRNEK ');
  await page.getByLabel('Tarih').fill('2026-03-01');
  await yazDers(page, 'Türkçe', 5, 0);
  await kaydet(page);
  await expect(page.getByRole('alert')).toContainText('Bu deneme zaten var');
  await page.getByRole('button', { name: 'AYT', exact: true }).click();
  await expect(page.getByText('şu dersler yok, yazdığın sayıları kaydedilmez: Türkçe.')).toBeVisible();
  await page.getByRole('button', { name: 'TYT Branş' }).click();
  await expect(page.getByText('şu dersler yok')).toHaveCount(0);
  await ders(page, 'Türkçe').getByLabel('Soru').fill('25');
  await expect(ders(page, 'Türkçe')).toContainText('Boş 20');
  await kaydet(page);
  await expect(denemeler(page)).toHaveCount(2);
});

test('geri hareketi: sayfadan listeye döner, yarım formu sormadan silmez', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await sekme(page, 'Denemelerim');
  await hizliEkle(page, 'Örnek');
  await denemeler(page).first().getByRole('button').click();
  await expect(page.getByRole('button', { name: 'Düzelt' })).toBeVisible();
  await page.goBack();
  await expect(denemeler(page).first()).toBeVisible();

  await page.getByRole('button', { name: 'Deneme ekle' }).click();
  await page.getByLabel('Ad', { exact: true }).fill('Yarım');
  // Başka sekmedeyken geri: form silinmez, forma dönülür; kronometre çalışır durumda kalır.
  await sekme(page, 'Kronometre');
  await baslat(page, 'TYT', 'Fizik');
  await page.goBack();
  await expect(page.getByLabel('Ad', { exact: true })).toHaveValue('Yarım');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await sekme(page, 'Kronometre');
  await durdur(page);
  await expect(satirlar(page)).toHaveCount(1);
  // Başka sekmede açık pencere varken geri: pencere kapanır, ekran kilitlenmez.
  await satirlar(page).first().getByRole('button').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await page.getByRole('button', { name: 'Hesaptan çık' }).click();
  await expect(page.getByRole('dialog')).toContainText('kaydetmediğin bir form var');
  await page.getByRole('button', { name: 'Vazgeç' }).click();

  await sekme(page, 'Denemelerim');
  await page.goBack();
  await expect(page.getByRole('dialog')).toContainText('Yazdıkların silinsin mi?');
  await page.getByRole('button', { name: 'Yazmaya dön' }).click();
  await expect(page.getByLabel('Ad', { exact: true })).toHaveValue('Yarım');
  await page.getByRole('button', { name: 'Vazgeç' }).click();
  await page.getByRole('button', { name: 'Sil ve çık' }).click();
  await expect(denemeler(page)).toHaveCount(1);
  // Artık yarım form yok: yeni form boş açılır ve soru sormadan kapanır.
  await page.getByRole('button', { name: 'Deneme ekle' }).click();
  await expect(page.getByLabel('Ad', { exact: true })).toHaveValue('');
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(denemeler(page).first()).toBeVisible();
});

test('internetsiz: eklenir, kapatıp açınca durur, bağlanınca ulaşır; içe aktarma bekler', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await sekme(page, 'Denemelerim');
  await hizliEkle(page, 'Örnek 1');
  await esitlendi(page);
  await cevrimdisiHazir(page);
  await page.context().setOffline(true);
  await expect(page.getByText('İnternet yok')).toBeVisible();
  await hizliEkle(page, 'Örnek 2', 25);
  await expect(denemeler(page)).toHaveCount(2);
  await iceAktar(page, [tyt('Örnek 3', '2026-01-10')]);
  await expect(page.getByText('Kaydetmek için internet gerekiyor')).toBeVisible();
  await expect(page.getByRole('button', { name: '1 denemeyi kaydet' })).toBeDisabled();

  let p = await kapatAc(page);
  await sekme(p, 'Denemelerim');
  await expect(denemeler(p)).toHaveCount(2);
  p = await kapatAc(p, () => p.context().setOffline(false));
  await esitlendi(p);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await sekme(tablet, 'Denemelerim');
  await expect(denemeler(tablet)).toHaveCount(2);
  await baglam.close();
});

test('iki cihaz internetsizken aynı denemeyi eklerse ikisi de kalır ve söylenir', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await esitlendi(tablet);
  for (const p of [page, tablet]) {
    await p.context().setOffline(true);
    await sekme(p, 'Denemelerim');
    await hizliEkle(p, 'Örnek');
    await p.context().setOffline(false);
  }
  await expect(denemeler(page)).toHaveCount(2, { timeout: 30_000 });
  await expect(page.getByText('aynısı var')).toHaveCount(2);
  // Sayıları yine de düzeltilebilir.
  await denemeler(page).first().getByRole('button').click();
  await page.getByRole('button', { name: 'Düzelt' }).click();
  await yazDers(page, 'Türkçe', 30, 0);
  await kaydet(page);
  await expect(page.locator('.buyuk:visible')).toHaveText('45');
  await baglam.close();
});

test('bayat ekrandan düzeltme doğru denemeyi ezmez; yazılan sayılarla form yeniden açılır', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await sekme(page, 'Denemelerim');
  await hizliEkle(page, 'Örnek', 20);
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await sekme(tablet, 'Denemelerim');
  await expect(denemeler(tablet)).toHaveCount(1);
  await baglam.setOffline(true);

  const turkceyiDegistir = async (p: Page, d: number) => {
    await denemeler(p).first().getByRole('button').click();
    await p.getByRole('button', { name: 'Düzelt' }).click();
    await yazDers(p, 'Türkçe', d, 0);
    await kaydet(p);
    await expect(p.locator('.buyuk:visible')).toHaveText(String(d + 15));
    await p.getByRole('button', { name: '‹ Geri' }).click();
  };
  await turkceyiDegistir(page, 25);
  await esitlendi(page);
  await turkceyiDegistir(tablet, 35);
  await sekme(tablet, 'Kronometre');
  await baglam.setOffline(false);

  await expect(tablet.getByRole('img', { name: 'uyarı var' })).toBeVisible({ timeout: 25_000 });
  await sekme(tablet, 'Denemelerim');
  await expect(tablet.getByRole('heading', { name: 'Bu deneme kaydedilemedi' })).toBeVisible();
  await expect(denemeler(tablet).first()).toContainText('40 net');
  await tablet.getByRole('button', { name: 'Formu bu sayılarla aç' }).click();
  await expect(ders(tablet, 'Türkçe').getByLabel('Doğru')).toHaveValue('35');
  await kaydet(tablet);
  await expect(denemeler(tablet)).toHaveCount(1);
  await expect(denemeler(tablet).first()).toContainText('50 net');
  await expect(tablet.locator('.uyari')).toHaveCount(0);
  await expect(denemeler(page).first()).toContainText('50 net');
  await baglam.close();
});

const isaretle = (p: Page, ad: string) => denemeler(p).filter({ hasText: ad }).getByRole('checkbox');
const sorulan = (p: Page) => p.getByRole('dialog').getByRole('listitem');

test('deneme sayfasında Sil kaydırmadan görünür; vazgeçince silinmez, silinince yeniden aktarılabilir', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await uyeOl(page, yeniEposta());
  await sekme(page, 'Denemelerim');
  await esitlendi(page);
  // Uzun not düğmeyi aşağı itmez.
  const not = Array.from({ length: 40 }, (_, i) => `${i + 1}. uydurma not satırı`).join('\n');
  const liste = [tyt('Örnek 1', '2026-01-10', { not }), tyt('Örnek 2', '2026-02-10')];
  await iceAktar(page, liste);
  await page.getByRole('button', { name: '2 denemeyi kaydet' }).click();
  await esitlendi(page);

  await denemeler(page).filter({ hasText: 'Örnek 1' }).getByRole('button').click();
  const sil = page.getByRole('button', { name: 'Sil', exact: true });
  await expect(sil).toBeInViewport({ ratio: 1 });
  // Çift dokunuşun ikincisi "Evet, sil"e denk gelse de silmez.
  const kapali = await sil.evaluate(async (dugme) => {
    (dugme as HTMLButtonElement).click();
    await new Promise(requestAnimationFrame);
    const evet = [...document.querySelectorAll<HTMLButtonElement>('dialog button')].find((b) => b.textContent === 'Evet, sil')!;
    const durum = evet.disabled;
    evet.click();
    return durum;
  });
  expect(kapali).toBe(true);
  await expect(page.getByRole('dialog')).toContainText('1 deneme silinsin mi?');
  await expect(sorulan(page)).toHaveText(['Örnek 110 Ocak 2026, TYT, 56,5 net']);
  await page.getByRole('dialog').getByRole('button', { name: 'Vazgeç' }).click();
  await page.goBack();
  await expect(denemeler(page)).toHaveCount(2);

  await denemeler(page).filter({ hasText: 'Örnek 1' }).getByRole('button').click();
  await sil.click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(denemeler(page)).toHaveCount(1);
  await page.getByLabel('Ders grafikleri').getByRole('button', { name: 'Türkçe' }).click();
  await expect(page.getByRole('img', { name: 'Türkçe: 1 deneme, ilk 28,5, son 28,5' })).toBeVisible();
  await esitlendi(page);

  await iceAktar(page, liste);
  await expect(page.getByText('1 deneme kaydedilecek, 1 deneme zaten var.')).toBeVisible();
  await page.getByRole('button', { name: '1 denemeyi kaydet' }).click();
  await expect(denemeler(page)).toHaveCount(2);
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('toplu silme: Seç, Tümünü seç, vazgeçme; elle eklenen de aktarılan da öbür cihazdan da gider', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await baslat(page, 'TYT', 'Fizik');
  await durdur(page);
  await expect(satirlar(page)).toHaveCount(1);
  await sekme(page, 'Denemelerim');
  await hizliEkle(page, 'Elle');
  await esitlendi(page);
  await iceAktar(page, [
    tyt('Örnek 1', '2026-01-10'),
    { tarih: '2026-03-12', ad: 'Örnek AYT', sinav: 'AYT', dersler: { Matematik: [20, 4, 16], Fen: [16, 8, 16] } },
    { tarih: '2026-03-15', ad: 'Örnek branş', sinav: 'TYT Branş', dersler: { Matematik: [15, 4, 6] } },
  ]);
  await page.getByRole('button', { name: '3 denemeyi kaydet' }).click();
  await expect(denemeler(page)).toHaveCount(4);
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await sekme(tablet, 'Denemelerim');
  await expect(denemeler(tablet)).toHaveCount(4);

  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Seç', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sil', exact: true })).toBeDisabled();
  await page.getByLabel('Tümünü seç').check();
  for (const ad of ['Elle', 'Örnek 1', 'Örnek AYT', 'Örnek branş']) await expect(isaretle(page, ad)).toBeChecked();
  // Satıra dokunmak sayfayı açmaz, işareti kaldırır.
  await denemeler(page).filter({ hasText: 'Örnek AYT' }).getByText(/^12 Mar/).click();
  await expect(isaretle(page, 'Örnek AYT')).not.toBeChecked();
  await expect(page.getByLabel('Tümünü seç')).not.toBeChecked();
  await page.getByRole('button', { name: '3 denemeyi sil' }).click();
  await expect(page.getByRole('dialog')).toContainText('3 deneme silinsin mi?');
  await expect(sorulan(page)).toHaveText([/^Örnek branş/, /^Elle/, /^Örnek 1/]);

  // Vazgeçince hiçbir şey silinmez, işaretler durur.
  await page.getByRole('dialog').getByRole('button', { name: 'Vazgeç' }).click();
  await expect(denemeler(page)).toHaveCount(4);
  await expect(isaretle(page, 'Elle')).toBeChecked();
  await page.getByRole('button', { name: 'Vazgeç' }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(denemeler(page)).toHaveCount(4);

  await page.getByRole('button', { name: 'Seç', exact: true }).click();
  await expect(isaretle(page, 'Elle')).not.toBeChecked();
  for (const ad of ['Elle', 'Örnek 1', 'Örnek branş']) await isaretle(page, ad).check();
  await page.getByRole('button', { name: '3 denemeyi sil' }).click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  for (const p of [page, tablet]) {
    await expect(denemeler(p)).toHaveCount(1);
    await expect(denemeler(p).first()).toContainText('Örnek AYT');
    await expect(p.getByRole('img', { name: 'AYT toplam net: 1 deneme, ilk 33, son 33' })).toBeVisible();
    await expect(p.getByRole('img', { name: /^TYT/ })).toHaveCount(0);
  }
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);

  // Sunucuda da yok: yeni girilen cihaz da yalnızca kalanı görür. Kronometre kaydı yerinde.
  const { baglam: baglam3, sayfa: ucuncu } = await cihaz(browser);
  await girisYap(ucuncu, eposta);
  await expect(satirlar(ucuncu)).toHaveCount(1);
  await sekme(ucuncu, 'Denemelerim');
  await expect(denemeler(ucuncu)).toHaveCount(1);
  await baglam3.close();
  await baglam.close();
});

test('internetsiz toplu silme: öbür cihazda değişen deneme silinmez ve bildirilir, ötekiler silinir', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await sekme(page, 'Denemelerim');
  await esitlendi(page);
  await iceAktar(page, [tyt('Örnek 1', '2026-01-10'), tyt('Örnek 2', '2026-02-10'), tyt('Örnek 3', '2026-03-10')]);
  await page.getByRole('button', { name: '3 denemeyi kaydet' }).click();
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await sekme(tablet, 'Denemelerim');
  await expect(denemeler(tablet)).toHaveCount(3);
  await esitlendi(tablet);
  await cevrimdisiHazir(tablet);
  await baglam.setOffline(true);

  await denemeler(page).filter({ hasText: 'Örnek 2' }).getByRole('button').click();
  await page.getByRole('button', { name: 'Düzelt' }).click();
  await yazDers(page, 'Türkçe', 40, 0);
  await kaydet(page);
  await esitlendi(page);
  await page.goBack();

  await tablet.getByRole('button', { name: 'Seç', exact: true }).click();
  await tablet.getByLabel('Tümünü seç').check();
  await tablet.getByRole('button', { name: '3 denemeyi sil' }).click();
  await tablet.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(tablet.getByText('Henüz deneme yok').or(tablet.getByText('Bu cihazda deneme yok'))).toBeVisible();
  // Uygulama kapanıp açılsa da silme bekler, bağlanınca gönderilir.
  const p = await kapatAc(tablet, () => baglam.setOffline(false));
  await sekme(p, 'Denemelerim');
  await expect(p.getByRole('heading', { name: 'Bu deneme silinemedi' })).toBeVisible({ timeout: 25_000 });
  await expect(p.locator('.uyari')).toHaveCount(1);
  await expect(p.locator('.uyari')).toContainText('Örnek 2');
  for (const c of [page, p]) {
    await expect(denemeler(c)).toHaveCount(1);
    await expect(denemeler(c).first()).toContainText('68 net');
  }

  // Son hali yeniden silinince gider, eski uyarı da kapanır.
  await denemeler(p).first().getByRole('button').click();
  await p.getByRole('button', { name: 'Sil', exact: true }).click();
  await p.getByRole('button', { name: 'Evet, sil' }).click();
  for (const c of [page, p]) await expect(c.getByText('Henüz deneme yok')).toBeVisible();
  await esitlendi(p);
  await expect(p.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});
