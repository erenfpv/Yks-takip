import { expect, test, type Page } from '@playwright/test';
import {
  DK,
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
  yarimSilme,
} from './yardim';

test.beforeAll(() => davetKodunuKur());

const tablo = (p: Page) => p.getByRole('table', { name: 'Skor tablosu' });
/** Hedef saat, çalışılan, Görev %, Saat %, soru, durum. */
const skor = (p: Page, ad: string) => tablo(p).getByRole('row').filter({ has: p.getByRole('rowheader', { name: ad }) }).getByRole('cell');
const haftaGrafigi = (p: Page) => p.locator('.sutun-grafik').first();
const yol = (p: Page) => bolum(p, 'Yol Haritası');
const adim = (p: Page, ad: string) => yol(p).getByRole('listitem').filter({ hasText: ad });
const karsilastir = (p: Page) => bolum(p, 'Haftaları Karşılaştır');
const kronometreyle = async (p: Page, dk: number, simdi: number) => {
  await sekme(p, 'Kronometre');
  await baslat(p, 'TYT', 'Fizik');
  await saat(p, simdi + dk * DK);
  await durdur(p);
  await sekme(p, 'Haftalık Programım');
};
async function adimEkle(p: Page, metin: string, grup = '', bitis = '', not = '') {
  await satirAc(p, 'Yol Haritası');
  await yol(p).getByRole('button', { name: 'Adım ekle' }).click();
  await p.getByRole('textbox', { name: 'Adım' }).fill(metin);
  await p.getByLabel('Grup').fill(grup);
  await p.getByLabel('Bitiş tarihi').fill(bitis);
  await p.getByLabel('Not').fill(not);
  await p.getByRole('button', { name: 'Ekle', exact: true }).click();
}
async function elleYaz(p: Page, ad: string, dk: string, soru: string) {
  await p.getByRole('button', { name: `${ad}: Düzelt` }).first().click();
  await p.getByLabel('Çalışılan dakika').fill(dk);
  await p.getByLabel('Çözülen soru').fill(soru);
  await p.getByRole('button', { name: 'Kaydet' }).click();
}

