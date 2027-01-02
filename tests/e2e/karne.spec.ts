import { expect, test, type Page } from '@playwright/test';
import { deneme, denemeyiAc, kacanlar, karne, konuSatirlari, listele, pencere, soru } from './denemeYardim';
import { PAZARTESI, PROGRAM, bolum, programYaz, programliAc, saat, satir } from './programYardim';
import { cevrimdisiHazir, cihaz, davetKodunuKur, esitlendi, girisYap, kapatAc, sekme, uyeOl, yeniEposta } from './yardim';

test.beforeAll(() => davetKodunuKur());

async function soruEkle(p: Page, s: { ders: string; konu: string; no?: string; bos?: true; sebep?: string; not?: string }) {
  await kacanlar(p).getByRole('button', { name: 'Soru ekle' }).click();
  await pencere(p).getByLabel('Ders').selectOption(s.ders);
  await pencere(p).getByLabel('Konu').fill(s.konu);
  if (s.no) await pencere(p).getByLabel('Soru numarası').fill(s.no);
  if (s.bos) await pencere(p).getByRole('button', { name: 'Boş' }).click();
  if (s.sebep) await pencere(p).getByLabel('Sebep').selectOption(s.sebep);
  if (s.not) await pencere(p).getByLabel('Not').fill(s.not);
  await pencere(p).getByRole('button', { name: 'Ekle' }).click();
  await expect(pencere(p)).toHaveCount(0);
}

test('kaçan sorular elle eklenir, düzeltilir, silinir; öbür cihazda görünür, denemeyle birlikte silinir', async ({
  page,
  browser,
}) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await sekme(page, 'Denemelerim');
  await listele(page, [deneme('Örnek 1', '2026-12-20')]);
  await page.getByRole('button', { name: '1 denemeyi kaydet' }).click();
  await expect(karne(page)).toContainText('Bir denemeyi açıp kaçan sorularını ekle');
  await denemeyiAc(page, 'Örnek 1');

  // Dersi ya da konusu yazılmadan eklenmez; yarım yazı sorulmadan silinmez.
  await kacanlar(page).getByRole('button', { name: 'Soru ekle' }).click();
  await pencere(page).getByRole('button', { name: 'Ekle' }).click();
  await expect(page.getByRole('alert')).toHaveText('Dersi seç.Konuyu yaz.');
  await pencere(page).getByLabel('Konu').fill('Yarım');
  await pencere(page).getByRole('button', { name: 'Vazgeç' }).click();
  await expect(page.getByRole('heading', { name: 'Yazdıkların silinsin mi?' })).toBeVisible();
  await page.getByRole('button', { name: 'Sil ve çık' }).click();

  await soruEkle(page, { ders: 'Matematik', konu: 'Örnek konu', no: '14', bos: true, sebep: 'Yolunu kuramadım', not: 'kısa not' });
  await expect(kacanlar(page)).toContainText('Denemede 3 yanlış, 2 boş var; kaçan sorularda 0 yanlış, 1 boş yazıyor.');
  await soruEkle(page, { ders: 'Matematik', konu: 'Başka konu', no: '3' });
  await soruEkle(page, { ders: 'Türkçe', konu: 'Paragraf konusu', sebep: 'İşlem ya da dikkat' });
  const satirlar = kacanlar(page).getByRole('listitem');
  await expect(satirlar).toHaveText(['–Paragraf konusuİşlem ya da dikkatYanlış', '3Başka konuYanlış', '14Örnek konuYolunu kuramadımkısa notBoş']);

  await kacanlar(page).getByRole('button', { name: 'Matematik 3. soru, Başka konu: Düzelt' }).click();
  // Konu yazılırken o dersin kayıtlı konuları önerilir.
  await expect(page.locator('#kayitli-konular option')).toHaveCount(2);
  await pencere(page).getByLabel('Konu').fill('Örnek konu');
  await pencere(page).getByRole('button', { name: 'Kaydet' }).click();
  await expect(satirlar.nth(1)).toHaveText('3Örnek konuYanlış');

  await bolum(page, 'Çıkan konular').getByRole('button', { name: 'Konu ekle' }).click();
  await pencere(page).getByLabel('Ders').selectOption('Matematik');
  await pencere(page).getByLabel('Konu').fill('Örnek konu');
  await pencere(page).getByRole('button', { name: 'Ekle' }).click();
  await expect(page.getByRole('alert')).toContainText('Bu konudan çıkan soruların sonucunu yaz.');
  await pencere(page).getByLabel('Doğru').fill('2');
  await pencere(page).getByLabel('Yanlış').fill('1');
  await pencere(page).getByRole('button', { name: 'Ekle' }).click();
  await expect(bolum(page, 'Çıkan konular').getByRole('listitem')).toHaveText('Örnek konu2 doğru, 1 yanlış');
  await esitlendi(page);

  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await sekme(tablet, 'Denemelerim');
  await expect(konuSatirlari(tablet)).toHaveText([
    /^Örnek konuMatematik, 2 soru kaçtı, 1’i boşEn sık: Yolunu kuramadımSon çalışma: –/,
    /^Paragraf konusuTürkçe, 1 soru kaçtı, boş yok/,
  ]);
  await expect(bolum(tablet, 'Denemeden önce oku').getByRole('listitem')).toHaveText(
    /^Paragraf konusuTürkçe, Örnek 1, 20 Ara(lık)?( 2026)?, Yanlış$/,
  );
  await denemeyiAc(tablet, 'Örnek 1');
  await kacanlar(tablet).getByRole('button', { name: 'Türkçe, Paragraf konusu: Düzelt' }).click();
  await pencere(tablet).getByRole('button', { name: 'Soruyu sil' }).click();
  await tablet.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(satirlar).toHaveCount(2);

  await tablet.getByRole('button', { name: 'Sil', exact: true }).click();
  await expect(pencere(tablet)).toContainText('Kaçan soruları ve çıkan konuları da silinir.');
  await tablet.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(tablet.getByText('Henüz deneme yok')).toBeVisible();
  await expect(page.getByText('Bu deneme silinmiş.')).toBeVisible();
  for (const p of [page, tablet]) {
    await esitlendi(p);
    await expect(p.locator('.uyari')).toHaveCount(0);
  }
  await baglam.close();
});

