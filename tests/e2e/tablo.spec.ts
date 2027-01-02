import { expect, test, type Page } from '@playwright/test';
import {
  PAZARTESI,
  bolum,
  gunSec,
  gunluk,
  haftalik,
  ikinciCihaz,
  programYaz,
  programliAc,
  saat,
  satir,
  satirAc,
  seciliGun,
} from './programYardim';
import { cevrimdisiHazir, davetKodunuKur, esitlendi, kapatAc, sekme } from './yardim';

test.beforeAll(() => davetKodunuKur());

const tablo = (p: Page, ad: string) => p.getByRole('table', { name: ad });
/** Dersin kutuları, sırayla. */
const kutular = (p: Page, ad: string, ders: string) =>
  tablo(p, ad).getByRole('row').filter({ has: p.getByRole('rowheader', { name: ders, exact: true }) }).getByRole('cell');
const YOK = 'programda yok';
const secHafta = (p: Page, ad: string) => haftalik(p).getByRole('combobox', { name: 'Hafta' }).selectOption(ad);
const ayKarti = (p: Page) => bolum(p, 'Ay grafiği');

// Pazartesi: TYT ve AYT Matematik aynı gün. Bütün işler uydurmadır.
const HAFTA = `HAFTA: 02.01.2027 - 09.01.2027
GÜN: 03.01.2027 Pazar
1 | AYT Fizik | Pazar işi | 60 dk | - | Hedef | Ev
GÜN: 04.01.2027 Pazartesi
1 | TYT Matematik | Örnek test | 60 dk | - | Hedef | Ev
2 | AYT Matematik | İkinci test | 40 dk | - | Hedef | Ev
3 | Kimya | Fazla sorular | 30 dk | - | Yetişirse | Ev
GÜN: 05.01.2027 Salı
1 | Fizik | Salı işi | 50 dk | - | Hedef | Ev`;

