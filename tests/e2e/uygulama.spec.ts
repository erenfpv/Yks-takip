import { expect, test, type Page } from '@playwright/test';
import {
  ADRES,
  KOD,
  baslat,
  cevrimdisiHazir,
  cihaz,
  cik,
  davetKodunuKur,
  durdur,
  esitlendi,
  girisYap,
  hesapAc,
  kapatAc as kapatipAc,
  kayitlariEkle,
  satirlar,
  sekme,
  uyeOl,
  yeniEposta,
  yenile,
} from './yardim';

const DK = 60_000;
const SA = 60 * DK;

async function kapatAc(p: Page, arada?: () => Promise<void>): Promise<Page> {
  const yeni = await kapatipAc(p, arada);
  await sekme(yeni, 'Kronometre');
  return yeni;
}

test.beforeAll(() => davetKodunuKur());

test('kayıt: yanlış davet kodu içeri almaz, doğru kod alır', async ({ page }) => {
  await hesapAc(page, yeniEposta());
  await page.getByRole('button', { name: 'Sayısal' }).click();
  await page.getByLabel('Davet kodu').fill('yanlis-kod-99');
  await page.getByRole('button', { name: 'Başla' }).click();
  await expect(page.getByRole('alert')).toContainText('Davet kodu kabul edilmedi');
  await expect(page.getByRole('heading', { name: 'Kayıtlar' })).toBeHidden();

  await page.getByLabel('Davet kodu').fill(` ${KOD} `);
  await page.getByRole('button', { name: 'Başla' }).click();
  await expect(page.getByRole('heading', { name: 'Günlük Hedeflerim' })).toBeVisible();
});

test('giriş: yanlış parola ve kullanılan e-posta anlaşılır hata verir', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  const { baglam, sayfa } = await cihaz(browser);
  await sayfa.goto(ADRES);
  await sayfa.getByLabel('E-posta').fill(eposta);
  await sayfa.getByLabel('Parola').fill('baska-parola');
  await sayfa.getByRole('button', { name: 'Giriş yap' }).click();
  await expect(sayfa.getByRole('alert')).toHaveText('E-posta ya da parola yanlış.');
  await sayfa.getByRole('button', { name: 'Yeni hesap' }).click();
  await sayfa.getByRole('button', { name: 'Hesap aç' }).click();
  await expect(sayfa.getByRole('alert')).toContainText('zaten bir hesap var');
  await sayfa.getByRole('button', { name: 'Giriş', exact: true }).click();
  await sayfa.getByRole('button', { name: 'Parolamı unuttum' }).click();
  await expect(sayfa.getByRole('alert')).toContainText('yenileme bağlantısı gönderildi');
  await baglam.close();
});

test('alan ders listesini belirler; dil alanında YDT var', async ({ page }) => {
  await uyeOl(page, yeniEposta(), 'Dil');
  await expect(page.locator('.sinav')).toHaveText([/TYT, 19 Haziran/, /YDT, 20 Haziran/]);
  await page.getByRole('button', { name: 'YDT', exact: true }).click();
  await expect(page.locator('.secenekler button')).toHaveText(['Yabancı Dil', 'Deneme']);
});

test('sayısalcının kronometresinde sosyal dersler yoktur; eşit ağırlıkçınınkinde vardır', async ({ page, browser }) => {
  await uyeOl(page, yeniEposta());
  const sosyal = ['Tarih', 'Coğrafya', 'Felsefe', 'Din Kültürü'];
  const dersler = (p: Page) => p.locator('.secenekler button').allTextContents();
  expect(await dersler(page)).toEqual(['Türkçe', 'Paragraf', 'Matematik', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Deneme']);
  const { baglam, sayfa } = await cihaz(browser);
  await uyeOl(sayfa, yeniEposta(), 'Eşit ağırlık');
  expect(await dersler(sayfa)).toEqual(expect.arrayContaining(sosyal));
  await baglam.close();

  // Eski kayıt durur; düzeltirken bütün dersler seçilebilir.
  await baslat(page, 'TYT', 'Fizik');
  await durdur(page);
  await satirlar(page).first().getByRole('button').click();
  await page.getByLabel('Ders').selectOption({ label: 'TYT Tarih' });
  await page.getByLabel('Dakika').fill('30');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satirlar(page).first()).toContainText('TYT Tarih');
});

test('kalan gün', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await page.clock.setFixedTime(new Date('2027-06-18T12:00:00+03:00'));
  await yenile(page);
  await expect(page.locator('.sinav')).toHaveText(['1gün kaldıTYT, 19 Haziran', '2 günAYT, 20 Haziran']);
  await page.clock.setFixedTime(new Date('2027-06-20T09:00:00+03:00'));
  await yenile(page);
  await expect(page.locator('.sinav')).toHaveText(['YapıldıTYT, 19 Haziran', 'BugünAYT, 20 Haziran']);
});