test('hafta grafiği ve skor tablosu: yapılan iş, bağlı olmayan çalışma, plansız gün, eksik gün', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await programliAc(page);
  await satirAc(page, 'Görev ve saat grafiği');
  await satirAc(page, 'Skor tablosu');
  // Plan 145 dk (Yetişirse girmez), hedef soru 25.
  await expect(skor(page, 'Pazartesi')).toHaveText(['2 sa 25 dk', '0 dk', '%0', '%0', '0 / 25', 'Bugün']);
  await expect(skor(page, 'Hafta')).toHaveText(['3 sa 15 dk', '0 dk', '%0', '%0', '0 / 45', '—']);

  await elleYaz(page, 'Örnek test', '50', '20');
  await satir(page, 'Örnek test').getByRole('checkbox').click();
  await expect(skor(page, 'Pazartesi')).toHaveText(['2 sa 25 dk', '50 dk', '%31', '%34', '20 / 25', 'Bugün']);
  // Kronometre sekmesindeki çalışma Saat %'ye girer, Görev %'ye girmez.
  await kronometreyle(page, 30, PAZARTESI);
  await expect(skor(page, 'Pazartesi')).toHaveText(['2 sa 25 dk', '1 sa 20 dk', '%31', '%55', '20 / 25', 'Bugün']);
  await expect(page.getByText('Göreve bağlı olmayan çalışma: 30 dk.')).toBeVisible();
  await expect(page.locator('.gorev-emek').first()).toContainText('50 dk çalışıldı');

  // Kronometresiz işaretlenen işin tahmini dakikası yazılı olduğu güne girer; bağlı olmayan fizik çalışması düşülür.
  await satir(page, 'Örnek tekrar').getByRole('checkbox').click();
  await expect(skor(page, 'Pazartesi')).toHaveText(['2 sa 25 dk', '2 sa 20 dk', '%72', '%97', '20 / 25', 'Bugün']);
  await satir(page, 'Fazla sorular').getByRole('checkbox').click();
  await expect(skor(page, 'Pazartesi').nth(1)).toHaveText('2 sa 20 dk');
  await expect(page.getByText('İşaretten gelen süre: 1 sa.')).toBeVisible();
  await expect(gunluk(page).locator('.gun-isleri-basi')).toContainText('2 sa 20 dk');
  // "0" yazılırsa işaretten süre gelmez; kutu boşaltılınca yeniden gelir.
  await page.getByRole('button', { name: 'Örnek tekrar: Düzelt' }).click();
  await expect(page.getByLabel('Çalışılan dakika')).toHaveValue('');
  await expect(page.getByRole('dialog')).toContainText('tahmini 60 dk sayılır');
  await page.getByLabel('Çalışılan dakika').fill('0');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(skor(page, 'Pazartesi').nth(1)).toHaveText('1 sa 20 dk');
  await page.getByRole('button', { name: 'Örnek tekrar: Düzelt' }).click();
  await page.getByLabel('Çalışılan dakika').fill('');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(skor(page, 'Pazartesi').nth(1)).toHaveText('2 sa 20 dk');
  for (const ad of ['Örnek tekrar', 'Fazla sorular']) await satir(page, ad).getByRole('checkbox').click();
  await expect(skor(page, 'Pazartesi')).toHaveText(['2 sa 25 dk', '1 sa 20 dk', '%31', '%55', '20 / 25', 'Bugün']);

  // Dokunulan günün sayıları grafiğin başlığında yazar; dokunulmadıysa haftanınki.
  const grafik = haftaGrafigi(page);
  await expect(grafik).toContainText('Bütün hafta');
  await expect(grafik).toContainText(/Görev %23\s*Saat %41\s*Hedef %85/);
  await grafik.getByRole('img').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
  await expect(grafik).toContainText('4 Ocak Pazartesi');
  await expect(grafik).toContainText(/Görev %31\s*Saat %55/);
  await expect(grafik.locator('.hedef-cizgisi')).toHaveCount(1);

  // Çarşamba plan yok: yüzde yerine çizgi, çalışma "Ekstra". Pazartesi 3 saati, Salı 2 saati tutmadı.
  const carsamba = PAZARTESI + 48 * 60 * DK;
  await saat(page, carsamba);
  await page.reload();
  await kronometreyle(page, 25, carsamba);
  await satirAc(page, 'Görev ve saat grafiği');
  await expect(page.locator('.kapali-satir > summary').filter({ hasText: 'Skor tablosu' })).toContainText('2 gün eksik');
  await satirAc(page, 'Skor tablosu');
  await expect(skor(page, 'Çarşamba')).toHaveText(['—', '25 dkEkstra', '—', '—', '—', 'Bugün']);
  await expect(skor(page, 'Pazartesi').last()).toHaveText('Eksik');
  await expect(tablo(page).locator('tr.eksik')).toHaveCount(2);
  await expect(haftaGrafigi(page).locator('text.eksik')).toHaveText(['Pzt4', 'Sal5']);
  // Plansız günün çalışması haftanın toplamındadır.
  await expect(skor(page, 'Hafta')).toHaveText(['3 sa 15 dk', '1 sa 45 dk', '%23', '%54', '20 / 45', '—']);

  // Salı'nın işi Çarşamba yapılınca plan Salı'da kalır, emek Çarşamba'ya girer.
  await gunSec(page, '5 Ocak Salı');
  await elleYaz(page, 'Salı işi', '40', '10');
  await expect(skor(page, 'Salı').nth(1)).toHaveText('0 dk');
  await expect(skor(page, 'Çarşamba')).toHaveText(['—', '1 sa 5 dkEkstra', '—', '—', '10', 'Bugün']);

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('hedef çizgisi değiştirilir, öbür cihazda da aynıdır', async ({ page, browser }) => {
  const eposta = await programliAc(page);
  await satirAc(page, 'Görev ve saat grafiği');
  await page.getByRole('button', { name: 'Hedef çizgisini değiştir' }).click();
  await page.getByRole('dialog').getByLabel('Yüzde').fill('250');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('1 ile 200 arasında');
  await page.getByRole('dialog').getByLabel('Yüzde').fill('70');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(haftaGrafigi(page)).toContainText('Hedef %70');
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await expect(tablet.locator('.kapali-satir').first()).toContainText('Hedef %70');
  await satirAc(tablet, 'Görev ve saat grafiği');
  await expect(haftaGrafigi(tablet)).toContainText('Hedef %70');
  await baglam.close();
});

test('ortak Cumartesi: bağlı olmayan çalışma saate göre ayrılır; öbür haftaya taşınan yarım işin planı oraya geçer', async ({
  page,
}) => {
  const sabah = Date.parse('2027-01-02T11:00:00+03:00');
  await programliAc(
    page,
    `HAFTA: 26.12.2026 - 02.01.2027
GÜN: 02.01.2027
1 | Fizik | Kalan iş | 30 dk | 5 soru | Hedef | Ev
2 | Kimya | Yarım kalan | 60 dk | 10 soru | Hedef | Ev`,
    sabah,
  );
  await programYaz(page, 'HAFTA: 02.01.2027 - 09.01.2027\nGÜN: 02.01.2027\n1 | Fizik | Yeni iş | 40 dk | - | Hedef | Ev');
  await haftalik(page).getByRole('combobox', { name: 'Hafta' }).selectOption('26 Aralık 2026 – 2 Ocak 2027 (bu hafta)');
  await satirAc(page, 'Skor tablosu');
  await elleYaz(page, 'Yarım kalan', '10', '3');
  await expect(skor(page, 'Hafta')).toHaveText(['1 sa 30 dk', '10 dk', '%0', '%11', '3 / 15', '—']);
  await yarinaTasi(page, 'Yarım kalan');
  // Emek burada kalır, planı yeni haftaya geçer.
  await expect(gunluk(page).getByRole('group', { name: 'Ekstra' })).toContainText('Yarım kalan');
  await expect(satir(page, 'Yarım kalan')).toContainText('10 dk çalışıldı, 3 soru çözüldü');
  // İkinci kez taşınmaz.
  await page.getByRole('button', { name: 'Yarım kalan: Düzelt' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Yarına taşı' })).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Vazgeç' }).click();
  await expect(skor(page, 'Hafta')).toHaveText(['30 dk', '10 dk', '%0', '%33', '3 / 5', '—']);

  await kronometreyle(page, 20, sabah);
  const ogleden = Date.parse('2027-01-02T12:30:00+03:00');
  await saat(page, ogleden);
  await page.reload();
  await kronometreyle(page, 45, ogleden);
  await haftalik(page).getByRole('combobox', { name: 'Hafta' }).selectOption('26 Aralık 2026 – 2 Ocak 2027');
  await satirAc(page, 'Skor tablosu');
  await expect(skor(page, 'Hafta')).toHaveText(['30 dk', '30 dk', '%0', '%100', '3 / 5', '—']);
  await haftalik(page).getByRole('combobox', { name: 'Hafta' }).selectOption('2 – 9 Ocak 2027 (bu hafta)');
  await expect(skor(page, 'Cumartesi')).toHaveText(['40 dk', '45 dk', '%0', '%113', '—', 'Bugün']);
  await expect(skor(page, 'Pazar').first()).toHaveText('1 sa');
  await expect(skor(page, 'Hafta')).toHaveText(['1 sa 40 dk', '45 dk', '%0', '%45', '0 / 10', '—']);
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('hafta silinip başka tarihle açılınca kronometre çalışması grafikten kaybolmaz', async ({ page }) => {
  await programliAc(page);
  await page.getByRole('button', { name: 'Örnek test: Başlat' }).click();
  await expect(satir(page, 'Örnek test').getByRole('timer')).toBeVisible();
  await saat(page, PAZARTESI + 40 * DK);
  await satir(page, 'Örnek test').getByRole('button', { name: 'Durdur' }).click();
  await page.getByRole('button', { name: 'Soru çözmedim' }).click();
  await satirAc(page, 'Skor tablosu');
  await expect(skor(page, 'Pazartesi').nth(1)).toHaveText('40 dk');
  await esitlendi(page);
  await page.getByRole('button', { name: 'Bu haftayı sil' }).click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(page.getByText('Bugün için program yok.')).toBeVisible();
  await programYaz(page, 'HAFTA: 03.01.2027 - 09.01.2027\nGÜN: 04.01.2027\n1 | Fizik | Yeni iş | 80 dk | - | Hedef | Ev');
  await satirAc(page, 'Skor tablosu');
  await expect(skor(page, 'Pazartesi')).toHaveText(['1 sa 20 dk', '40 dk', '%0', '%50', '—', 'Bugün']);
  await expect(page.getByText('Göreve bağlı olmayan çalışma: 40 dk.')).toBeVisible();
  await sekme(page, 'Kronometre');
  await expect(satirlar(page)).toHaveCount(1);
});

test('yol haritası: adımlar topluca eklenir, işaretlenir, düzeltilir, silinir; internetsiz de çalışır', async ({
  page,
}) => {
  await programliAc(page);
  await esitlendi(page);
  await cevrimdisiHazir(page);
  await satirAc(page, 'Yol Haritası');
  await yol(page).getByRole('button', { name: 'Adım ekle' }).click();
  await page.getByRole('button', { name: 'Ekle', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Adımı yaz.');
  // Yarım yazı yanlışlıkla kapanmaz.
  await page.getByRole('textbox', { name: 'Adım' }).fill('Yarım');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toContainText('Henüz kaydetmedin.');
  await page.getByRole('button', { name: 'Yazmaya dön' }).click();
  await expect(page.getByRole('textbox', { name: 'Adım' })).toHaveValue('Yarım');
  await page.getByRole('button', { name: 'Vazgeç' }).click();
  await page.getByRole('button', { name: 'Sil ve çık' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await adimEkle(page, '- Örnek test 1\n- Örnek test 2\n\n- Örnek test 3', '1. hafta', '2027-01-10', 'iki tur');
  await adimEkle(page, 'Örnek test 4', '2. hafta');
  await expect(yol(page)).toContainText('%0 bitti, 0 / 4 adım');
  await expect(adim(page, 'Örnek test 1')).toContainText('Bitiş: 10 Ocak 2027');
  await expect(adim(page, 'Örnek test 1')).toContainText('iki tur');
  await esitlendi(page);

  await page.context().setOffline(true);
  await adim(page, 'Örnek test 2').getByRole('checkbox').click();
  await expect(yol(page)).toContainText('%25 bitti, 1 / 4 adım');
  await expect(yol(page).locator('summary')).toHaveText([/1\. hafta\s*1 \/ 3, %33/, /2\. hafta\s*0 \/ 1, %0/]);
  await page.getByRole('button', { name: 'Örnek test 4: Düzelt' }).click();
  await page.getByRole('textbox', { name: 'Adım' }).fill('Örnek deneme');
  await page.getByLabel('Grup').fill('1. Hafta');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(yol(page).locator('summary')).toHaveCount(1);
  await page.getByRole('button', { name: 'Örnek test 3: Düzelt' }).click();
  await page.getByRole('button', { name: 'Adımı sil' }).click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(yol(page)).toContainText('%33 bitti, 1 / 3 adım');
  const p = await kapatAc(page);
  await sekme(p, 'Haftalık Programım');
  await expect(p.locator('.kapali-satir > summary').filter({ hasText: 'Yol Haritası' })).toContainText('%33');
  await satirAc(p, 'Yol Haritası');
  await expect(yol(p)).toContainText('%33 bitti, 1 / 3 adım');
  await p.context().setOffline(false);
  await esitlendi(p);
  await expect(yol(p).locator('.gorev-ad')).toHaveText(['Örnek test 1', 'Örnek test 2', 'Örnek deneme']);
  await expect(p.locator('.uyari')).toHaveCount(0);
});

test('uygulama silmenin tam ortasında kapanırsa silme sonra tamamlanır, boş yere uyarı çıkmaz', async ({ page }) => {
  await programliAc(page);
  await adimEkle(page, 'Örnek adım');
  await kronometreyle(page, 20, PAZARTESI);
  await esitlendi(page);
  await cevrimdisiHazir(page);
  await page.context().setOffline(true);
  const kalan = [await yarimSilme(page, 'adimlar'), await yarimSilme(page, 'oturumlar')];
  const p = await kapatAc(page);
  await p.context().setOffline(false);
  for (const say of kalan) await expect.poll(say, { timeout: 25_000 }).toBe(0);
  await esitlendi(p);
  await sekme(p, 'Haftalık Programım');
  await satirAc(p, 'Yol Haritası');
  await satirAc(p, 'Skor tablosu');
  await expect(yol(p)).toContainText('Henüz adım yok');
  await expect(skor(p, 'Pazartesi').nth(1)).toHaveText('0 dk');
  await expect(p.locator('.uyari')).toHaveCount(0);
});

test('aynı adımı iki cihaz değiştirirse yalnız dokunulan alan yeniden uygulanır; silinmiş adım yeniden eklenebilir', async ({
  page,
  browser,
}) => {
  const eposta = await programliAc(page);
  await adimEkle(page, 'Örnek adım\nSilinecek adım', '', '2027-01-10');
  await esitlendi(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await satirAc(tablet, 'Yol Haritası');
  await expect(adim(tablet, 'Örnek adım')).toBeVisible();
  await baglam.setOffline(true);

  // Telefon: not yazar, bitti işaretler, öbür adımı siler.
  await page.getByRole('button', { name: 'Örnek adım: Düzelt' }).click();
  await page.getByLabel('Not').fill('3 yanlış');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await adim(page, 'Örnek adım').getByRole('checkbox').click();
  await expect(adim(page, 'Örnek adım').getByRole('checkbox')).toBeChecked();
  await page.getByRole('button', { name: 'Silinecek adım: Düzelt' }).click();
  await page.getByRole('button', { name: 'Adımı sil' }).click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await esitlendi(page);

  // Tablet internetsiz: iki ayrı düzeltme, ikisi de aynı kartta görünür.
  for (const [alan, deger] of [['Bitiş tarihi', '2027-01-12'], ['Grup', 'Örnek grup']] as const) {
    await tablet.getByRole('button', { name: 'Örnek adım: Düzelt' }).click();
    await tablet.getByLabel(alan).fill(deger);
    await tablet.getByRole('button', { name: 'Kaydet' }).click();
  }
  await expect(yol(tablet).locator('summary').last()).toContainText('Örnek grup');
  await adim(tablet, 'Silinecek adım').getByRole('checkbox').click();
  await expect(adim(tablet, 'Silinecek adım').getByRole('checkbox')).toBeChecked();
  await baglam.setOffline(false);

  const retler = tablet.locator('.uyari').filter({ hasText: 'Yol haritasındaki değişiklik kaydedilemedi' });
  await expect(retler).toHaveCount(2, { timeout: 25_000 });
  const ret = retler.filter({ hasText: 'Örnek adım' });
  await expect(ret.getByRole('listitem')).toHaveText([
    'Grup: Örnek grup (şu an kayıtlı olan: yok)',
    'Bitiş: 12 Ocak 2027 (şu an kayıtlı olan: 10 Ocak 2027)',
  ]);
  await ret.getByRole('button', { name: 'Değişikliğimi yeniden uygula' }).click();
  for (const c of [tablet, page]) {
    // Bütün adımları biten grup kapalı gelir.
    await yol(c).locator('summary').filter({ hasText: 'Örnek grup' }).click();
    await expect(adim(c, 'Örnek adım')).toContainText('Bitiş: 12 Ocak 2027');
    await expect(adim(c, 'Örnek adım')).toContainText('3 yanlış');
    await expect(adim(c, 'Örnek adım').getByRole('checkbox')).toBeChecked();
  }
  await expect(retler).toContainText('Bu adım kayıtlı değil');
  await retler.getByRole('button', { name: 'Yeniden ekle' }).click();
  await yol(page).locator('summary').filter({ hasText: 'Grupsuz' }).click();
  await expect(adim(page, 'Silinecek adım').getByRole('checkbox')).toBeChecked();
  await expect(tablet.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('haftalar karşılaştırılır: toplam saat ve Görev %, daha eskiler istenince', async ({ page }) => {
  await programliAc(page);
  await satirAc(page, 'Haftaları karşılaştır');
  await expect(karsilastir(page)).toContainText('İkinci haftan başlayınca');
  // Pazar'dan Cumartesi'ye, dokuz eski hafta ve henüz başlamamış bir hafta.
  const tarih = (gun: number) =>
    new Date(Date.parse('2027-01-03T00:00:00Z') + gun * 86_400_000).toISOString().slice(0, 10).split('-').reverse().join('.');
  for (const n of [1, -1, -2, -3, -4, -5, -6, -7, -8, -9]) {
    await programYaz(
      page,
      `HAFTA: ${tarih(n * 7)} - ${tarih(n * 7 + 6)}\nGÜN: ${tarih(n * 7 + 1)}\n1 | Fizik | İş ${n} | 60 dk | - | Hedef | Ev`,
    );
    if (n > -2) continue;
    // Eski haftanın işi sonradan işaretlenir ve dakikası yazılır: kendi gününe girer.
    await elleYaz(page, `İş ${n}`, String(n * -10), '0');
    if (n % 2 === 0) await satir(page, `İş ${n}`).getByRole('checkbox').click();
  }
  const [saatler, gorev] = [karsilastir(page).locator('.sutun-grafik').nth(0), karsilastir(page).locator('.sutun-grafik').nth(1)];
  await satirAc(page, 'Haftaları karşılaştır');
  await expect(saatler).toContainText('2 – 9 Ocak 2027 (sürüyor)');
  const etiket = (g: typeof saatler) => g.getByRole('img').getAttribute('aria-label');
  expect(await etiket(saatler)).toContain('20 – 26 Aralık 2026, Çalışılan 20 dk');
  expect(await etiket(gorev)).toContain('20 – 26 Aralık 2026, Görev %100; 27 Aralık 2026 – 2 Ocak 2027, Görev %0');
  expect((await etiket(saatler))!.split(';')).toHaveLength(8);
  expect(await etiket(saatler)).not.toContain('10 – 16 Ocak');
  await page.getByRole('button', { name: 'Daha eski haftaları göster' }).click();
  await expect(page.getByRole('button', { name: 'Daha eski haftaları göster' })).toHaveCount(0);
  await expect(saatler.getByRole('img')).toHaveAttribute('aria-label', /Çalışılan 1 sa 30 dk/);
  expect((await etiket(saatler))!.split(';')).toHaveLength(10);
  await esitlendi(page);
});
