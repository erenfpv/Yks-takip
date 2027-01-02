import { expect, test, type Page } from '@playwright/test';
import { DK, PAZARTESI, bolum, kaydet, ozetiAc, programYaz, programliAc, saat, satir } from './programYardim';
import { baslat, davetKodunuKur, durdur, esitlendi, satirlar, sekme, uyeOl, yeniEposta } from './yardim';

test.beforeAll(() => davetKodunuKur());

const siradaki = (p: Page) => bolum(p, 'Sıradaki iş');

test('sıradaki iş: önce Hedef, sonra Ekstra, sonra Yetişirse; görev düğmesiyle aynı işi yapar', async ({ page }) => {
  await programliAc(page);
  await page.getByRole('button', { name: 'Ekstra iş ekle' }).click();
  await page.getByLabel('Yapacağın iş').fill('Fazladan iş');
  await page.getByRole('dialog').getByLabel('Ders').selectOption({ label: 'TYT Kimya' });
  await page.getByRole('dialog').getByRole('button', { name: 'Ekle', exact: true }).click();
  await expect(satir(page, 'Fazladan iş')).toBeVisible();

  await sekme(page, 'Kronometre');
  // Okulda yapılacak iş burada görünmez.
  await expect(siradaki(page)).toContainText('Örnek test');
  await expect(siradaki(page)).toContainText('TYT Matematik, 45 dk, 25 soru');
  await expect(page.getByRole('heading', { name: 'Ne çalışacaksın?' })).toBeVisible();
  await siradaki(page).getByRole('button', { name: 'Örnek test: Başlat' }).click();
  await expect(page.locator('.calisan')).toContainText('Örnek test');
  await expect(siradaki(page)).toHaveCount(0);
  await saat(page, PAZARTESI + 20 * DK);
  await durdur(page);
  await page.getByLabel('Bu çalışmada çözülen soru').fill('7');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satirlar(page)).toHaveCount(1);

  await siradaki(page).getByRole('button', { name: 'Bugünün bütün işleri' }).click();
  await expect(satir(page, 'Örnek test')).toContainText('20 dk çalışıldı, 7 soru çözüldü');
  for (const [biten, sonraki] of [
    ['Örnek test', 'Örnek tekrar'],
    ['Örnek tekrar', 'Fazladan iş'],
    ['Fazladan iş', 'Fazla sorular'],
  ] as const) {
    await satir(page, biten).getByRole('checkbox').click();
    await sekme(page, 'Kronometre');
    await expect(siradaki(page)).toContainText(sonraki);
    await sekme(page, 'Haftalık Programım');
  }
  await satir(page, 'Fazla sorular').getByRole('checkbox').click();
  await sekme(page, 'Kronometre');
  await expect(siradaki(page)).toContainText('Bugünün işleri bitti');
  await expect(siradaki(page).getByRole('button', { name: /Başlat/ })).toHaveCount(0);

  // Bugün evde iş yoksa kart yoktur; ders seçerek başlatma durur.
  await saat(page, PAZARTESI + 48 * 60 * DK);
  await page.reload();
  await sekme(page, 'Kronometre');
  await expect(page.getByRole('heading', { name: 'Ne çalışacaksın?' })).toBeVisible();
  await expect(siradaki(page)).toHaveCount(0);
  await baslat(page, 'TYT', 'Fizik');
  await esitlendi(page);
});

test('programı olmayanda sıradaki iş kartı yoktur; "Program kaydedildi." başka sekmeye geçince kalkar', async ({ page }) => {
  await saat(page, PAZARTESI);
  await uyeOl(page, yeniEposta());
  await expect(siradaki(page)).toHaveCount(0);
  await sekme(page, 'Haftalık Programım');
  await programYaz(page, 'HAFTA: 02.01.2027 - 09.01.2027\nGÜN: 04.01.2027\n1 | Fizik | İş | 30 dk | - | Hedef | Ev');
  await expect(page.getByText('Program kaydedildi.')).toBeVisible();
  await sekme(page, 'Kronometre');
  await expect(siradaki(page)).toContainText('İş');
  await sekme(page, 'Haftalık Programım');
  await expect(satir(page, 'İş')).toBeVisible();
  await expect(page.getByText('Program kaydedildi.')).toHaveCount(0);
});

test('gerçekçi plan uyarısı: iki haftalık kayıt birikince çıkar, kaydetmeyi engellemez', async ({ page }) => {
  const hafta = (bas: string, bit: string, sali: string, dk: number) =>
    `HAFTA: ${bas} - ${bit}\nGÜN: ${sali}\n1 | Fizik | Salı işi | ${dk} dk | - | Hedef | Ev`;
  const yeterli = page.getByText('Gerçek temponla karşılaştırma, iki haftalık kayıt birikince burada çıkar.');
  await saat(page, Date.parse('2027-01-12T10:00:00+03:00'));
  await uyeOl(page, yeniEposta());
  await sekme(page, 'Haftalık Programım');
  await ozetiAc(page, hafta('26.12.2026', '02.01.2027', '29.12.2026', 60));
  await expect(yeterli).toHaveCount(0);
  await kaydet(page);
  await satir(page, 'Salı işi').getByRole('checkbox').click();
  await ozetiAc(page, hafta('02.01.2027', '09.01.2027', '05.01.2027', 100));
  await kaydet(page);
  await satir(page, 'Salı işi').getByRole('checkbox').click();

  await ozetiAc(page, hafta('16.01.2027', '23.01.2027', '19.01.2027', 200));
  await expect(page.getByText('Salı için 200 dk yazdın, son 2 Salı’da ortalama 80 dk yaptın.')).toBeVisible();
  await expect(page.getByText('Haftanın toplamı için 3 sa 20 dk yazdın, son 2 haftada ortalama 1 sa 20 dk yaptın.')).toBeVisible();
  await page.getByRole('button', { name: 'Yazıya dön' }).click();
  await page.getByLabel('Program yazısı').fill(hafta('16.01.2027', '23.01.2027', '20.01.2027', 60));
  await page.getByRole('button', { name: 'Özeti göster' }).click();
  await expect(yeterli).toBeVisible();
  await kaydet(page);
  await expect(page.getByText('Program kaydedildi.')).toBeVisible();
  await esitlendi(page);
});