test('kronometre uygulama kapalıyken de sayar, kayıt listeye düşer', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await baslat(page, 'AYT', 'Fizik');
  await expect(page.getByRole('button', { name: /Başlat/ })).toHaveCount(0);
  await esitlendi(page);

  const p = await page.context().newPage();
  await page.close();
  await p.clock.setFixedTime(Date.now() + 95 * DK);
  await p.goto(ADRES);
  await sekme(p, 'Kronometre');
  await expect(p.getByRole('timer')).toHaveText(/^1:35:/);
  await durdur(p);
  await expect(satirlar(p)).toHaveCount(1);
  await expect(satirlar(p).first()).toContainText('AYT Fizik');
  await expect(satirlar(p).first()).toContainText('1 sa 35 dk');
  await expect(p.getByRole('heading', { name: 'Ne çalışacaksın?' })).toBeVisible();
  await esitlendi(p);
});

test('3 saati geçen kayıt onaylanmadan listeye girmez; kapatıp açınca soru durur', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await baslat(page, 'TYT', 'Matematik');
  await page.clock.setFixedTime(Date.now() + 4 * SA);
  await durdur(page);
  await expect(page.getByRole('heading', { name: 'Bu süre doğru mu?' })).toBeVisible();
  await expect(page.locator('.buyuk')).toHaveText('4 sa');
  await expect(satirlar(page)).toHaveCount(0);

  await yenile(page);
  await expect(page.locator('.buyuk')).toHaveText('4 sa');
  await page.getByRole('button', { name: 'Evet, doğru' }).click();
  await expect(satirlar(page)).toHaveCount(1);
  await expect(satirlar(page).first()).toContainText('4 sa');
  await expect(page.getByRole('heading', { name: 'Bu süre doğru mu?' })).toHaveCount(0);
});

test('onayda süre düzeltilebilir; 24 saati aşan süre olduğu gibi onaylanamaz', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await baslat(page, 'TYT', 'Kimya');
  await page.clock.setFixedTime(Date.now() + 30 * SA);
  await durdur(page);
  await expect(page.getByRole('button', { name: 'Evet, doğru' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Süreyi yaz ya da sil' }).click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('Süre 1 dakika ile 24 saat arasında olmalı.');
  await page.getByLabel('Saat').fill('2');
  await page.getByLabel('Dakika').fill('15');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satirlar(page).first()).toContainText('2 sa 15 dk');
  // Gün adı bugüne göre yazılır; kayıt başladığı günde kalır.
  await yenile(page);
  await expect(satirlar(page).first()).toContainText('2 sa 15 dk');
  await expect(page.locator('.liste h3')).not.toContainText('Bugün');
});

test('cihaz saati geriyse kayıt atılmaz, süre sorulur', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await baslat(page, 'TYT', 'Geometri');
  await page.clock.setFixedTime(Date.now() - 2 * SA);
  await durdur(page);
  await expect(page.getByText('süre hesaplanamadı')).toBeVisible();
  await page.getByRole('button', { name: 'Süreyi yaz ya da sil' }).click();
  await page.getByLabel('Dakika').fill('50');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satirlar(page).first()).toContainText('50 dk');
  await esitlendi(page);
  await yenile(page);
  await expect(satirlar(page).first()).toContainText('50 dk');
  await expect(page.locator('.uyari')).toHaveCount(0);
});

