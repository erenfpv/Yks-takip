import { expect, test, type Page } from '@playwright/test';
import { deneme, denemeEkle, denemeyiAc, karne, pencere, soru } from './denemeYardim';
import { DK, PAZARTESI, PROGRAM, gunSec, gunluk, ikinciCihaz, programliAc, programYaz, saat, satir } from './programYardim';
import { cevrimdisiHazir, davetKodunuKur, esitlendi, sekme, uyeOl, yeniEposta } from './yardim';

test.beforeAll(() => davetKodunuKur());

const GUN = 24 * 60 * DK;
const tekrarlar = (p: Page) => gunluk(p).getByRole('group', { name: 'Tekrar' });
const ekstralar = (p: Page) => gunluk(p).getByRole('group', { name: 'Ekstra' });
const yol = { sebep: 'yolunu kuramadım' };

async function sonucYaz(p: Page, ...sonuclar: [soru: string, dogru: string][]) {
  for (const [i, [s, d]] of sonuclar.entries()) {
    await pencere(p).getByLabel('Çözülen soru').nth(i).fill(s);
    await pencere(p).getByLabel('Doğru').nth(i).fill(d);
  }
  await pencere(p).getByRole('button', { name: 'Kaydet' }).click();
  await expect(pencere(p)).toHaveCount(0);
}

