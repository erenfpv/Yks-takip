import { expect, test, type Browser, type Page } from '@playwright/test';
import { deneme, denemeEkle, pencere, soru } from './denemeYardim';
import {
  DK,
  PAZARTESI,
  bolum,
  gunSec,
  gunluk,
  ikinciCihaz,
  programliAc,
  programYaz,
  saat,
  satir,
  satirAc,
} from './programYardim';
import { cevrimdisiHazir, cihaz, davetKodunuKur, esitlendi, girisYap, sekme } from './yardim';

test.beforeAll(() => davetKodunuKur());

const SAAT = 60 * DK;
const GUN = 24 * SAAT;
const kapanis = (p: Page) => bolum(p, 'Günü kapat');
const soruKarti = (p: Page) => bolum(p, 'Hangi üçüyle devam ediyorsun?');
const isler = (p: Page) => kapanis(p).getByRole('listitem');
const dugme = (p: Page, ad: string) => kapanis(p).getByRole('button', { name: ad });
const sonraya = (p: Page) => p.locator('.sonraya').getByRole('listitem');
async function zamanaGit(p: Page, ms: number) {
  await esitlendi(p);
  await saat(p, ms);
  await p.reload();
}

test('günü kapat: 20.00’de çıkar; yaptım, yarına, bıraktım; gece dünü gösterir; kapatılınca o gün çıkmaz', async ({
  page,
  browser,
}) => {
  const eposta = await programliAc(page);
  await zamanaGit(page, PAZARTESI + 9 * SAAT + 59 * DK);
  await expect(satir(page, 'Örnek test')).toBeVisible();
  await expect(kapanis(page)).toHaveCount(0);
  await zamanaGit(page, PAZARTESI + 10 * SAAT);
  await expect(kapanis(page)).toContainText('4 Ocak Pazartesi, 4 iş kaldı.');
  await expect(isler(page)).toHaveCount(4);

  await dugme(page, 'Örnek test: Yaptım').click();
  await expect(satir(page, 'Örnek test').getByRole('checkbox')).toBeChecked();
  await dugme(page, 'Örnek tekrar: Yarına').click();
  await dugme(page, 'Örnek sayfalar: Bıraktım').click();
  await expect(isler(page)).toHaveText([/^Fazla sorular/]);
  // Bırakılan iş yapılmamış olarak durur.
  await expect(satir(page, 'Örnek sayfalar').getByRole('checkbox')).not.toBeChecked();
  await expect(satir(page, 'Örnek tekrar')).toHaveCount(0);
  await gunSec(page, '5 Ocak Salı');
  await expect(satir(page, 'Örnek tekrar')).toBeVisible();

  // Gece yarısından sonra dün sorulur; "Yarına" bugüne yazar.
  await zamanaGit(page, PAZARTESI + 15 * SAAT);
  await expect(kapanis(page)).toContainText('"Yarına" dediğin iş bugüne, 5 Ocak Salı gününe geçer.');
  await dugme(page, 'Fazla sorular: Yarına').click();
  await expect(kapanis(page)).toHaveCount(0);
  await expect(satir(page, 'Fazla sorular')).toBeVisible();

  await zamanaGit(page, PAZARTESI + GUN + 11 * SAAT);
  await expect(isler(page)).toHaveCount(3);
  await dugme(page, 'Kartı kapat').click();
  await expect(kapanis(page)).toHaveCount(0);
  await expect(satir(page, 'Salı işi')).toBeVisible();
  await esitlendi(page);
  const c = await ikinciCihaz(browser, eposta);
  await zamanaGit(c.sayfa, PAZARTESI + GUN + 11 * SAAT);
  await expect(satir(c.sayfa, 'Salı işi')).toBeVisible();
  await expect(kapanis(c.sayfa)).toHaveCount(0);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('günü kapat: internetsiz çalışır, iki cihazda değişen reddedilince söylenir ve yeniden uygulanır', async ({
  page,
  browser,
}) => {
  const eposta = await programliAc(page);
  const c = await ikinciCihaz(browser, eposta);
  for (const p of [page, c.sayfa]) await zamanaGit(p, PAZARTESI + 10 * SAAT);
  await expect(isler(page)).toHaveCount(4);
  await expect(isler(c.sayfa)).toHaveCount(4);
  await cevrimdisiHazir(page);
  await page.context().setOffline(true);
  await dugme(page, 'Örnek test: Bıraktım').click();
  await expect(isler(page)).toHaveCount(3);
  await dugme(c.sayfa, 'Örnek tekrar: Bıraktım').click();
  await expect(isler(c.sayfa)).toHaveCount(3);
  await esitlendi(c.sayfa);
  await page.context().setOffline(false);
  const ret = page.locator('.uyari').filter({ hasText: '"Günü kapat" kartındaki değişiklik kaydedilemedi' });
  await expect(ret).toContainText('Bıraktım: Örnek test', { timeout: 25_000 });
  await ret.getByRole('button', { name: 'Değişikliğimi yeniden uygula' }).click();
  await expect(ret).toHaveCount(0);
  for (const p of [page, c.sayfa]) await expect(isler(p)).toHaveText([/^Örnek sayfalar/, /^Fazla sorular/]);
  await esitlendi(page);
});

const UCLU = `HAFTA: 02.01.2027 - 09.01.2027

GÜN: 04.01.2027
1 | Fizik | Bir | 20 dk | - | Hedef | Ev
2 | Kimya | İki | 30 dk | 10 soru | Hedef | Ev

GÜN: 05.01.2027
1 | Biyoloji | Üç | 40 dk | - | Hedef | Ev
2 | Fizik | Dört | 25 dk | - | Yetişirse | Ev

GÜN: 07.01.2027
1 | Fizik | Bugünkü | 30 dk | - | Hedef | Ev`;

test('iki gün boş geçince: en çok üç iş bugüne, kalanlar "Sonraya"; oradan alınır ya da sorularak silinir', async ({
  page,
}) => {
  await programliAc(page, UCLU);
  await zamanaGit(page, PAZARTESI + GUN);
  await expect(satir(page, 'Üç')).toBeVisible();
  await expect(soruKarti(page)).toHaveCount(0);
  await zamanaGit(page, PAZARTESI + 3 * GUN);
  const secim = (ad: string) => soruKarti(page).getByRole('checkbox', { name: `${ad}: Devam` });
  await expect(soruKarti(page).getByRole('listitem')).toHaveCount(4);
  for (const ad of ['Bir', 'İki', 'Üç']) await secim(ad).click();
  await expect(secim('Dört')).toBeDisabled();
  await secim('Bir').click();
  await soruKarti(page).getByRole('button', { name: '2 iş bugüne, 2 iş "Sonraya"ya' }).click();
  await expect(soruKarti(page)).toHaveCount(0);
  await expect(gunluk(page).getByRole('listitem')).toHaveCount(3);
  await expect(satir(page, 'İki')).toContainText('10 soru');
  await expect(satir(page, 'Üç')).toBeVisible();
  await gunSec(page, '4 Ocak Pazartesi');
  await expect(satir(page, 'Bir')).toHaveCount(0);
  await gunSec(page, '7 Ocak Perşembe');

  await satirAc(page, 'Sonraya');
  await expect(sonraya(page)).toHaveText([/^Bir.*4 Ocak Pazartesi/, /^Dört/]);
  await page.getByRole('button', { name: 'Bir: Bugüne al' }).click();
  await expect(satir(page, 'Bir')).toBeVisible();
  await expect(sonraya(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Dört: Sil' }).click();
  await pencere(page).getByRole('button', { name: 'Vazgeç' }).click();
  await expect(sonraya(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Dört: Sil' }).click();
  await pencere(page).getByRole('button', { name: 'Evet, sil' }).click();
  await expect(page.locator('summary', { hasText: 'Sonraya' })).toHaveCount(0);
  await zamanaGit(page, PAZARTESI + 3 * GUN);
  await expect(gunluk(page).getByRole('listitem')).toHaveCount(4);
  await expect(page.locator('summary', { hasText: 'Sonraya' })).toHaveCount(0);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('üç iş seçimi başka cihazda değişen programı ezmez; iş kaybolmaz, söylenir', async ({ page, browser }) => {
  const eposta = await programliAc(page, UCLU);
  await zamanaGit(page, PAZARTESI + 3 * GUN);
  await expect(soruKarti(page)).toBeVisible();
  await cevrimdisiHazir(page);
  await page.context().setOffline(true);
  await soruKarti(page).getByRole('checkbox', { name: 'Bir: Devam' }).click();
  await soruKarti(page).getByRole('button', { name: '1 iş bugüne, 3 iş "Sonraya"ya' }).click();
  await expect(satir(page, 'Bir')).toBeVisible();

  const c = await persembeCihazi(browser, eposta);
  await programYaz(c.sayfa, (eski) => eski.replace('Bugünkü', 'Değişen'));
  await esitlendi(c.sayfa);
  await page.context().setOffline(false);
  const ret = page.locator('.uyari').filter({ hasText: 'Programdaki değişiklik kaydedilemedi' });
  await expect(ret).toContainText('Bugüne alınamadı: "Bir". "Sonraya"ya geçemedi: "İki", "Üç", "Dört".', { timeout: 25_000 });
  // Bütün işler yerinde: kart yeniden sorar, "Sonraya" boştur.
  await expect(soruKarti(page).getByRole('listitem')).toHaveCount(4);
  await expect(satir(page, 'Değişen')).toBeVisible();
  await expect(page.locator('summary', { hasText: 'Sonraya' })).toHaveCount(0);
  await expect(page.locator('.uyari')).toHaveCount(1);
  await soruKarti(page).getByRole('button', { name: 'Bugün sorma' }).click();
  await expect(soruKarti(page)).toHaveCount(0);
  await esitlendi(page);
});

async function persembeCihazi(browser: Browser, eposta: string) {
  const c = await cihaz(browser);
  await saat(c.sayfa, PAZARTESI + 3 * GUN);
  await girisYap(c.sayfa, eposta);
  await sekme(c.sayfa, 'Haftalık Programım');
  await expect(satir(c.sayfa, 'Bugünkü')).toBeVisible();
  return c;
}

test('Claude’a giden metin: önceki haftaların temposu, kaçan konular ve gelecek tekrarlar eklenir', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await programliAc(page);
  await satir(page, 'Örnek test').getByRole('checkbox').click();
  const sonraki = (bas: string, pzt: string, bit: string) =>
    `HAFTA: ${bas}.2027 - ${bit}.2027\nGÜN: ${pzt}.2027\n1 | Fizik | Haftanın işi | 50 dk | - | Hedef | Ev`;
  await programYaz(page, sonraki('09.01', '11.01', '16.01'));
  await zamanaGit(page, PAZARTESI + 7 * GUN);
  await satir(page, 'Haftanın işi').getByRole('checkbox').click();
  await programYaz(page, sonraki('16.01', '18.01', '23.01'));
  await zamanaGit(page, PAZARTESI + 14 * GUN);
  await denemeEkle(
    page,
    deneme('Örnek 1', '2027-01-17', { kacanlar: [soru('A konusu', { sebep: 'yolunu kuramadım' }), soru('A konusu')] }),
  );
  await sekme(page, 'Haftalık Programım');
  await expect(satir(page, 'Haftanın işi')).toBeVisible();
  await page.getByRole('button', { name: /Haftayı Claude.a gönder/ }).click();
  await expect(page.getByText('Haftanın sonucu kopyalandı')).toBeVisible();
  const metin = await page.evaluate(() => navigator.clipboard.readText());
  expect(metin).toMatch(/^HAFTA SONUCU/);
  expect(metin).toContain('Pazartesi: planlanan 1 sa 38 dk, çalışılan 48 dk');
  expect(metin).toContain('TYT Matematik | A konusu | 2 soru kaçtı | Yolunu kuramadım 1');
  expect(metin).toContain('ÖNÜMÜZDEKİ HAFTA GELECEK TEKRARLAR\nTYT Matematik | A konusu');
  expect(metin.endsWith('\nYeni haftayı yazarken günlük süreleri bu ortalamaların çok üstüne çıkarma.')).toBe(true);
});