test('kayıt düzeltilir ve sorularak silinir', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await baslat(page, 'TYT', 'Fizik');
  await page.clock.setFixedTime(Date.now() + 40 * DK);
  await durdur(page);
  await satirlar(page).first().getByRole('button').click();
  await page.getByLabel('Ders').selectOption({ label: 'AYT Kimya' });
  await page.getByLabel('Saat').fill('1');
  await page.getByLabel('Dakika').fill('10');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satirlar(page).first()).toContainText('AYT Kimya');
  await expect(satirlar(page).first()).toContainText('1 sa 10 dk');
  await expect(page.locator('.liste h3')).toContainText('1 sa 10 dk');

  await satirlar(page).first().getByRole('button').click();
  await page.getByRole('button', { name: 'Kaydı sil' }).click();
  await page.getByRole('button', { name: 'Vazgeç' }).click();
  await page.getByRole('button', { name: 'Vazgeç' }).click();
  await expect(satirlar(page)).toHaveCount(1);
  await satirlar(page).first().getByRole('button').click();
  await page.getByRole('button', { name: 'Kaydı sil' }).click();
  await page.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(satirlar(page)).toHaveCount(0);
  await esitlendi(page);
});

test('iki cihaz: birinde başlar, öbüründe durur, ikisinde de görünür', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await baslat(page, 'TYT', 'Türkçe');
  await expect(tablet.getByRole('timer')).toBeVisible();
  await durdur(tablet);
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(satirlar(page).first()).toContainText('TYT Türkçe');
  await expect(satirlar(tablet).first()).toContainText('TYT Türkçe');
  await baglam.close();
});

test('başka hesap bu kayıtları görmez', async ({ page, browser }) => {
  await uyeOl(page, yeniEposta());
  await baslat(page, 'TYT', 'Türkçe');
  await durdur(page);
  await esitlendi(page);
  const { baglam, sayfa } = await cihaz(browser);
  await uyeOl(sayfa, yeniEposta());
  await esitlendi(sayfa);
  await expect(satirlar(sayfa)).toHaveCount(0);
  await baglam.close();
});

test('internetsiz: başlat, kapat, aç, durdur; bağlanınca öbür cihaza ulaşır', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await esitlendi(page);
  await cevrimdisiHazir(page);

  await page.context().setOffline(true);
  await expect(page.getByText('İnternet yok, kayıtlar bu cihazda')).toBeVisible();
  await baslat(page, 'AYT', 'Biyoloji');
  let p = await kapatAc(page);
  await expect(p.getByRole('timer')).toBeVisible();
  await durdur(p);
  await expect(satirlar(p)).toHaveCount(1);
  p = await kapatAc(p, () => p.context().setOffline(false));
  await esitlendi(p);
  await expect(p.locator('.uyari')).toHaveCount(0);

  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await expect(satirlar(tablet).first()).toContainText('AYT Biyoloji');
  await baglam.close();
});

test('bayat ekrandan durdurma doğru kaydı ezmez; ret, kapatıp açınca da gösterilir', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  const { baglam, sayfa } = await cihaz(browser);
  let tablet = sayfa;
  await girisYap(tablet, eposta);
  await baslat(page, 'AYT', 'Matematik');
  await expect(tablet.getByRole('timer')).toBeVisible();
  await cevrimdisiHazir(tablet);
  await baglam.setOffline(true);

  // Telefon 90. dakikada durdurur; tabletin haberi yok.
  const simdi = Date.now();
  await page.clock.setFixedTime(simdi + 90 * DK);
  await durdur(page);
  await expect(satirlar(page).first()).toContainText('1 sa 30 dk');
  await esitlendi(page);

  // Tablet 160. dakikada internetsiz durdurur, üstüne bir de düzeltir ve kapanır.
  await tablet.clock.setFixedTime(simdi + 160 * DK);
  await durdur(tablet);
  await expect(satirlar(tablet).first()).toContainText('2 sa 40 dk');
  await satirlar(tablet).first().getByRole('button').click();
  await tablet.getByLabel('Dakika').fill('20');
  await tablet.getByRole('button', { name: 'Kaydet' }).click();
  await expect(satirlar(tablet).first()).toContainText('2 sa 20 dk');
  tablet = await kapatAc(tablet, () => baglam.setOffline(false));

  await expect(tablet.getByRole('heading', { name: 'Bu değişiklik kaydedilemedi' })).toHaveCount(1);
  await expect(tablet.locator('.uyari')).toContainText('2 sa 20 dk');
  await expect(satirlar(tablet).first()).toContainText('1 sa 30 dk');
  await expect(satirlar(page).first()).toContainText('1 sa 30 dk');
  await tablet.getByRole('button', { name: 'Tamam' }).click();
  await yenile(tablet);
  await expect(satirlar(tablet).first()).toContainText('1 sa 30 dk');
  await expect(tablet.locator('.uyari')).toHaveCount(0);
  await baglam.close();
});