test('telefon: tablo görevlerin işaretinden dolar, TYT ve AYT tek satırdır, öbür cihazda da aynıdır', async ({ page, browser }) => {
  const eposta = await programliAc(page, HAFTA);
  const ad = 'Haftanın tablosu';
  // Yetişirse işi (Kimya) satır açmaz. Cmt Paz Pzt Sal Çar Per Cum Cmt
  await expect(tablo(page, ad).getByRole('rowheader')).toHaveText(['Matematik', 'Fizik', 'Yüzde']);
  await expect(kutular(page, ad, 'Matematik')).toHaveText([YOK, YOK, 'bekliyor', YOK, YOK, YOK, YOK, YOK]);
  await expect(kutular(page, ad, 'Fizik')).toHaveText([YOK, 'bitmedi', YOK, 'bekliyor', YOK, YOK, YOK, YOK]);
  await expect(kutular(page, ad, 'Yüzde')).toHaveText(['–', '0', '0', '–', '–', '–', '–', '–']);
  // Kutulara dokunulmaz.
  await expect(tablo(page, ad).locator('button, input, a')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ay', exact: true })).toHaveCount(0);

  await satir(page, 'Örnek test').getByRole('checkbox').click();
  await expect(kutular(page, ad, 'Yüzde').nth(2)).toHaveText('60');
  await expect(kutular(page, ad, 'Matematik').nth(2)).toHaveText('bekliyor');
  await satir(page, 'İkinci test').getByRole('checkbox').click();
  await expect(kutular(page, ad, 'Matematik').nth(2)).toHaveText('bitti');
  // Dünün işi sonradan işaretlenince kendi gününün kutusu dolar.
  await gunSec(page, '3 Ocak Pazar');
  await expect(seciliGun(page)).toContainText('1 iş var, bitmedi');
  await satir(page, 'Pazar işi').getByRole('checkbox').click();
  await expect(seciliGun(page)).toContainText('Günün hepsi bitti');
  await expect(kutular(page, ad, 'Fizik').nth(1)).toHaveText('bitti');
  // Dakikası yazılmayan işin işareti bugüne değil, yazılı olduğu Pazar'a sayılır.
  await expect(kutular(page, ad, 'Yüzde')).toHaveText(['–', '100', '100', '–', '–', '–', '–', '–']);
  // Salı'nın 50 dakikası henüz sayılmaz.
  await expect(haftalik(page)).toContainText('2 – 9 Ocak, %100');
  await expect(ayKarti(page).getByRole('img', { name: 'Ocak: %100' })).toBeVisible();
  await expect(ayKarti(page)).toContainText('2,7 saatlik planın2,7 saati bitti');
  await expect(tablo(page, 'Ders ders ay').getByRole('row')).toHaveText([
    'DersBitenYüzdeÜst üste',
    'Matematik1 / 1%1001 kez',
    'Fizik1 / 1%1001 kez',
  ]);
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await expect(kutular(tablet, ad, 'Matematik').nth(2)).toHaveText('bitti');

  // İşaret kaldırılınca kutu da boşalır.
  await satir(tablet, 'Örnek test').getByRole('checkbox').click();
  await expect(kutular(page, ad, 'Matematik').nth(2)).toHaveText('bekliyor');
  await expect(haftalik(page)).toContainText('2 – 9 Ocak, %63');
  await expect(ayKarti(page).getByRole('img', { name: 'Ocak: %63' })).toBeVisible();
  await expect(page.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('tablet: Hafta ya da Ay seçilir, eski aylara bakılır, ayın grafiği haftaları gösterir', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await programliAc(page, HAFTA);
  await expect(ayKarti(page).getByRole('button')).toHaveCount(0);
  await programYaz(
    page,
    `HAFTA: 26.12.2026 - 02.01.2027
GÜN: 30.12.2026
1 | Fizik | Aralık işi | 90 dk | - | Hedef | Ev
GÜN: 31.12.2026
1 | Fizik | Yılbaşı işi | 30 dk | - | Hedef | Ev
GÜN: 02.01.2027
1 | Kimya | Ortak Cumartesi | 40 dk | - | Hedef | Ev`,
  );
  // Kaydedilen eski hafta açılır; işi olan ilk günü seçilidir.
  await expect(seciliGun(page)).toContainText('30Aralık Çarşamba');
  await satir(page, 'Aralık işi').getByRole('checkbox').click();

  // Tablet Ay ile açılır; Biten, Yüzde ve Üst üste tablonun sağındadır.
  const ocak = 'Ocak tablosu';
  await expect(page.getByRole('button', { name: 'Ay', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(kutular(page, ocak, 'Fizik')).toHaveCount(31 + 3);
  await expect(kutular(page, ocak, 'Kimya').nth(1)).toHaveText('bitmedi');
  await expect(kutular(page, ocak, 'Fizik').nth(2)).toHaveText('bitmedi');
  await expect(tablo(page, 'Ders ders ay')).toHaveCount(0);
  await expect(ayKarti(page).getByRole('img', { name: /haftaların yüzdesi/ })).toHaveAttribute(
    'aria-label',
    'Ocak, haftaların yüzdesi: 1 arası %56, 2–9 arası %0',
  );

  await page.getByRole('button', { name: 'Hafta', exact: true }).click();
  await expect(tablo(page, ocak)).toHaveCount(0);
  await expect(kutular(page, 'Haftanın tablosu', 'Fizik').nth(4)).toHaveText('bitti');
  await expect(tablo(page, 'Ders ders ay')).toBeVisible();
  await page.getByRole('button', { name: 'Ay', exact: true }).click();

  // Eski ay. Aralık: 120 dakikanın 90'ı.
  await expect(page.getByRole('button', { name: 'Sonraki ay' })).toBeDisabled();
  await page.getByRole('button', { name: 'Önceki ay' }).click();
  await expect(ayKarti(page).getByRole('heading')).toHaveText('Aralık 2026');
  await expect(ayKarti(page).getByRole('img', { name: 'Aralık 2026: %75' })).toBeVisible();
  await expect(ayKarti(page)).toContainText('2 saatlik planın1,5 saati bitti');
  await expect(kutular(page, 'Aralık 2026 tablosu', 'Fizik').nth(29)).toHaveText('bitti');
  await expect(kutular(page, 'Aralık 2026 tablosu', 'Fizik').nth(30)).toHaveText('bitmedi');
  await expect(kutular(page, 'Aralık 2026 tablosu', 'Fizik').nth(31)).toHaveText('1 / 2');
  await expect(page.getByRole('button', { name: 'Önceki ay' })).toBeDisabled();
  await page.getByRole('button', { name: 'Sonraki ay' }).click();
  await expect(tablo(page, ocak)).toBeVisible();

  for (const genislik of [1180, 768]) {
    await page.setViewportSize({ width: genislik, height: 1024 });
    // Grafikler yeni ene ekran dönünce bir an sonra uyar.
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(genislik);
  }
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('silme penceresi açıkken hafta değişse de açıldığı haftayı siler', async ({ page }) => {
  await programliAc(page, HAFTA);
  await programYaz(page, 'HAFTA: 09.01.2027 - 16.01.2027\nGÜN: 10.01.2027\n1 | Fizik | Sonraki iş | 30 dk | - | Hedef | Ev');
  await secHafta(page, '2 – 9 Ocak 2027 (bu hafta)');
  await esitlendi(page);
  await page.getByRole('button', { name: 'Bu haftayı sil' }).click();
  await expect(page.getByRole('dialog')).toContainText('2 – 9 Ocak 2027 haftasının programı, 5 görevi');
  await saat(page, Date.parse('2027-01-10T10:00:00+03:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  // Arkadaki sayfa yeni haftaya geçti, pencere geçmedi.
  await expect(page.locator('.gorev-ad').first()).toHaveText('Sonraki iş');
  await expect(page.getByRole('dialog')).toContainText('2 – 9 Ocak 2027 haftasının programı, 5 görevi');
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(satir(page, 'Sonraki iş')).toBeVisible();
  await expect(haftalik(page)).toContainText('9 – 16 Ocak, %0');
  await expect(haftalik(page).getByRole('combobox', { name: 'Hafta' })).toHaveCount(0);
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('gece yarısı sayfa yeni güne geçer; açık düzeltme penceresi kendi görevinde kalır', async ({ page }) => {
  await programliAc(page, HAFTA);
  await gunSec(page, '3 Ocak Pazar');
  await page.getByRole('button', { name: 'Pazar işi: Düzelt' }).click();
  await page.getByLabel('Çalışılan dakika').fill('45');
  await saat(page, Date.parse('2027-01-05T00:01:00+03:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('.secili-gun')).toContainText('Ocak Salı');
  await expect(page.getByRole('dialog')).toContainText('Pazar işi');
  await expect(page.getByLabel('Çalışılan dakika')).toHaveValue('45');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(gunluk(page).locator('.gorev-ad')).toHaveText(['Salı işi']);
  await gunSec(page, '3 Ocak Pazar');
  await expect(satir(page, 'Pazar işi')).toContainText('45 dk çalışıldı');
  await esitlendi(page);
});

test('ortak Cumartesi: "bu hafta" listeden seçilmiş olsa da 12.00’de sayfa yenilenmeden yeni haftaya geçer', async ({
  page,
}) => {
  await programliAc(
    page,
    `HAFTA: 26.12.2026 - 02.01.2027
GÜN: 28.12.2026
1 | Fizik | Eski iş | 30 dk | - | Hedef | Ev
GÜN: 02.01.2027
1 | Fizik | Sabah işi | 30 dk | - | Hedef | Ev`,
    Date.parse('2027-01-02T11:00:00+03:00'),
  );
  await programYaz(page, 'HAFTA: 02.01.2027 - 09.01.2027\nGÜN: 02.01.2027\n1 | Fizik | Öğle işi | 30 dk | - | Hedef | Ev');
  await expect(gunluk(page).locator('.gorev-ad')).toHaveText(['Öğle işi']);
  await secHafta(page, '26 Aralık 2026 – 2 Ocak 2027 (bu hafta)');
  await expect(gunluk(page).locator('.gorev-ad')).toHaveText(['Sabah işi']);
  await saat(page, Date.parse('2027-01-02T12:00:00+03:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(gunluk(page).locator('.gorev-ad')).toHaveText(['Öğle işi']);
  await expect(page.getByRole('button', { name: 'Öğle işi: Başlat' })).toBeVisible();
});

test('bakılan eski ayın haftası silinince bu aya dönülür; açık satır hafta değişince kapanmaz', async ({ page }) => {
  await programliAc(page, HAFTA);
  await programYaz(page, 'HAFTA: 19.12.2026 - 26.12.2026\nGÜN: 21.12.2026\n1 | Fizik | Eski iş | 30 dk | - | Hedef | Ev');
  await esitlendi(page);
  await page.reload();
  await sekme(page, 'Haftalık Programım');
  await satirAc(page, 'Skor tablosu');
  await expect(tablo(page, 'Skor tablosu').getByRole('rowheader', { name: '4 Ocak Pazartesi' })).toBeVisible();
  // Bu hafta daha okunmadı.
  await secHafta(page, '19 – 26 Aralık 2026');
  await expect(tablo(page, 'Skor tablosu').getByRole('rowheader', { name: '21 Aralık Pazartesi' })).toBeVisible();
  await page.getByRole('button', { name: 'Önceki ay' }).click();
  await expect(ayKarti(page).getByRole('img', { name: 'Aralık 2026: %0' })).toBeVisible();
  await page.getByRole('button', { name: 'Bu haftayı sil' }).click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(ayKarti(page).getByRole('heading')).toHaveText('Ocak');
  await expect(ayKarti(page).getByRole('button')).toHaveCount(0);
  await esitlendi(page);
});

test('cihazın bilmediği ay internetsizken "plan yok" demekle kalmaz; uzun hafta telefonda sayfayı yana kaydırmaz', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await programliAc(page, HAFTA.replace('09.01.2027', '16.01.2027'));
  await expect(kutular(page, 'Haftanın tablosu', 'Fizik')).toHaveCount(15);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await esitlendi(page);
  await cevrimdisiHazir(page);
  await page.context().setOffline(true);
  await saat(page, Date.parse('2027-02-10T10:00:00+03:00'));
  await page.reload();
  await sekme(page, 'Haftalık Programım');
  await expect(ayKarti(page)).toContainText('Bu ayda sayılacak plan yok.');
  await expect(ayKarti(page).getByText('İnternete ulaşılamıyor: bu ayın')).toBeVisible();
  await page.context().setOffline(false);
});

test('internet yokken ve ağ internete çıkamıyorken ay, eksik görünebileceğini söyler; kapalı satır açık kalır', async ({
  page,
}) => {
  await programliAc(page, HAFTA);
  await satir(page, 'Örnek test').getByRole('checkbox').click();
  await satirAc(page, 'Skor tablosu');
  // Satır, sayılar değişince kendiliğinden kapanmaz.
  await satir(page, 'İkinci test').getByRole('checkbox').click();
  await expect(tablo(page, 'Skor tablosu').getByRole('row', { name: /Pazartesi/ })).toContainText('%100');
  await expect(ayKarti(page).getByText('İnternete ulaşılamıyor')).toHaveCount(0);
  await esitlendi(page);
  await cevrimdisiHazir(page);

  // Sunuculara giden istekler ne yanıt alır ne de hata verir.
  const askida = /127\.0\.0\.1:(9099|8080)/;
  await page.context().route(askida, () => {});
  let p = await kapatAc(page);
  await sekme(p, 'Haftalık Programım');
  await expect(kutular(p, 'Haftanın tablosu', 'Matematik').nth(2)).toHaveText('bitti', { timeout: 12_000 });
  await expect(ayKarti(p).getByText('İnternete ulaşılamıyor: bu ayın')).toBeVisible();

  await p.context().unroute(askida);
  await p.context().setOffline(true);
  p = await kapatAc(p);
  await sekme(p, 'Haftalık Programım');
  await expect(ayKarti(p).getByRole('img', { name: 'Ocak: %63' })).toBeVisible();
  await expect(ayKarti(p).getByText('İnternete ulaşılamıyor: bu ayın')).toBeVisible();
  await p.context().setOffline(false);
  await expect(ayKarti(p).getByText('İnternete ulaşılamıyor')).toHaveCount(0, { timeout: 25_000 });
  await saat(p, PAZARTESI);
});
