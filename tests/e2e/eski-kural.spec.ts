import { expect, test } from '@playwright/test';
import { programliAc, satir, satirAc } from './programYardim';
import { baslat, cevrimdisiHazir, davetKodunuKur, durdur, esitlendi, satirlar, sekme, uyeOl, yeniEposta } from './yardim';

// Bütün emülatörün kuralını değiştirir; bu yüzden öteki testler bittikten sonra, sırayla ve tek başına çalışır.
test.describe.configure({ mode: 'default' });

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

test('program kuralı yapıştırılmamışsa: söylenir, kronometre çalışır, program eklenemez', async ({ page }) => {
  await davetKodunuKur({ programsiz: true });
  try {
    await uyeOl(page, yeniEposta());
    await baslat(page, 'TYT', 'Fizik');
    await durdur(page);
    await expect(satirlar(page)).toHaveCount(1);
    await esitlendi(page);
    await sekme(page, 'Haftalık Programım');
    await expect(page.getByRole('heading', { name: 'Programına ulaşılamadı' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Programı düzenle' })).toBeDisabled();

    // İnternetsiz açılışta ret bilinmez; yine de program eklenemez, çünkü göreve bağlı kronometre kaydı kaybolurdu.
    await cevrimdisiHazir(page);
    await page.context().setOffline(true);
    await page.reload();
    await sekme(page, 'Haftalık Programım');
    await expect(page.getByText('Programı bu cihazda ilk kez açmak için internet gerekiyor.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Programı düzenle' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Ekstra iş ekle' })).toBeDisabled();
    await page.context().setOffline(false);
    await expect(page.getByRole('heading', { name: 'Programına ulaşılamadı' })).toBeVisible({ timeout: 25_000 });
  } finally {
    await davetKodunuKur();
  }
  await page.getByRole('button', { name: 'Yeniden dene' }).click();
  await expect(page.getByRole('button', { name: 'Programı düzenle' })).toBeEnabled();
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('yol haritası kuralı yapıştırılmamışsa: yalnız o bölüm ve hedef çizgisini değiştirme kapanır', async ({ page }) => {
  await davetKodunuKur({ adimsiz: true });
  const yol = page.getByRole('region', { name: 'Yol Haritası' });
  try {
    await programliAc(page);
    // Bölümün kendisi kapalıyken de söylenir.
    await expect(page.getByRole('heading', { name: 'Yol haritasına ulaşılamadı' })).toBeVisible();
    await satirAc(page, 'Yol Haritası');
    await satirAc(page, 'Görev ve saat grafiği');
    await expect(yol.getByRole('button', { name: 'Adım ekle' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Hedef çizgisini değiştir' })).toBeDisabled();
    // Program, grafikler ve görevden kronometre çalışır.
    await satir(page, 'Örnek test').getByRole('checkbox').click();
    await expect(page.locator('.sutun-grafik').first()).toContainText('Görev %23');
    await page.getByRole('button', { name: 'Örnek tekrar: Başlat' }).click();
    await expect(satir(page, 'Örnek tekrar').getByRole('timer')).toBeVisible();
    await esitlendi(page);

    // İnternetsiz açılışta ret bilinmez; yazılan adım bağlanınca kaybolmaz, kartta durur.
    await cevrimdisiHazir(page);
    await page.context().setOffline(true);
    await page.reload();
    await sekme(page, 'Haftalık Programım');
    await satirAc(page, 'Yol Haritası');
    await yol.getByRole('button', { name: 'Adım ekle' }).click();
    await page.getByRole('textbox', { name: 'Adım' }).fill('Bekleyen adım');
    await page.getByLabel('Grup').fill('Örnek grup');
    await page.getByRole('button', { name: 'Ekle', exact: true }).click();
    await expect(yol.getByRole('listitem')).toContainText('Bekleyen adım');
    // Okumanın reddi yazmanınkinden önce gelir: listede kaydedilmemiş adım takılı kalır, kart ona "kayıtlı" dememelidir.
    const okunamadi = page.getByRole('heading', { name: 'Yol haritasına ulaşılamadı' });
    await page.route(
      /\/Write\/channel/,
      async (istek) => {
        await okunamadi.waitFor({ timeout: 25_000 });
        await istek.continue();
      },
      { times: 1 },
    );
    await page.context().setOffline(false);
    const ret = page.locator('.uyari').filter({ hasText: 'Yol haritasındaki değişiklik kaydedilemedi' });
    await expect(ret).toContainText('Bekleyen adım', { timeout: 25_000 });
    await expect(ret).toContainText('Grup: Örnek grup');
    await expect(ret.getByRole('button', { name: 'Yeniden ekle' })).toBeDisabled();
  } finally {
    await davetKodunuKur();
  }
  await page.getByRole('button', { name: 'Yeniden dene' }).click();
  await page.getByRole('button', { name: 'Yeniden ekle' }).click();
  await expect(yol.getByRole('listitem')).toContainText('Bekleyen adım');
  await expect(page.locator('.uyari')).toHaveCount(0);
  await esitlendi(page);
});

test('5. parçanın kuralı yapıştırılmamışsa: yalnız yeni bölümler kapanır, eski özellikler çalışır', async ({ page }) => {
  await davetKodunuKur({ dongusuz: true });
  const metin = (ad: string) =>
    JSON.stringify({
      denemeler: [
        {
          ...{ tarih: '2026-12-20', ad, sinav: 'TYT', dersler: { Türkçe: [39, 1, 0], Matematik: [40, 0, 0] } },
          kacanlar: [{ ders: 'Türkçe', konu: 'Örnek konu', sonuc: 'yanlış' }],
        },
      ],
    });
  const iceAktar = async (ad: string) => {
    await page.getByRole('button', { name: 'İçe aktar' }).click();
    await page.getByLabel('Deneme metni').fill(metin(ad));
    await page.getByRole('button', { name: 'Listeyi göster' }).click();
  };
  try {
    await programliAc(page);
    await expect(page.locator('.uyari:visible')).toHaveCount(0);
    await satir(page, 'Örnek test').getByRole('checkbox').click();
    await expect(satir(page, 'Örnek test').getByRole('checkbox')).toBeChecked();
    await expect(page.getByText('Tekrar, Günü kapat, Sonraya ve bildirimler kapalı.')).toBeVisible();
    await sekme(page, 'Denemelerim');
    await expect(page.getByRole('heading', { name: 'Kaçan sorulara ve konu karnesine ulaşılamadı' })).toBeVisible();
    // Deneme kaydedilir; kaçan soruların kaydedilemeyeceği önceden yazar.
    await iceAktar('Örnek 1');
    await expect(page.getByText('Kaçan sorular ve çıkan konular şimdi kaydedilemez')).toBeVisible();
    await page.getByRole('button', { name: '1 denemeyi kaydet' }).click();
    await expect(page.locator('.deneme-listesi li')).toHaveCount(1);
    await page.locator('.deneme-listesi li').getByRole('button').click();
    await expect(page.getByRole('button', { name: 'Soru ekle' })).toBeDisabled();
    await expect(page.getByRole('region', { name: 'Kaçan sorular' })).toContainText('Kaçan sorular kapalı.');
    // Denemeler eskisi gibi silinir.
    await page.getByRole('button', { name: 'Sil', exact: true }).click();
    await page.getByRole('button', { name: 'Evet, sil' }).click();
    await expect(page.getByText('Henüz deneme yok')).toBeVisible();
    await iceAktar('Örnek 2');
    await page.getByRole('button', { name: '1 denemeyi kaydet' }).click();
    await esitlendi(page);

    // İnternetsiz açılışta ret bilinmez; yine de bu bölümler açılmaz, yazılanlar kaybolmaz.
    await cevrimdisiHazir(page);
    await page.context().setOffline(true);
    await page.reload();
    await sekme(page, 'Denemelerim');
    await page.locator('.deneme-listesi li').getByRole('button').click();
    await expect(page.getByRole('button', { name: 'Soru ekle' })).toBeDisabled();
    await expect(page.getByRole('region', { name: 'Kaçan sorular' })).toContainText('ilk kez açmak için internet gerekiyor');
    await page.goBack();
    await page.context().setOffline(false);
    await expect(page.getByRole('heading', { name: 'Kaçan sorulara ve konu karnesine ulaşılamadı' })).toBeVisible({
      timeout: 25_000,
    });
  } finally {
    await davetKodunuKur();
  }
  await page.getByRole('button', { name: 'Yeniden dene' }).click();
  await expect(page.locator('.uyari')).toHaveCount(0);
  // Kural gelince aynı metin, var olan denemeye yalnız kaçan soruları ekler.
  await iceAktar('Örnek 2');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByRole('region', { name: 'Konu karnesi' })).toContainText('Örnek konu');
  await esitlendi(page);
});