test('iki cihaz internetsizken ayrı başlatırsa ikisi de korunur', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await esitlendi(tablet);
  await page.context().setOffline(true);
  await baglam.setOffline(true);
  await baslat(page, 'TYT', 'Fizik');
  await baslat(tablet, 'TYT', 'Kimya');
  await page.context().setOffline(false);
  await baglam.setOffline(false);
  await expect(page.getByRole('timer')).toHaveCount(2, { timeout: 30_000 });
  await expect(tablet.getByRole('timer')).toHaveCount(2, { timeout: 30_000 });
  await baglam.close();
});

test('gönderilmemiş kayıtla çıkışta uyarır; kayıt yeniden girince gönderilir', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  await esitlendi(page);
  await cevrimdisiHazir(page);
  await page.context().setOffline(true);
  await baslat(page, 'TYT', 'Paragraf');
  await durdur(page);
  await cik(page);
  await expect(page.getByRole('alert')).toContainText('Gönderilmemiş kayıtların var');
  await page.getByRole('button', { name: 'Yine de çık' }).click();
  await expect(page.getByRole('button', { name: 'Giriş yap' })).toBeVisible();

  await page.context().setOffline(false);
  await girisYap(page, eposta);
  await expect(satirlar(page).first()).toContainText('TYT Paragraf');
  await esitlendi(page);
  const { baglam, sayfa } = await cihaz(browser);
  await girisYap(sayfa, eposta);
  await expect(satirlar(sayfa).first()).toContainText('TYT Paragraf');
  await baglam.close();
});

test('önce son 50 kayıt gelir, gerisi istenince; eksik günün toplamı yazılmaz', async ({ page }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  const oglen = new Date();
  oglen.setHours(12, 0, 0, 0);
  // 20 gün, günde 3 kayıt: 60 kayıt.
  await kayitlariEkle(
    eposta,
    Array.from({ length: 60 }, (_, i) => ({
      ders: 'tyt-fizik',
      basla: oglen.getTime() - (1 + Math.floor(i / 3)) * 24 * SA - (i % 3) * 2 * SA,
      dk: 60,
    })),
  );
  await expect(satirlar(page)).toHaveCount(50);
  await expect(page.locator('.liste h3').first()).toContainText('3 sa');
  await expect(page.locator('.liste h3').last()).not.toContainText('sa');
  await page.getByRole('button', { name: 'Daha eskileri göster' }).click();
  await expect(satirlar(page)).toHaveCount(60);
  await expect(page.locator('.liste h3').last()).toContainText('3 sa');
  await expect(page.getByRole('button', { name: 'Daha eskileri göster' })).toHaveCount(0);
});

test('bayat ekrandan silme doğru kaydı silmez', async ({ page, browser }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  const { baglam, sayfa: tablet } = await cihaz(browser);
  await girisYap(tablet, eposta);
  await baslat(page, 'AYT', 'Kimya');
  await expect(tablet.getByRole('timer')).toBeVisible();
  await baglam.setOffline(true);
  const simdi = Date.now();
  await page.clock.setFixedTime(simdi + 2 * SA);
  await durdur(page);
  await esitlendi(page);

  await tablet.clock.setFixedTime(simdi + 14 * SA);
  await durdur(tablet);
  await tablet.getByRole('button', { name: 'Düzelt ya da sil' }).click();
  await tablet.getByRole('button', { name: 'Kaydı sil' }).click();
  await tablet.getByRole('button', { name: 'Evet, sil' }).click();
  await expect(tablet.getByRole('heading', { name: 'Ne çalışacaksın?' })).toBeVisible();
  await baglam.setOffline(false);

  await expect(tablet.getByRole('heading', { name: 'Bu kayıt silinemedi' })).toHaveCount(1, { timeout: 25_000 });
  await expect(satirlar(tablet).first()).toContainText('2 sa');
  await yenile(page);
  await expect(satirlar(page).first()).toContainText('2 sa');
  await esitlendi(page);
  await expect(satirlar(page)).toHaveCount(1);
  await baglam.close();
});

