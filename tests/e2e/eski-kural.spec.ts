import { expect, test } from '@playwright/test';
import { baslat, cevrimdisiHazir, davetKodunuKur, durdur, esitlendi, satirlar, sekme, uyeOl, yeniEposta } from './yardim';

// Bütün emülatörün kuralını değiştirir; bu yüzden öteki testler bittikten sonra, tek başına çalışır.
test('yeni kural metni yapıştırılmamışsa: söylenir, kronometre çalışır, internetsiz eklenen deneme kaybolmaz', async ({
  page,
}) => {
  await davetKodunuKur({ denemesiz: true });
  try {
    await uyeOl(page, yeniEposta());
    await esitlendi(page);
    await sekme(page, 'Denemelerim');
    await expect(page.getByRole('heading', { name: 'Denemelerine ulaşılamadı' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Deneme ekle' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'İçe aktar' })).toBeDisabled();

    // İnternetsiz açılışta sunucunun reddi bilinmez, ekleme açıktır.
    await cevrimdisiHazir(page);
    await page.context().setOffline(true);
    await page.reload();
    await sekme(page, 'Denemelerim');
    await page.getByRole('button', { name: 'Deneme ekle' }).click();
    await page.getByLabel('Ad', { exact: true }).fill('Örnek');
    await page.getByRole('group', { name: 'Türkçe' }).getByLabel('Doğru').fill('30');
    await page.getByRole('button', { name: 'Kaydet' }).click();
    await expect(page.locator('.deneme-listesi li')).toHaveCount(1);
    await sekme(page, 'Kronometre');
    await baslat(page, 'TYT', 'Fizik');
    await durdur(page);
    await page.context().setOffline(false);

    await esitlendi(page);
    await expect(satirlar(page)).toHaveCount(1);
    await expect(page.locator('.uyari:visible')).toHaveCount(0);
    await sekme(page, 'Denemelerim');
    await expect(page.getByRole('heading', { name: 'Bu deneme kaydedilemedi' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Formu bu sayılarla aç' })).toBeDisabled();
  } finally {
    await davetKodunuKur();
  }
  // Kural metni yapıştırılınca yazılan sayılar kaydedilebilir.
  await page.getByRole('button', { name: 'Yeniden dene' }).click();
  await page.getByRole('button', { name: 'Formu bu sayılarla aç' }).click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.locator('.deneme-listesi li')).toContainText('30 net');
  await expect(page.locator('.uyari')).toHaveCount(0);
  await esitlendi(page);
});
