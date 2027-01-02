import { expect, test, type Page } from '@playwright/test';
import {
  DK,
  PAZARTESI,
  PROGRAM,
  bolum,
  gunSec,
  gunluk,
  haftalik,
  ikinciCihaz,
  kaydet,
  kutu,
  ozetiAc,
  programYaz,
  programliAc,
  saat,
  satir,
  satirAc,
  seciliGun,
  yarinaTasi,
} from './programYardim';
import {
  baslat,
  cevrimdisiHazir,
  davetKodunuKur,
  durdur,
  esitlendi,
  kapatAc,
  satirlar,
  sekme,
  uyeOl,
  yeniEposta,
} from './yardim';

test.beforeAll(() => davetKodunuKur());

test('program yapıştırılır: hata satırıyla söylenir, özet gösterilir, günler oluşur, öbür cihazda görünür', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const eposta = yeniEposta();
  await saat(page, PAZARTESI);
  await uyeOl(page, eposta);
  await sekme(page, 'Haftalık Programım');
  await expect(page.getByText('Bugün için program yok.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ekstra iş ekle' })).toBeDisabled();

  await ozetiAc(page, PROGRAM.replace('45 dk', 'epey').replace('Salı |', 'Pazar |'));
  const hata = page.getByRole('alert');
  await expect(hata).toContainText('hiçbir şey değişmedi');
  await expect(hata).toContainText('5. satır: 1 | TYT Matematik | Örnek test | epey');
  await expect(hata).toContainText('05.01.2027 Pazar değil, Salı.');
  await kutu(page).fill(PROGRAM);
  await page.getByRole('button', { name: 'Özeti göster' }).click();
  const ozet = page.locator('.ozet');
  await expect(ozet).toContainText('2 – 9 Ocak 2027');
  await expect(ozet).toContainText('2 gün, 5 görev, 3 sa 40 dk, 45 soru');
  await expect(ozet).toContainText('Yeni hafta açılacak');
  await page.getByRole('button', { name: 'Yazıya dön' }).click();
  await expect(kutu(page)).toHaveValue(PROGRAM);
  await page.getByRole('button', { name: 'Özeti göster' }).click();
  await kaydet(page);

  await expect(seciliGun(page)).toContainText('4Ocak Pazartesi3 işin hiçbiri bitmedi');
  await expect(gunluk(page)).toContainText('0 dk, en az 3 sa');
  await expect(gunluk(page).getByRole('group', { name: 'Hedefler' }).getByRole('listitem')).toHaveCount(2);
  await expect(gunluk(page).getByRole('group', { name: 'Okulda' })).toContainText('Örnek sayfalar');
  await expect(gunluk(page).getByRole('group', { name: 'Yetişirse' })).toContainText('Fazla sorular');
  // "Yetişirse" en alttadır, hedefler sırasıyladır.
  await expect(gunluk(page).locator('.gorev-ad')).toHaveText(['Örnek test', 'Örnek tekrar', 'Örnek sayfalar', 'Fazla sorular']);
  await expect(satir(page, 'Örnek test')).toContainText('TYT Matematik, 45 dk, 25 soru');
  await expect(satir(page, 'Örnek test')).toContainText('akşam');
  await expect(seciliGun(page).getByRole('button')).toHaveCount(8);
  await gunSec(page, '5 Ocak Salı');
  await expect(seciliGun(page)).toContainText('5Ocak Salı1 iş var, bitmedi');
  await expect(gunluk(page).locator('.gorev-ad')).toHaveText(['Salı işi']);
  // Kronometre ve ekstra iş yalnızca bugün içindir.
  await expect(page.getByRole('button', { name: /: Başlat$/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ekstra iş ekle' })).toHaveCount(0);
  await gunSec(page, '6 Ocak Çarşamba');
  await expect(seciliGun(page)).toContainText('Görev yazılmamış');
  await gunSec(page, '4 Ocak Pazartesi');
  // Bölümler kapalı gelir, dokununca açılır.
  await expect(bolum(page, 'Kurallar')).toHaveCount(0);
  await satirAc(page, 'Kurallar ve kaynaklar');
  await expect(bolum(page, 'Kurallar')).toContainText('Örnek kural');
  await expect(bolum(page, 'Kaynaklar')).toContainText('Örnek kitap');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await esitlendi(page);

  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await satir(tablet, 'Örnek test').getByRole('checkbox').click();
  await satirAc(tablet, 'Konu hedefleri');
  await tablet.getByRole('checkbox', { name: 'Örnek konu bitecek' }).click();
  await expect(satir(page, 'Örnek test').getByRole('checkbox')).toBeChecked();
  await satirAc(page, 'Konu hedefleri');
  await expect(page.getByRole('checkbox', { name: 'Örnek konu bitecek' })).toBeChecked();
  await expect(seciliGun(page)).toContainText('3 işin 1’i bitti');
  // İşareti kaldırmak da öbür cihaza geçer.
  await satir(page, 'Örnek test').getByRole('checkbox').click();
  await expect(satir(tablet, 'Örnek test').getByRole('checkbox')).not.toBeChecked();
  await esitlendi(tablet);
  await expect(tablet.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('görevden kronometre: dakika kendiliğinden yazılır, soru sorulur, ikinci çalışma üstüne eklenir', async ({ page }) => {
  await programliAc(page);
  await page.getByRole('button', { name: 'Örnek test: Başlat' }).click();
  await expect(satir(page, 'Örnek test').getByRole('timer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Örnek tekrar: Başlat' })).toBeDisabled();
  await saat(page, PAZARTESI + 30 * DK);
  // Kronometre sekmesinde de aynı kronometre vardır.
  await sekme(page, 'Kronometre');
  await expect(page.locator('.calisan')).toContainText('TYT Matematik');
  await expect(page.locator('.calisan')).toContainText('Örnek test');
  await page.getByRole('button', { name: 'Durdur' }).click();
  await expect(page.getByRole('dialog')).toContainText('30 dk göreve eklendi.');
  await page.getByLabel('Bu çalışmada çözülen soru').fill('12');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satirlar(page)).toHaveCount(1);
  await expect(satirlar(page).first()).toContainText('TYT Matematik');

  await sekme(page, 'Haftalık Programım');
  await expect(satir(page, 'Örnek test')).toContainText('30 dk çalışıldı, 12 soru çözüldü');
  await page.getByRole('button', { name: 'Örnek test: Başlat' }).click();
  await saat(page, PAZARTESI + 50 * DK);
  await satir(page, 'Örnek test').getByRole('button', { name: 'Durdur' }).click();
  await page.getByLabel('Bu çalışmada çözülen soru').fill('8');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satir(page, 'Örnek test')).toContainText('50 dk çalışıldı, 20 soru çözüldü');

  // Elle düzeltme toplamı değiştirir; sonraki çalışma onun üstüne eklenir.
  await page.getByRole('button', { name: 'Örnek test: Düzelt' }).first().click();
  await expect(page.getByRole('dialog')).toContainText('Eklediğin 4 Ocak Pazartesi gününe yazılır.');
  await page.getByLabel('Çalışılan dakika').fill('40');
  await page.getByLabel('Çözülen soru').fill('22');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satir(page, 'Örnek test')).toContainText('40 dk çalışıldı, 22 soru çözüldü');
  await page.getByRole('button', { name: 'Örnek test: Başlat' }).click();
  await saat(page, PAZARTESI + 60 * DK);
  await satir(page, 'Örnek test').getByRole('button', { name: 'Durdur' }).click();
  await page.getByRole('button', { name: 'Soru çözmedim' }).click();
  await expect(satir(page, 'Örnek test')).toContainText('50 dk çalışıldı, 22 soru çözüldü');

  // Kronometre kaydı silinince görevden de düşer.
  await sekme(page, 'Kronometre');
  await satirlar(page).first().getByRole('button').click();
  await page.getByRole('button', { name: 'Kaydı sil' }).click();
  await expect(page.getByRole('dialog')).toContainText('bağlı olduğu görevden de düşer');
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await sekme(page, 'Haftalık Programım');
  await expect(satir(page, 'Örnek test')).toContainText('40 dk çalışıldı');
  await esitlendi(page);
  await page.reload();
  await sekme(page, 'Haftalık Programım');
  await expect(satir(page, 'Örnek test')).toContainText('40 dk çalışıldı, 22 soru çözüldü');

  // Kayıtların hepsi silinse de elle düşülen 10 dakika sonraki çalışmadan düşülmez.
  await sekme(page, 'Kronometre');
  for (const kalan of [1, 0]) {
    await satirlar(page).first().getByRole('button').click();
    await page.getByRole('button', { name: 'Kaydı sil' }).click();
    await page.getByRole('button', { name: 'Evet, sil' }).click();
    await expect(satirlar(page)).toHaveCount(kalan);
  }
  await sekme(page, 'Haftalık Programım');
  await expect(satir(page, 'Örnek test')).not.toContainText('çalışıldı');
  await page.getByRole('button', { name: 'Örnek test: Başlat' }).click();
  await expect(satir(page, 'Örnek test').getByRole('timer')).toBeVisible();
  await saat(page, PAZARTESI + 75 * DK);
  await satir(page, 'Örnek test').getByRole('button', { name: 'Durdur' }).click();
  await page.getByRole('button', { name: 'Soru çözmedim' }).click();
  await expect(satir(page, 'Örnek test')).toContainText('15 dk çalışıldı, 2 soru çözüldü');
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('Kronometre sekmesinden başlatılan çalışma programa yazılmaz; kayıt listesi ortaktır', async ({ page }) => {
  await programliAc(page);
  // Programdaki görevle aynı ders, ama görevin kendi düğmesinden başlatılmıyor.
  await sekme(page, 'Kronometre');
  await baslat(page, 'TYT', 'Matematik');
  await saat(page, PAZARTESI + 30 * DK);
  await durdur(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(satirlar(page)).toHaveCount(1);
  await expect(satirlar(page).first()).toContainText('30 dk');
  await sekme(page, 'Haftalık Programım');
  await expect(satir(page, 'Örnek test')).toBeVisible();
  await expect(page.locator('.gorev-emek')).toHaveCount(0);

  await page.getByRole('button', { name: 'Örnek test: Başlat' }).click();
  await expect(satir(page, 'Örnek test').getByRole('timer')).toBeVisible();
  await saat(page, PAZARTESI + 50 * DK);
  await satir(page, 'Örnek test').getByRole('button', { name: 'Durdur' }).click();
  await page.getByRole('button', { name: 'Soru çözmedim' }).click();
  await expect(gunluk(page).locator('.gorev-emek')).toHaveText(['20 dk çalışıldı']);

  // İki çalışma da aynı kayıt listesinde ve günün toplamındadır.
  await sekme(page, 'Kronometre');
  await expect(satirlar(page)).toHaveCount(2);
  await expect(page.locator('.liste h3').first()).toContainText('50 dk');
  await esitlendi(page);
});

test('kronometre kaydının silinmesi kabul edilmezse görevin elle düzeltmesi de olduğu gibi kalır', async ({ page, browser }) => {
  const eposta = await programliAc(page);
  await page.getByRole('button', { name: 'Örnek test: Başlat' }).click();
  await expect(satir(page, 'Örnek test').getByRole('timer')).toBeVisible();
  await saat(page, PAZARTESI + 50 * DK);
  await satir(page, 'Örnek test').getByRole('button', { name: 'Durdur' }).click();
  await page.getByRole('button', { name: 'Soru çözmedim' }).click();
  // Düzeltme, pencere açılırken görünen süreye göre hesaplanır; önce kronometrenin süresi satırda görünmelidir.
  await expect(satir(page, 'Örnek test')).toContainText('50 dk çalışıldı');
  await page.getByRole('button', { name: 'Örnek test: Düzelt' }).first().click();
  await page.getByLabel('Çalışılan dakika').fill('40');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await expect(satir(tablet, 'Örnek test')).toContainText('40 dk çalışıldı');

  await baglam.setOffline(true);
  await sekme(tablet, 'Kronometre');
  await satirlar(tablet).first().getByRole('button').click();
  await tablet.getByRole('button', { name: 'Kaydı sil' }).click();
  await tablet.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(satirlar(tablet)).toHaveCount(0);
  await sekme(page, 'Kronometre');
  await satirlar(page).first().getByRole('button').click();
  await page.getByLabel('Dakika').fill('45');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await esitlendi(page);

  await baglam.setOffline(false);
  await expect(tablet.getByRole('heading', { name: 'Bu kayıt silinemedi' })).toBeVisible({ timeout: 25_000 });
  for (const c of [tablet, page]) {
    await sekme(c, 'Haftalık Programım');
    await expect(satir(c, 'Örnek test')).toContainText('35 dk çalışıldı');
    await expect(c.locator('.uyari').locator('visible=true')).toHaveCount(0);
  }
  await baglam.close();
});

test('3 saati geçen görev kronometresi onaylanınca göreve yazılır', async ({ page }) => {
  await programliAc(page);
  await page.getByRole('button', { name: 'Örnek tekrar: Başlat' }).click();
  await saat(page, PAZARTESI + 200 * DK);
  await satir(page, 'Örnek tekrar').getByRole('button', { name: 'Durdur' }).click();
  await expect(page.getByRole('heading', { name: 'Bu süre doğru mu?' }).locator('visible=true')).toHaveCount(1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(satir(page, 'Örnek tekrar')).not.toContainText('çalışıldı');
  await page.getByRole('button', { name: 'Düzelt ya da sil' }).click();
  await page.getByRole('spinbutton', { name: 'Saat' }).fill('1');
  await page.getByLabel('Dakika').fill('10');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByRole('dialog')).toContainText('1 sa 10 dk göreve eklendi.');
  await page.getByRole('button', { name: 'Soru çözmedim' }).click();
  await expect(satir(page, 'Örnek tekrar')).toContainText('1 sa 10 dk çalışıldı');
  await esitlendi(page);
});

test('ekstra iş eklenir; yapılmayan iş yarına taşınır, emeği korunur', async ({ page }) => {
  await programliAc(page);
  await page.getByRole('button', { name: 'Ekstra iş ekle' }).click();
  await page.getByRole('button', { name: 'Ekle', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('İşin adını yaz.');
  await page.getByLabel('Yapacağın iş').fill('Fazladan | test');
  await page.getByRole('dialog').getByLabel('Ders').selectOption('AYT Kimya');
  await page.getByRole('button', { name: 'Ekle', exact: true }).click();
  await expect(gunluk(page).getByRole('group', { name: 'Ekstra' })).toContainText('Fazladan / test');

  await page.getByRole('button', { name: 'Örnek tekrar: Düzelt' }).first().click();
  await page.getByLabel('Çalışılan dakika').fill('15');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await satir(page, 'Örnek test').getByRole('checkbox').click();
  // Biten iş taşınmaz.
  await page.getByRole('button', { name: 'Örnek test: Düzelt' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Yarına taşı' })).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Vazgeç' }).click();
  // Yazılan ama kaydedilmeyen dakika taşırken kaybolmaz: önce kaydedilir.
  await page.getByRole('button', { name: 'Örnek tekrar: Düzelt' }).click();
  await page.getByLabel('Çalışılan dakika').fill('20');
  const tasi = page.getByRole('dialog').getByRole('button', { name: 'Yarına taşı' });
  await expect(tasi).toBeDisabled();
  await page.getByLabel('Çalışılan dakika').fill('15');
  await tasi.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(satir(page, 'Örnek tekrar')).toHaveCount(0);
  await yarinaTasi(page, 'Fazladan / test');
  await expect(satir(page, 'Fazladan')).toHaveCount(0);
  await gunSec(page, '5 Ocak Salı');
  await expect(gunluk(page).getByRole('listitem')).toHaveCount(3);
  await expect(gunluk(page)).toContainText('15 dk çalışıldı');
  // Yazıda da yeni günündedir; değiştirmeden kaydetmek bir şeyi bozmaz.
  await page.getByRole('button', { name: 'Programı düzenle' }).click();
  await expect(kutu(page)).toHaveValue(/Salı \| en az 2 saat[^]*Örnek tekrar[^]*Fazladan \/ test \| - \| - \| Ekstra/);
  await page.getByRole('button', { name: 'Özeti göster' }).click();
  await expect(page.getByText('Değişen bir şey yok.')).toBeVisible();
  await kaydet(page);
  await esitlendi(page);

  // Ertesi gün.
  await saat(page, PAZARTESI + 24 * 60 * DK);
  await page.reload();
  await sekme(page, 'Haftalık Programım');
  await expect(gunluk(page).getByRole('listitem')).toHaveCount(3);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

const ESKI = `HAFTA: 26.12.2026 - 02.01.2027
GÜN: 02.01.2027 Cumartesi
1 | Fizik | Eski haftanın işi | 30 dk | - | Hedef | Ev
2 | Kimya | Yarım kalan | 30 dk | - | Hedef | Ev`;
const YENI = `HAFTA: 02.01.2027 - 09.01.2027
GÜN: 02.01.2027 Cumartesi
1 | Fizik | Yeni haftanın işi | 30 dk | - | Hedef | Ev`;

test('ortak Cumartesi 12.00’ye kadar biten, sonra yeni haftanın görevleri görünür; Pazar yeni haftaya taşınır', async ({
  page,
}) => {
  await programliAc(page, ESKI, Date.parse('2027-01-02T09:00:00+03:00'));
  await expect(satir(page, 'Eski haftanın işi')).toBeVisible();
  // Yarın hiçbir haftada değil.
  await expect(page.getByText('Yarının programı henüz yok.')).toBeVisible();
  await page.getByRole('button', { name: 'Eski haftanın işi: Düzelt' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Yarına taşı' })).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Vazgeç' }).click();
  await programYaz(page, YENI);
  // Kaydedilen hafta açılır; bugünün işleri öğlene kadar biten haftadadır.
  await haftalik(page).getByRole('combobox', { name: 'Hafta' }).selectOption('26 Aralık 2026 – 2 Ocak 2027 (bu hafta)');
  await expect(satir(page, 'Eski haftanın işi')).toBeVisible();
  await expect(satir(page, 'Yeni haftanın işi')).toHaveCount(0);

  // Emek verilmiş iş eski haftada da kalır, yenisinde baştan açılır.
  await page.getByRole('button', { name: 'Yarım kalan: Düzelt' }).first().click();
  await page.getByLabel('Çalışılan dakika').fill('10');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await yarinaTasi(page, 'Yarım kalan');
  await yarinaTasi(page, 'Eski haftanın işi');
  await expect(satir(page, 'Eski haftanın işi')).toHaveCount(0);
  await expect(satir(page, 'Yarım kalan')).toContainText('10 dk çalışıldı');
  await esitlendi(page);

  await saat(page, Date.parse('2027-01-02T12:00:00+03:00'));
  await page.reload();
  await sekme(page, 'Haftalık Programım');
  await expect(gunluk(page).locator('.gorev-ad')).toHaveText(['Yeni haftanın işi']);
  await expect(haftalik(page).getByRole('combobox', { name: 'Hafta' }).locator('option')).toHaveText([
    '2 – 9 Ocak 2027 (bu hafta)',
    '26 Aralık 2026 – 2 Ocak 2027',
  ]);
  await gunSec(page, '3 Ocak Pazar');
  await expect(gunluk(page).locator('.gorev-ad')).toHaveText(['Eski haftanın işi', 'Yarım kalan']);
  await expect(gunluk(page)).not.toContainText('çalışıldı');
  // Eski hafta açılıp bakılabilir.
  await haftalik(page).getByRole('combobox', { name: 'Hafta' }).selectOption('26 Aralık 2026 – 2 Ocak 2027');
  await gunSec(page, '2 Ocak Cumartesi');
  await expect(gunluk(page).locator('.gorev-ad')).toHaveText(['Yarım kalan']);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('düzenleme: çalışılan görev Ekstra kalır, tek gün yapıştırılınca öbür günler durur, yeni hafta eskisini silmez', async ({
  page,
}) => {
  await programliAc(page);
  await satir(page, 'Örnek test').getByRole('checkbox').click();
  await ozetiAc(page, (m) => m.split('\n').filter((s) => !/Örnek test|Fazla sorular/.test(s)).join('\n'));
  await expect(page.locator('.ozet')).toContainText('Silinecek (1): Fazla sorular');
  await expect(page.locator('.ozet')).toContainText('Çalıştığın için Ekstra olarak kalacak (1): Örnek test');
  await kaydet(page);
  await expect(gunluk(page).getByRole('group', { name: 'Ekstra' })).toContainText('Örnek test');
  await expect(satir(page, 'Örnek test').getByRole('checkbox')).toBeChecked();
  await expect(satir(page, 'Fazla sorular')).toHaveCount(0);

  await programYaz(page, 'GÜN: 05.01.2027 Salı | en az 1 saat\n1 | AYT Fizik | Salı işi | 70 dk | 30 soru | Hedef | Ev');
  await expect(satir(page, 'Örnek test')).toBeVisible();
  await gunSec(page, '5 Ocak Salı');
  await expect(gunluk(page)).toContainText('1 sa 10 dk, 30 soru');
  await satirAc(page, 'Kurallar ve kaynaklar');
  await expect(bolum(page, 'Kurallar')).toBeVisible();

  await programYaz(page, PROGRAM.replaceAll('01.2027', '02.2027').replace('09.02', '06.02').replace('Pazartesi', 'Perşembe').replace('Salı |', 'Cuma |').replace('02.02.2027 -', '30.01.2027 -'));
  const secim = haftalik(page).getByRole('combobox', { name: 'Hafta' });
  await expect(secim).toHaveValue('2027-01-30_2027-02-06');
  // Başka hafta, işi olan ilk günüyle açılır.
  await expect(seciliGun(page)).toContainText('4Şubat Perşembe');
  await expect(gunluk(page).getByRole('listitem')).toHaveCount(4);
  await secim.selectOption('2 – 9 Ocak 2027 (bu hafta)');
  await expect(seciliGun(page)).toContainText('4Ocak Pazartesi');
  await expect(gunluk(page).getByRole('listitem')).toHaveCount(3);

  await secim.selectOption('30 Ocak – 6 Şubat 2027');
  await esitlendi(page);
  await page.getByRole('button', { name: 'Bu haftayı sil' }).click();
  await expect(page.getByRole('dialog')).toContainText('5 görevi');
  await page.getByRole('button', { name: 'Vazgeç' }).click();
  await page.getByRole('button', { name: 'Bu haftayı sil' }).click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(secim).toHaveCount(0);
  await expect(gunluk(page).getByRole('listitem')).toHaveCount(3);
  await expect(satir(page, 'Örnek test').getByRole('checkbox')).toBeChecked();
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('tarif ve hafta sonucu kopyalanır', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await programliAc(page);
  const pano = () => page.evaluate(() => navigator.clipboard.readText());
  await page.getByRole('button', { name: 'Tarifi kopyala' }).click();
  await expect(page.getByText('Tarif kopyalandı.')).toBeVisible();
  expect(await pano()).toContain('sıra | ders | görev | tahmini dakika | hedef soru | tür | yer | not');
  await satir(page, 'Örnek test').getByRole('checkbox').click();
  await expect(seciliGun(page)).toContainText('3 işin 1’i bitti');
  await page.getByRole('button', { name: 'Haftayı Claude’a gönder' }).click();
  await expect(page.getByText('Haftanın sonucu kopyalandı.')).toBeVisible();
  expect(await pano()).toContain('Yapıldı: TYT Matematik | Örnek test');
  // Tarayıcı izin vermezse yazı kutuda görünür.
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('izin yok'));
  });
  await page.getByRole('button', { name: 'Tarifi kopyala' }).click();
  await expect(page.getByLabel('Kopyalanacak yazı')).toHaveValue(/HAFTA: 02\.01\.2027 - 09\.01\.2027/);
});

test('internetsiz: görev çalışılır, işaretlenir, kapatıp açınca durur; o arada tablette değişen program bozulmaz', async ({
  page,
  browser,
}) => {
  const eposta = await programliAc(page);
  await esitlendi(page);
  await cevrimdisiHazir(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await page.context().setOffline(true);

  await page.getByRole('button', { name: 'Örnek test: Başlat' }).click();
  await expect(satir(page, 'Örnek test').getByRole('timer')).toBeVisible();
  let p = await kapatAc(page);
  await saat(p, PAZARTESI + 25 * DK);
  await sekme(p, 'Haftalık Programım');
  await satir(p, 'Örnek test').getByRole('button', { name: 'Durdur' }).click();
  await p.getByLabel('Bu çalışmada çözülen soru').fill('15');
  await p.getByRole('button', { name: 'Kaydet' }).click();
  await satir(p, 'Örnek tekrar').getByRole('checkbox').click();
  await expect(satir(p, 'Örnek test')).toContainText('25 dk çalışıldı, 15 soru çözüldü');

  // Tablet, telefondaki emeği bilmeden iki görevi yazıdan çıkarır, birini değiştirir.
  await programYaz(tablet, (m) =>
    m.split('\n').filter((s) => !/Örnek t/.test(s)).join('\n').replace('Fazla sorular | 25 dk', 'Fazla sorular | 35 dk'),
  );
  await expect(satir(tablet, 'Örnek test')).toHaveCount(0);
  await esitlendi(tablet);

  await p.context().setOffline(false);
  await esitlendi(p);
  for (const c of [p, tablet]) {
    await expect(satir(c, 'Fazla sorular')).toContainText('35 dk');
    // Emek kaybolmaz: ikisi de Ekstra olarak görünür.
    const ekstra = gunluk(c).getByRole('group', { name: 'Ekstra' });
    await expect(ekstra.getByRole('listitem')).toHaveCount(2);
    await expect(ekstra).toContainText('25 dk çalışıldı, 15 soru çözüldü');
    await expect(satir(c, 'Örnek tekrar').getByRole('checkbox')).toBeChecked();
    await expect(c.locator('.uyari')).toHaveCount(0);
  }
  await baglam.close();
});

test('iki cihaz aynı programı değiştirirse ikincinin art arda yazdıkları kaybolmaz, birincinin değişikliği geri alınmaz', async ({
  page,
  browser,
}) => {
  const eposta = await programliAc(page);
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await cevrimdisiHazir(tablet);
  await baglam.setOffline(true);

  await programYaz(page, (m) => m.replace('25 soru', '40 soru'));
  await esitlendi(page);
  await programYaz(tablet, (m) => m.replace('Salı işi | 50 dk', 'Salı işi | 55 dk'));
  await programYaz(tablet, (m) => m.replace('- Örnek kural', '- Tablette yazılan kural'));
  await yarinaTasi(tablet, 'Örnek tekrar');
  await expect(satir(tablet, 'Örnek tekrar')).toHaveCount(0);
  const t = await kapatAc(tablet, () => baglam.setOffline(false));
  await expect(t.getByRole('img', { name: 'uyarı var' })).toBeVisible({ timeout: 25_000 });
  await sekme(t, 'Haftalık Programım');
  const retler = t.locator('.uyari').filter({ hasText: 'Programdaki değişiklik kaydedilemedi' });
  await expect(retler).toHaveCount(3);
  await expect(retler.nth(2)).toContainText('"Örnek tekrar" yarına taşınamadı.');
  await retler.nth(2).getByRole('button', { name: 'Tamam' }).click();
  await expect(satir(t, 'Örnek tekrar')).toBeVisible();
  await expect(satir(t, 'Örnek test')).toContainText('40 soru');
  await retler.first().getByRole('button', { name: 'Yazıyı yeniden aç' }).click();
  await expect(kutu(t)).toHaveValue(/Salı işi \| 55 dk/);
  await t.getByRole('button', { name: 'Özeti göster' }).click();
  await expect(t.locator('.ozet')).toContainText('Değişecek (1): Salı işi');
  await kaydet(t);
  await expect(satir(t, 'Örnek test')).toContainText('40 soru');
  await gunSec(t, '5 Ocak Salı');
  await expect(satir(t, 'Salı işi')).toContainText('55 dk');
  await t.getByRole('button', { name: 'Yazıyı yeniden aç' }).click();
  await t.getByRole('button', { name: 'Özeti göster' }).click();
  await expect(t.locator('.ozet')).toContainText('Değişecek (1): KURALLAR');
  await kaydet(t);
  await satirAc(t, 'Kurallar ve kaynaklar');
  await expect(bolum(t, 'Kurallar')).toContainText('Tablette yazılan kural');
  await expect(t.locator('.uyari')).toHaveCount(0);
  await expect(satir(page, 'Örnek test')).toContainText('40 soru');
  await gunSec(page, '5 Ocak Salı');
  await expect(satir(page, 'Salı işi')).toContainText('55 dk');
  await baglam.close();
});

test('yazı kutusu ya da düzeltme penceresi açıkken öbür cihazda olan iş kaybolmaz', async ({ page, browser }) => {
  const eposta = await programliAc(page);
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);

  // Pencere açıkken tablette 20 dakika yazılır; burada yalnız soru yazmak onu geri almaz.
  await page.getByRole('button', { name: 'Örnek test: Düzelt' }).first().click();
  await tablet.getByRole('button', { name: 'Örnek test: Düzelt' }).first().click();
  await tablet.getByLabel('Çalışılan dakika').fill('20');
  await tablet.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satir(page, 'Örnek test')).toContainText('20 dk çalışıldı');
  await page.getByLabel('Çözülen soru').fill('5');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satir(page, 'Örnek test')).toContainText('20 dk çalışıldı, 5 soru çözüldü');
  await expect(satir(tablet, 'Örnek test')).toContainText('20 dk çalışıldı, 5 soru çözüldü');
  await esitlendi(tablet);

  // Kutu açıkken hafta tablette silinir: yazının tamamı yeni hafta olur.
  await page.getByRole('button', { name: 'Programı düzenle' }).click();
  await tablet.getByRole('button', { name: 'Bu haftayı sil' }).click();
  await tablet.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(tablet.getByText('Bugün için program yok.')).toBeVisible();
  await esitlendi(tablet);
  await kutu(page).fill((await kutu(page).inputValue()).replace('Salı işi | 50 dk', 'Salı işi | 55 dk'));
  await page.getByRole('button', { name: 'Özeti göster' }).click();
  await expect(page.locator('.ozet')).toContainText('Yeni hafta açılacak');
  await expect(page.locator('.ozet')).toContainText('5 görev');
  await kaydet(page);
  await expect(satir(tablet, 'Örnek test')).toBeVisible();
  await expect(gunluk(tablet).getByRole('listitem')).toHaveCount(4);
  await expect(seciliGun(tablet)).toContainText('3 işin hiçbiri bitmedi');
  await satirAc(tablet, 'Kurallar ve kaynaklar');
  await expect(bolum(tablet, 'Kurallar')).toContainText('Örnek kural');
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('aynı görevi iki cihaz da değiştirirse ikincinin yazdığı gösterilir, üstüne yazılmaz', async ({ page, browser }) => {
  const eposta = await programliAc(page);
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await baglam.setOffline(true);
  const yaz = async (p: Page, dk: string) => {
    await p.getByRole('button', { name: 'Örnek test: Düzelt' }).first().click();
    await p.getByLabel('Çalışılan dakika').fill(dk);
    await p.getByRole('button', { name: 'Kaydet' }).click();
    await expect(satir(p, 'Örnek test')).toContainText('dk çalışıldı');
  };
  await yaz(page, '50');
  await esitlendi(page);
  await yaz(tablet, '35');
  await baglam.setOffline(false);
  const ret = tablet.locator('.uyari').filter({ hasText: 'Bu görevdeki değişiklik kaydedilemedi' });
  await expect(ret).toContainText('Senin yazdığın: yapılmadı, 35 dk, 0 soru', { timeout: 25_000 });
  await expect(ret).toContainText('Şu an kayıtlı olan: yapılmadı, 50 dk, 0 soru');
  await expect(satir(page, 'Örnek test')).toContainText('50 dk çalışıldı');
  await ret.getByRole('button', { name: 'Görevi düzelt' }).click();
  await expect(tablet.getByLabel('Çalışılan dakika')).toHaveValue('50');
  await tablet.getByLabel('Çalışılan dakika').fill('85');
  await tablet.getByRole('button', { name: 'Kaydet' }).click();
  await ret.getByRole('button', { name: 'Tamam' }).click();
  await expect(satir(page, 'Örnek test')).toContainText('1 sa 25 dk çalışıldı');
  await expect(tablet.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('hafta bittikten sonra görülen ret, görevin şimdiki haliyle gösterilir', async ({ page, browser }) => {
  const eposta = await programliAc(page);
  await programYaz(page, 'HAFTA: 09.01.2027 - 16.01.2027\nGÜN: 10.01.2027\n1 | Fizik | Sonraki iş | 30 dk | - | Hedef | Ev');
  // Kaydedilen hafta açılır; bu haftaya dönülür.
  await expect(satir(page, 'Sonraki iş')).toBeVisible();
  await haftalik(page).getByRole('combobox', { name: 'Hafta' }).selectOption('2 – 9 Ocak 2027 (bu hafta)');
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await baglam.setOffline(true);
  await page.getByRole('button', { name: 'Örnek test: Düzelt' }).first().click();
  await page.getByLabel('Çalışılan dakika').fill('50');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await esitlendi(page);
  await satir(tablet, 'Örnek test').getByRole('checkbox').click();
  await expect(satir(tablet, 'Örnek test').getByRole('checkbox')).toBeChecked();
  await baglam.setOffline(false);
  const ret = tablet.locator('.uyari').filter({ hasText: 'Bu görevdeki değişiklik kaydedilemedi' });
  await expect(ret).toBeVisible({ timeout: 25_000 });

  await saat(tablet, Date.parse('2027-01-10T10:00:00+03:00'));
  await tablet.reload();
  await sekme(tablet, 'Haftalık Programım');
  await expect(satir(tablet, 'Sonraki iş')).toBeVisible();
  await expect(ret).toContainText('Senin yazdığın: yapıldı, 0 dk, 0 soru');
  await expect(ret).toContainText('Şu an kayıtlı olan: yapılmadı, 50 dk, 0 soru');
  await expect(ret).not.toContainText('artık programda yok');
  // Geçmiş haftanın görevine eklenen dakika görevin kendi gününe yazılır.
  await ret.getByRole('button', { name: 'Görevi düzelt' }).click();
  await expect(tablet.getByRole('dialog')).toContainText('Eklediğin 4 Ocak Pazartesi gününe yazılır.');
  await tablet.getByRole('dialog').getByRole('button', { name: 'Vazgeç' }).click();
  await ret.getByRole('button', { name: 'Tamam' }).click();

  await expect(tablet.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('yarım yazı: sekme değişince, geri hareketinde ve öbür sekmenin formu kapanınca kaybolmaz', async ({ page }) => {
  await programliAc(page);
  await sekme(page, 'Denemelerim');
  await page.getByRole('button', { name: 'Deneme ekle' }).click();
  await page.getByLabel('Ad', { exact: true }).fill('Yarım deneme');
  await sekme(page, 'Haftalık Programım');
  await page.getByRole('button', { name: 'Programı düzenle' }).click();
  await kutu(page).fill('yarım yazı');

  // Denemeler'deki form altta kalmış olsa da kapanan yalnızca odur.
  await sekme(page, 'Denemelerim');
  await page.getByRole('button', { name: 'Vazgeç' }).click();
  await expect(page.getByRole('dialog')).toContainText('Bu denemeyi henüz kaydetmedin');
  await page.getByRole('button', { name: 'Sil ve çık' }).click();
  await expect(page.getByRole('button', { name: 'Deneme ekle' })).toBeVisible();
  // Bu sekmede kapanacak sayfa kalmadı: geri hareketi yarım yazıya götürür.
  await page.goBack();
  await expect(kutu(page)).toHaveValue('yarım yazı');
  await page.goBack();
  await expect(page.getByRole('dialog')).toContainText('Programdaki değişikliği henüz kaydetmedin');
  await page.getByRole('button', { name: 'Yazmaya dön' }).click();
  await expect(kutu(page)).toHaveValue('yarım yazı');

  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await page.getByRole('button', { name: 'Hesaptan çık' }).click();
  await expect(page.getByRole('dialog')).toContainText("Haftalık Programım'da kaydetmediğin bir yazı var");
  await page.getByRole('dialog').getByRole('button', { name: 'Vazgeç' }).click();

  await page.getByRole('button', { name: '‹ Geri' }).click();
  await page.getByRole('button', { name: 'Sil ve çık' }).click();
  await expect(satir(page, 'Örnek test')).toBeVisible();
  // Değiştirilmemiş kutu sormadan kapanır.
  await page.getByRole('button', { name: 'Programı düzenle' }).click();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(satir(page, 'Örnek test')).toBeVisible();
});