test('ağ var ama internet çalışmıyor: uygulama yine açılır, kronometre durdurulur', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await baslat(page, 'TYT', 'Biyoloji');
  await esitlendi(page);
  await cevrimdisiHazir(page);
  // Sunuculara giden istekler ne yanıt alır ne de hata verir.
  let askida = 0;
  await page.context().route(/127\.0\.0\.1:(9099|8080)/, () => {
    askida++;
  });
  const p = await kapatAc(page);
  await expect(p.getByRole('timer')).toBeVisible({ timeout: 12_000 });
  expect(askida).toBeGreaterThan(0);
  await durdur(p);
  await expect(satirlar(p).first()).toContainText('TYT Biyoloji');
  await expect(p.getByText('Eşitleniyor')).toBeVisible();
});

test('internetsizken liste bitmiş gibi görünmez', async ({ page }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  const once = Date.now() - 24 * SA;
  await kayitlariEkle(
    eposta,
    Array.from({ length: 60 }, (_, i) => ({ ders: 'tyt-fizik', basla: once - i * 12 * SA, dk: 30 })),
  );
  await expect(satirlar(page)).toHaveCount(50);
  await esitlendi(page);
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Daha eskileri göster' }).click();
  await expect(page.getByText('Daha eski kayıtlar internet gelince görünür.')).toBeVisible();
  await page.context().setOffline(false);
  await expect(satirlar(page)).toHaveCount(60, { timeout: 25_000 });
  await expect(page.getByText('Daha eski kayıtlar internet gelince görünür.')).toHaveCount(0);
});

test('çıkışta beklerken vazgeçilirse hesapta kalınır', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await esitlendi(page);
  await page.context().setOffline(true);
  await baslat(page, 'TYT', 'Geometri');
  await cik(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Vazgeç' }).click();
  await page.context().setOffline(false);
  await esitlendi(page);
  await page.waitForTimeout(3500);
  await expect(page.getByRole('timer')).toBeVisible();
});

test('internetsiz silince de liste bitmiş gibi görünmez', async ({ page }) => {
  const eposta = yeniEposta();
  await uyeOl(page, eposta);
  const once = Date.now() - 24 * SA;
  await kayitlariEkle(
    eposta,
    Array.from({ length: 60 }, (_, i) => ({ ders: 'tyt-fizik', basla: once - i * 12 * SA, dk: 30 })),
  );
  await expect(satirlar(page)).toHaveCount(50);
  await esitlendi(page);
  // Yeni açılışta cihazda yalnızca son 51 kayıt vardır.
  await page.context().setOffline(true);
  for (let i = 0; i < 2; i++) {
    await satirlar(page).first().getByRole('button').click();
    await page.getByRole('button', { name: 'Kaydı sil' }).click();
    await page.getByRole('button', { name: 'Evet, sil' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await expect(
    page
      .getByText('Daha eski kayıtlar internet gelince görünür.')
      .or(page.getByRole('button', { name: 'Daha eskileri göster' })),
  ).toBeVisible();
  await page.context().setOffline(false);
  await esitlendi(page);
  await expect(satirlar(page)).toHaveCount(50);
  await expect(page.getByRole('button', { name: 'Daha eskileri göster' })).toBeVisible();
});

test('cihaza yazılamayan değişiklik internetsizken de hemen bildirilir', async ({ page }) => {
  await uyeOl(page, yeniEposta());
  await baslat(page, 'TYT', 'Kimya');
  await esitlendi(page);
  await page.context().setOffline(true);
  await page.evaluate(() => {
    const asil = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...a: Parameters<typeof asil>) {
      if (a[1] === 'readwrite') throw new DOMException('dolu', 'QuotaExceededError');
      return asil.apply(this, a);
    };
  });
  await durdur(page);
  await expect(page.getByRole('heading', { name: 'Bu değişiklik kaydedilemedi' })).toBeVisible();
  // Kronometre sürüyor ve yeniden durdurulabilir.
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Durdur' })).toBeEnabled();
});