test('içe aktar: kaçan sorular denemeyle gelir; var olan denemeye yalnız onlar eklenir, öncekiler sorulmadan değişmez', async ({
  page,
}) => {
  await uyeOl(page, yeniEposta());
  await sekme(page, 'Denemelerim');
  const uc = [soru('A konusu', { no: 1 }), soru('A konusu', { no: 2, sebep: 'bilmiyordum' }), soru('B konusu', { sonuc: 'boş' })];
  await listele(page, [deneme('Eski', '2026-12-13'), deneme('Yeni', '2026-12-20', { kacanlar: uc })]);
  await expect(page.locator('.aktar-listesi')).toContainText('3 kaçan soru');
  await expect(page.locator('.aktar-listesi')).toContainText('kaçan sorularda 2 yanlış, 1 boş yazıyor.');
  await page.getByRole('button', { name: '2 denemeyi kaydet' }).click();
  await expect(konuSatirlari(page)).toHaveText([/^A konusuMatematik, 2 soru/, /^B konusuMatematik, 1 soru kaçtı, 1’i boş/]);
  await esitlendi(page);

  // Sayıları metinde başka yazsa da var olan denemeninkiler durur.
  const baska = { Türkçe: [30, 5, 5], Sosyal: [20, 0, 0], Matematik: [37, 2, 1], Fen: [20, 0, 0] };
  const bir = [soru('C konusu', { no: 9 })];
  const metin = [
    deneme('eski', '2026-12-13', { dersler: baska, kacanlar: bir, konular: [{ ders: 'Matematik', konu: 'C konusu', sorular: [1, 1, 0] }] }),
    deneme('Yeni', '2026-12-20', { kacanlar: bir }),
  ];
  await listele(page, metin);
  const kartlar = page.locator('.aktar-listesi > li');
  await expect(kartlar.locator('.durum')).toHaveText(['Eklenecek', 'Zaten var']);
  await expect(kartlar.nth(1)).toContainText('Bu denemenin 3 kaçan sorusu zaten var. Metindeki 1 tanesiyle değiştirilsin mi?');
  await expect(page.getByRole('status').first()).toContainText('1 denemeye kaçan sorular ve konular eklenecek');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('1 denemenin kaçan soruları eklendi.')).toBeVisible();
  await expect(konuSatirlari(page)).toHaveCount(3);
  await expect(page.locator('.deneme-listesi .deneme-neti')).toHaveText(['114,25 net', '114,25 net']);

  await listele(page, metin);
  // İlki artık aynı: bir daha eklenmez. İkincisi "Değiştir" deyince değişir.
  await expect(kartlar.locator('.durum')).toHaveText(['Zaten var', 'Zaten var']);
  await expect(page.getByRole('button', { name: 'Kaydedilecek deneme yok' })).toBeDisabled();
  await kartlar.nth(1).getByRole('button', { name: 'Değiştir' }).click();
  await expect(kartlar.locator('.durum')).toHaveText(['Zaten var', 'Eklenecek']);
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(konuSatirlari(page)).toHaveText([/^C konusuMatematik, 2 soru/]);
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('analiz tarifi kopyalanır: kayıtlı konu adları içindedir', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await uyeOl(page, yeniEposta());
  await sekme(page, 'Denemelerim');
  await listele(page, [deneme('Örnek', '2026-12-20', { kacanlar: [soru('Örnek konu')] })]);
  await page.getByRole('button', { name: '1 denemeyi kaydet' }).click();
  await page.getByRole('button', { name: 'İçe aktar' }).click();
  await page.getByRole('button', { name: 'Analiz tarifini kopyala' }).click();
  await expect(page.getByText('Analiz tarifi kopyalandı.')).toBeVisible();
  const metin = await page.evaluate(() => navigator.clipboard.readText());
  expect(metin).toContain('"kacanlar":[{');
  expect(metin).toContain('- TYT Matematik: Örnek konu');
});