test('tekrar: günde en çok iki konu gelir, sonucu sorulur, Ekstra iş olarak güne yazılır; "Önce çalış" ve "Çalıştım"', async ({
  page,
}) => {
  await programliAc(page);
  await expect(tekrarlar(page)).toHaveCount(0);
  await denemeEkle(
    page,
    deneme('Örnek 1', '2027-01-02', {
      kacanlar: [
        soru('A konusu', yol),
        ...[1, 2, 3].map(() => soru('B konusu', { ...yol, ders: 'Fizik' })),
        ...[1, 2].map(() => soru('C konusu', { ...yol, ders: 'Kimya' })),
        soru('Bilinmeyen', { sebep: 'bilmiyordum' }),
        soru('Dikkat konusu', { sebep: 'işlem ya da dikkat' }),
        soru('Süre konusu', { sebep: 'süre yetmedi', ders: 'Türkçe' }),
      ],
    }),
  );
  const bilinmeyen = karne(page).getByRole('listitem').filter({ hasText: 'Bilinmeyen' });
  await expect(karne(page).getByText('Önce çalış')).toHaveCount(1);
  await bilinmeyen.getByRole('button', { name: 'Bilinmeyen: Çalıştım' }).click();
  await expect(karne(page).getByText('Önce çalış')).toHaveCount(0);

  await sekme(page, 'Haftalık Programım');
  const satirlar = tekrarlar(page).getByRole('listitem');
  await expect(satirlar).toHaveText([/^B konusuFizik, 6 soru, 12 dk/, /^C konusuKimya, 6 soru, 12 dk/]);
  // Yalnızca bugün görünür.
  await gunSec(page, '5 Ocak Salı');
  await expect(tekrarlar(page)).toHaveCount(0);
  await gunSec(page, '4 Ocak Pazartesi');

  await tekrarlar(page).getByRole('checkbox', { name: 'B konusu' }).click();
  await pencere(page).getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByRole('alert')).toHaveText('Kaçının doğru olduğunu yaz.');
  await pencere(page).getByLabel('Doğru').fill('7');
  await pencere(page).getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByRole('alert')).toContainText('çok olamaz');
  await sonucYaz(page, ['8', '7']);
  await expect(satirlar).toHaveText([/^C konusu/]);
  await expect(ekstralar(page)).toContainText('Tekrar: B konusuTYT Fizik, 12 dk, 6 soru8 soru çözüldü');
  await expect(ekstralar(page).getByRole('checkbox')).toBeChecked();
  await expect(gunluk(page)).toContainText('12 dk, en az 3 sa');

  await tekrarlar(page).getByRole('checkbox', { name: 'C konusu' }).click();
  await sonucYaz(page, ['6', '2']);
  // İki tekrar yapıldı: üçüncüsü bugün gelmez, yarın sessizce gelir.
  await expect(tekrarlar(page)).toHaveCount(0);
  await sekme(page, 'Denemelerim');
  await expect(karne(page).getByText('Önce çalış')).toHaveCount(1);
  await expect(karne(page).getByRole('listitem').filter({ hasText: 'C konusu' })).toContainText(/Son çalışma: 4 Ocak.*Önce çalış/);
  await esitlendi(page);

  await saat(page, PAZARTESI + GUN);
  await page.reload();
  await expect(satirlar).toHaveText([/^A konusu/]);
  await saat(page, PAZARTESI + 2 * GUN);
  await page.reload();
  // %50'nin altında kalan iki gün sonra yine gelir.
  await expect(satirlar).toHaveText([/^C konusu/, /^(A konusu|Bilinmeyen)/]);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('tekrar kronometreyle: başlatılan iş "Tekrar"da durur, durunca sonucu sorulur; iki cihazda iki iş açılmaz', async ({
  page,
  browser,
}) => {
  const eposta = await programliAc(page);
  await denemeEkle(page, deneme('Örnek 1', '2027-01-02', { kacanlar: [soru('A konusu', yol)] }));
  await esitlendi(page);
  await sekme(page, 'Haftalık Programım');
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await expect(tekrarlar(tablet)).toContainText('A konusu');

  await tekrarlar(page).getByRole('button', { name: 'A konusu: Başlat' }).click();
  await expect(tekrarlar(page).getByRole('listitem')).toHaveCount(1);
  await expect(tekrarlar(page).getByRole('timer')).toBeVisible();
  await expect(tekrarlar(tablet).getByRole('timer')).toBeVisible();
  await expect(tekrarlar(tablet).getByRole('listitem')).toHaveCount(1);
  await saat(page, PAZARTESI + 20 * DK);
  await tekrarlar(page).getByRole('button', { name: 'Durdur' }).click();
  await expect(pencere(page)).toContainText('Tekrar nasıl geçti?');
  await pencere(page).getByRole('button', { name: 'Daha bitmedi' }).click();
  await expect(tekrarlar(page).getByRole('listitem')).toContainText('Tekrar: A konusu');
  await expect(tekrarlar(page).getByRole('listitem')).toContainText('20 dk çalışıldı');
  // Yetişmeyen tekrar yarın kendiliğinden gelir; taşınmaz.
  await page.getByRole('button', { name: 'Tekrar: A konusu: Düzelt', exact: true }).click();
  await expect(pencere(page).getByRole('button', { name: 'Yarına taşı' })).toHaveCount(0);
  await pencere(page).getByRole('button', { name: 'Vazgeç' }).click();

  await tekrarlar(page).getByRole('checkbox').click();
  await sonucYaz(page, ['6', '5']);
  await expect(tekrarlar(page)).toHaveCount(0);
  await expect(ekstralar(page)).toContainText('20 dk çalışıldı, 6 soru çözüldü');
  await expect(tekrarlar(tablet)).toHaveCount(0);
  await expect(ekstralar(tablet)).toContainText('20 dk çalışıldı, 6 soru çözüldü');
  await expect(ekstralar(tablet).getByRole('listitem')).toHaveCount(1);
  for (const p of [page, tablet]) await expect(p.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('aynı tekrar iki cihazda internetsiz bitirilirse iki iş olmaz, kabul edilmeyen sonuç gösterilir', async ({ page, browser }) => {
  const eposta = await programliAc(page);
  await denemeEkle(page, deneme('Örnek 1', '2027-01-02', { kacanlar: [soru('A konusu', yol)] }));
  await esitlendi(page);
  await sekme(page, 'Haftalık Programım');
  await cevrimdisiHazir(page);
  const { baglam, sayfa: tablet } = await ikinciCihaz(browser, eposta);
  await expect(tekrarlar(tablet)).toContainText('A konusu');
  await page.context().setOffline(true);
  await tekrarlar(page).getByRole('checkbox').click();
  await sonucYaz(page, ['6', '6']);
  await expect(ekstralar(page)).toContainText('6 soru çözüldü');
  await tekrarlar(tablet).getByRole('checkbox').click();
  await sonucYaz(tablet, ['10', '4']);
  await esitlendi(tablet);

  await page.context().setOffline(false);
  await expect(page.locator('.uyari').filter({ hasText: 'Tekrar: A konusu' })).toBeVisible({ timeout: 25_000 });
  await expect(ekstralar(page)).toContainText('10 soru çözüldü');
  await expect(ekstralar(page).getByRole('listitem')).toHaveCount(1);
  await sekme(page, 'Denemelerim');
  const ret = page.locator('.uyari').filter({ hasText: 'Konu karnesindeki değişiklik kaydedilemedi' });
  await expect(ret).toContainText('Tekrar: 4 Ocak Pazartesi, 6 sorunun 6 tanesi doğru');
  await expect(karne(page).getByText('Önce çalış')).toHaveCount(1);
  await ret.getByRole('button', { name: 'Değişikliğimi yeniden uygula' }).click();
  await expect(karne(page).getByText('Önce çalış')).toHaveCount(0);
  await expect(ret).toHaveCount(0);
  await baglam.close();
});

test('karma set: aynı dersten üç konu varsa tek set gelir, sonucu konu konu sorulur; "Tuttu mu?" denemenin sayfasında', async ({
  page,
}) => {
  await programliAc(page);
  await denemeEkle(
    page,
    deneme('Örnek 1', '2027-01-02', {
      kacanlar: [
        soru('A konusu', yol),
        ...[1, 2].map(() => soru('B konusu', { sebep: 'süre yetmedi' })),
        ...[1, 2, 3].map(() => soru('C konusu', { sebep: 'süre yetmedi' })),
        soru('D konusu', { ...yol, ders: 'Fizik' }),
      ],
    }),
  );
  await sekme(page, 'Haftalık Programım');
  await expect(tekrarlar(page).getByRole('listitem')).toHaveText([
    /^Karma set: 4 C konusu, 4 B konusu, 4 A konusuMatematik, 12 soru, 18 dk/,
  ]);
  await tekrarlar(page).getByRole('checkbox').click();
  await expect(pencere(page).getByRole('group')).toHaveCount(3);
  await sonucYaz(page, ['4', '4'], ['4', '1'], ['4', '4']);
  await expect(tekrarlar(page)).toHaveCount(0);
  await expect(ekstralar(page)).toContainText('12 soru çözüldü');

  await sekme(page, 'Denemelerim');
  await expect(karne(page).getByRole('listitem').filter({ hasText: 'Önce çalış' })).toHaveText([/^B konusu/]);
  await saat(page, PAZARTESI + GUN);
  const cikan = (konu: string, sorular: number[]) => ({ ders: 'Matematik', konu, sorular });
  await denemeEkle(
    page,
    deneme('Örnek 2', '2027-01-05', { konular: [cikan('A konusu', [3, 0, 0]), cikan('B konusu', [3, 0, 0])] }),
    deneme('Örnek 3', '2027-01-06'),
  );
  await denemeyiAc(page, 'Örnek 2');
  // B'nin tekrarı iyi geçmedi: kapatılmış sayılmaz.
  await expect(page.getByRole('region', { name: 'Tuttu mu?' })).toContainText(
    'Bu denemeden önce kapattığın 2 konudan 1’i çıktı, 1’i tuttu. Soru az, kesin konuşmak için erken.',
  );
  await page.goBack();
  await denemeyiAc(page, 'Örnek 3');
  await expect(page.getByRole('region', { name: 'Tuttu mu?' })).toContainText('çıkan konuları girilmediği için ölçülemedi');
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('bugünün programı yoksa tekrar yine görünür, yalnızca sonucu saklanır', async ({ page }) => {
  await saat(page, PAZARTESI);
  await uyeOl(page, yeniEposta());
  await denemeEkle(page, deneme('Örnek 1', '2027-01-02', { kacanlar: [soru('A konusu', yol)] }));
  await sekme(page, 'Haftalık Programım');
  await expect(gunluk(page)).toContainText('Bugün için program yok.');
  await expect(tekrarlar(page).getByRole('button', { name: 'A konusu: Başlat' })).toBeDisabled();
  await tekrarlar(page).getByRole('checkbox').click();
  await sonucYaz(page, ['6', '6']);
  await expect(tekrarlar(page)).toHaveCount(0);
  await sekme(page, 'Denemelerim');
  await expect(karne(page)).toContainText('Son çalışma: 4 Ocak');
  await sekme(page, 'Haftalık Programım');
  await programYaz(page, PROGRAM);
  await expect(satir(page, 'Örnek test')).toBeVisible();
  await expect(ekstralar(page)).toHaveCount(0);
  await expect(tekrarlar(page)).toHaveCount(0);
  await esitlendi(page);
});

test('ortak Cumartesi: öğleden önce başlatılan tekrar öğleden sonra da durur, ikinci kez önerilmez', async ({ page }) => {
  const CUMARTESI = Date.parse('2027-01-09T11:30:00+03:00');
  const ikinci = `HAFTA: 09.01.2027 - 16.01.2027
GÜN: 09.01.2027 Cumartesi | en az 1 saat
1 | Kimya | Yeni hafta işi | 30 dk | - | Hedef | Ev`;
  await programliAc(page, PROGRAM, CUMARTESI);
  await programYaz(page, ikinci);
  await esitlendi(page);
  // Açılışta bugünün haftası görünür: öğlene kadar bitendir.
  await page.reload();
  await denemeEkle(page, deneme('Örnek 1', '2027-01-02', { kacanlar: [soru('A konusu', yol)] }));
  await sekme(page, 'Haftalık Programım');
  await tekrarlar(page).getByRole('button', { name: 'A konusu: Başlat' }).click();
  await saat(page, CUMARTESI + 20 * DK);
  await tekrarlar(page).getByRole('button', { name: 'Durdur' }).click();
  await pencere(page).getByRole('button', { name: 'Daha bitmedi' }).click();
  await esitlendi(page);

  await saat(page, CUMARTESI + 60 * DK);
  await page.reload();
  await expect(satir(page, 'Yeni hafta işi')).toBeVisible();
  await expect(tekrarlar(page).getByRole('listitem')).toHaveCount(1);
  await expect(tekrarlar(page).getByRole('listitem')).toContainText('20 dk çalışıldı');
  await tekrarlar(page).getByRole('checkbox').click();
  await sonucYaz(page, ['6', '6']);
  await expect(tekrarlar(page)).toHaveCount(0);
  await esitlendi(page);
  await expect(page.locator('.uyari')).toHaveCount(0);
});