test('karne: bugüne iş ekleme, en son çalışma, ad değiştirme, sorarak birleştirme, ilk on konu', async ({ page }) => {
  await programliAc(page);
  await sekme(page, 'Denemelerim');
  const cok = Array.from({ length: 11 }, (_, i) => soru(`Konu ${String(i + 1).padStart(2, '0')}`));
  await listele(page, [
    deneme('Örnek 1', '2026-12-20', { kacanlar: [...cok, soru('Örnek tek'), soru('Örnek tek'), soru('Örnek tekr'), soru('Örnek tekr'), soru('Örnek tekr')] }),
    { ...deneme('Örnek 2', '2026-12-21', { kacanlar: [soru('Örnek tekr')] }), sinav: 'AYT Branş', dersler: { Matematik: [39, 1, 0] } },
  ]);
  await page.getByRole('button', { name: '2 denemeyi kaydet' }).click();
  await expect(konuSatirlari(page)).toHaveCount(10);
  await expect(konuSatirlari(page).first()).toContainText('Örnek tekrMatematik, 3 soru');
  await karne(page).getByRole('button', { name: 'Bütün konuları göster (13)' }).click();
  await expect(konuSatirlari(page)).toHaveCount(13);
  await karne(page).getByRole('button', { name: 'AYT' }).click();
  await expect(konuSatirlari(page)).toHaveText([/^Örnek tekr/]);
  await karne(page).getByRole('button', { name: 'TYT' }).click();

  // Adında konu geçen iş ("Örnek tekrar") bitince son çalışma görünür.
  await expect(konuSatirlari(page).first()).toContainText('Son çalışma: –');
  await sekme(page, 'Haftalık Programım');
  await satir(page, 'Örnek tekrar').getByRole('checkbox').click();
  await sekme(page, 'Denemelerim');
  await expect(konuSatirlari(page).first()).toContainText('Son çalışma: 4 Ocak');

  await karne(page).getByRole('button', { name: 'Örnek tekr: Bugüne ekle' }).click();
  await expect(karne(page).getByRole('button', { name: 'Örnek tekr: Bugünde var' })).toBeDisabled();
  // AYT'nin aynı adlı konusu ayrıdır.
  await karne(page).getByRole('button', { name: 'AYT' }).click();
  await expect(karne(page).getByRole('button', { name: 'Örnek tekr: Bugüne ekle' })).toBeEnabled();
  await karne(page).getByRole('button', { name: 'TYT' }).click();
  await sekme(page, 'Haftalık Programım');
  await expect(page.getByRole('group', { name: 'Ekstra' })).toContainText('Örnek tekrTYT Matematik');
  await sekme(page, 'Denemelerim');

  // Yeni ad: kaçan sorunun içindeki yazı değişmez.
  await karne(page).getByRole('button', { name: 'Örnek tekr: Adını değiştir' }).click();
  await pencere(page).getByLabel('Konunun adı').fill('Yepyeni ad');
  await pencere(page).getByRole('button', { name: 'Kaydet' }).click();
  await expect(konuSatirlari(page).first()).toContainText('Yepyeni adMatematik, 3 soru');
  // Var olan ad: önce sorulur.
  await karne(page).getByRole('button', { name: 'Örnek tek: Adını değiştir' }).click();
  await pencere(page).getByLabel('Konunun adı').fill('yepyeni AD');
  await pencere(page).getByRole('button', { name: 'Kaydet' }).click();
  await expect(pencere(page)).toContainText('"Yepyeni ad" adında bir konun zaten var.');
  await pencere(page).getByRole('button', { name: 'Birleştir' }).click();
  await expect(konuSatirlari(page).first()).toContainText('Yepyeni adMatematik, 5 soru');
  await expect(konuSatirlari(page)).toHaveCount(12);
  await denemeyiAc(page, 'Örnek 1');
  await expect(kacanlar(page).getByRole('button', { name: 'Matematik, Örnek tekr: Düzelt' })).toHaveCount(3);
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('bugünün programı yoksa konu bugüne eklenemez, nedeni yazar', async ({ page }) => {
  await saat(page, PAZARTESI);
  await uyeOl(page, yeniEposta());
  await sekme(page, 'Denemelerim');
  await listele(page, [deneme('Örnek', '2026-12-20', { kacanlar: [soru('Örnek konu')] })]);
  await page.getByRole('button', { name: '1 denemeyi kaydet' }).click();
  await expect(karne(page).getByRole('button', { name: 'Örnek konu: Bugüne ekle' })).toBeDisabled();
  await expect(karne(page)).toContainText('Bugünün programı olmadığı için');
  await sekme(page, 'Haftalık Programım');
  await programYaz(page, PROGRAM);
  await sekme(page, 'Denemelerim');
  await expect(karne(page).getByRole('button', { name: 'Örnek konu: Bugüne ekle' })).toBeEnabled();
});

test('internetsiz ekleme kaybolmaz; iki cihazda çakışan değişiklik gösterilir ve yeniden uygulanır', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await sekme(page, 'Denemelerim');
  await listele(page, [deneme('Örnek 1', '2026-12-20', { kacanlar: [soru('Ortak konu', { no: 5 })] })]);
  await page.getByRole('button', { name: '1 denemeyi kaydet' }).click();
  await esitlendi(page);
  await cevrimdisiHazir(page);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await sekme(tablet, 'Denemelerim');
  await denemeyiAc(tablet, 'Örnek 1');
  await expect(kacanlar(tablet).getByRole('listitem')).toHaveCount(1);

  // Telefon internetsiz: soru eklenir, uygulama kapatılıp açılır, konunun adı değiştirilir.
  await page.context().setOffline(true);
  await denemeyiAc(page, 'Örnek 1');
  await soruEkle(page, { ders: 'Fizik', konu: 'Telefonda eklenen', no: '2' });
  await page.goBack();
  await karne(page).getByRole('button', { name: 'Ortak konu: Adını değiştir' }).click();
  await pencere(page).getByLabel('Konunun adı').fill('Telefondaki ad');
  await pencere(page).getByRole('button', { name: 'Kaydet' }).click();
  await expect(karne(page)).toContainText('Telefondaki ad');
  const telefon = await kapatAc(page, async () => {
    await soruEkle(tablet, { ders: 'Kimya', konu: 'Tablette eklenen' });
    await tablet.goBack();
    await karne(tablet).getByRole('button', { name: 'Ortak konu: Adını değiştir' }).click();
    await pencere(tablet).getByLabel('Konunun adı').fill('Tabletteki ad');
    await pencere(tablet).getByRole('button', { name: 'Kaydet' }).click();
    await esitlendi(tablet);
  });
  await sekme(telefon, 'Denemelerim');
  await expect(karne(telefon)).toContainText('Telefonda eklenen');
  await telefon.context().setOffline(false);

  const ret = telefon.locator('.uyari').filter({ hasText: 'Kaçan sorulardaki değişiklik kaydedilemedi' });
  const adReddi = telefon.locator('.uyari').filter({ hasText: 'Konu karnesindeki değişiklik kaydedilemedi' });
  await expect(ret).toContainText('Fizik 2. soru: Telefonda eklenen, Yanlış', { timeout: 25_000 });
  await expect(ret.getByRole('listitem')).toHaveCount(1);
  await expect(adReddi).toContainText('Yeni adı: Telefondaki ad');
  await expect(karne(telefon)).toContainText('Tabletteki ad');
  await ret.getByRole('button', { name: 'Değişikliğimi yeniden uygula' }).click();
  await adReddi.getByRole('button', { name: 'Değişikliğimi yeniden uygula' }).click();
  for (const p of [telefon, tablet]) {
    await expect(konuSatirlari(p)).toHaveCount(3);
    for (const ad of ['Telefondaki ad', 'Telefonda eklenen', 'Tablette eklenen']) await expect(karne(p)).toContainText(ad);
  }
  await expect(telefon.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('kaçan soruları görmemiş cihaz denemeyi silemez; silinen denemenin sorusu sessizce kaybolmaz', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await sekme(page, 'Denemelerim');
  await listele(page, [deneme('Örnek 1', '2026-12-20'), deneme('Örnek 2', '2026-12-21')]);
  await page.getByRole('button', { name: '2 denemeyi kaydet' }).click();
  await esitlendi(page);
  await page.context().setOffline(true);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await sekme(tablet, 'Denemelerim');
  await denemeyiAc(tablet, 'Örnek 1');
  await soruEkle(tablet, { ders: 'Fizik', konu: 'Görülmeyen' });
  await tablet.goBack();
  await denemeyiAc(tablet, 'Örnek 2');
  await tablet.getByRole('button', { name: 'Sil', exact: true }).click();
  await tablet.getByRole('button', { name: 'Evet, sil' }).click();
  await esitlendi(tablet);

  await denemeyiAc(page, 'Örnek 1');
  await page.getByRole('button', { name: 'Sil', exact: true }).click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await denemeyiAc(page, 'Örnek 2');
  await soruEkle(page, { ders: 'Kimya', konu: 'Geç kalan' });
  await page.context().setOffline(false);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Bu deneme silinemedi' })).toBeVisible({ timeout: 25_000 });
  await expect(karne(page)).toContainText('Görülmeyen');
  const ret = page.locator('.uyari').filter({ hasText: 'Kaçan sorulardaki değişiklik kaydedilemedi' });
  await expect(ret).toContainText('Kimya: Geç kalan');
  await expect(ret).toContainText('Denemesi şu an kayıtlı değil.');
  await expect(ret.getByRole('button', { name: 'Değişikliğimi yeniden uygula' })).toBeDisabled();
  await ret.getByRole('button', { name: 'Bunları sil' }).click();
  await expect(ret).toHaveCount(0);

  // Görünce silinir.
  await denemeyiAc(page, 'Örnek 1');
  await page.getByRole('button', { name: 'Sil', exact: true }).click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(tablet.getByText('Henüz deneme yok')).toBeVisible();
  await expect(page.locator('.uyari')).toHaveCount(0);
  await esitlendi(page);
  await baglam.close();
});

test('pencere açıkken başka cihazda değişen soru ezilmez, yeni eklenen soru denemeyle silinmez', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await sekme(page, 'Denemelerim');
  await listele(page, [deneme('Örnek 1', '2026-12-20', { kacanlar: [soru('Örnek konu', { no: 5 })] })]);
  await page.getByRole('button', { name: '1 denemeyi kaydet' }).click();
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await sekme(tablet, 'Denemelerim');
  const duzelt = 'Matematik 5. soru, Örnek konu: Düzelt';
  for (const p of [page, tablet]) await denemeyiAc(p, 'Örnek 1');
  await kacanlar(page).getByRole('button', { name: duzelt }).click();
  await kacanlar(tablet).getByRole('button', { name: duzelt }).click();
  await pencere(tablet).getByLabel('Sebep').selectOption('Yolunu kuramadım');
  await pencere(tablet).getByRole('button', { name: 'Kaydet' }).click();
  await expect(kacanlar(page)).toContainText('Yolunu kuramadım');
  await pencere(page).getByLabel('Not').fill('telefondaki not');
  await pencere(page).getByRole('button', { name: 'Kaydet' }).click();
  const ret = page.locator('.uyari').filter({ hasText: 'Kaçan sorulardaki değişiklik kaydedilemedi' });
  await page.goBack();
  await expect(ret).toContainText('telefondaki not');
  await denemeyiAc(page, 'Örnek 1');
  for (const p of [page, tablet]) await expect(kacanlar(p).getByRole('listitem')).toHaveText('5Örnek konuYolunu kuramadımYanlış');
  await page.goBack();
  await ret.getByRole('button', { name: 'Kayıtlı olan kalsın' }).click();

  // Silme sorusu ekrandayken eklenen soru görülmemiştir.
  await denemeyiAc(page, 'Örnek 1');
  await page.getByRole('button', { name: 'Sil', exact: true }).click();
  await soruEkle(tablet, { ders: 'Fizik', konu: 'Sonradan eklenen' });
  await expect(kacanlar(page).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(page.getByRole('heading', { name: 'Bu deneme silinemedi' })).toBeVisible();
  await expect(karne(page)).toContainText('Sonradan eklenen');
  await expect(kacanlar(tablet).getByRole('listitem')).toHaveCount(2);
  await baglam.close();
});
