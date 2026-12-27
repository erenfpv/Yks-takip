import { expect, type Browser, type Page } from '@playwright/test';
import { cihaz, girisYap, sekme, uyeOl, yeniEposta } from './yardim';

export const DK = 60_000;
// 4 Ocak 2027 Pazartesi. Bütün program örnekleri uydurmadır.
export const PAZARTESI = Date.parse('2027-01-04T10:00:00+03:00');
export const PROGRAM = `HAFTA: 02.01.2027 - 09.01.2027

GÜN: 04.01.2027 Pazartesi | en az 3 saat
0 | Geometri | Örnek sayfalar | 40 dk | - | Hedef | Okul
1 | TYT Matematik | Örnek test | 45 dk | 25 soru | Hedef | Ev | akşam
2 | Kimya | Örnek tekrar | 60 dk | - | Hedef | Ev
3 | TYT Fizik | Fazla sorular | 25 dk | - | Yetişirse | Ev

GÜN: 05.01.2027 Salı | en az 2 saat
1 | AYT Fizik | Salı işi | 50 dk | 20 soru | Hedef | Ev

KONU HEDEFLERİ
- Örnek konu bitecek

KURALLAR
- Örnek kural

KAYNAKLAR
- Örnek kitap`;

export const gunluk = (p: Page) => p.getByRole('region', { name: 'Günlük Hedeflerim' });
export const haftalik = (p: Page) => p.getByRole('region', { name: 'Haftalık Program', exact: true });
export const satir = (p: Page, ad: string) => gunluk(p).getByRole('listitem').filter({ hasText: ad });
export const seciliGun = (p: Page) => p.getByRole('region', { name: 'Seçili gün' });
/** Üstteki şeritten gün seçer: "5 Ocak Salı". İşleri "Günlük Hedeflerim"de görünür. */
export const gunSec = (p: Page, ad: string) => seciliGun(p).getByRole('button', { name: ad }).click();
/** Sayfanın altındaki kapalı satırı açar; açıksa dokunmaz. */
export async function satirAc(p: Page, baslik: string) {
  const s = p.locator('.kapali-satir > summary').filter({ hasText: baslik });
  if (!(await s.evaluate((e) => (e.parentElement as HTMLDetailsElement).open))) await s.click();
}
export const bolum = (p: Page, ad: string) => p.getByRole('region', { name: ad, exact: true });
/** Üç noktanın penceresinden. */
export async function yarinaTasi(p: Page, ad: string) {
  await p.getByRole('button', { name: `${ad}: Düzelt` }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Yarına taşı' }).click();
}
export const kutu = (p: Page) => p.getByLabel('Program yazısı');
export const saat = (p: Page, ms: number) => p.clock.setFixedTime(ms);

export async function ozetiAc(p: Page, metin: string | ((eski: string) => string)) {
  await p.getByRole('button', { name: 'Programı düzenle' }).click();
  await kutu(p).fill(typeof metin === 'string' ? metin : metin(await kutu(p).inputValue()));
  await p.getByRole('button', { name: 'Özeti göster' }).click();
}
export const kaydet = async (p: Page) => {
  await p.getByRole('button', { name: 'Kaydet', exact: true }).click();
  await expect(gunluk(p)).toBeVisible();
};
export async function programYaz(p: Page, metin: string | ((eski: string) => string)) {
  await ozetiAc(p, metin);
  await kaydet(p);
}

export async function programliAc(p: Page, metin = PROGRAM, simdi = PAZARTESI): Promise<string> {
  const eposta = yeniEposta();
  await saat(p, simdi);
  await uyeOl(p, eposta);
  await sekme(p, 'Haftalık Programım');
  await programYaz(p, metin);
  return eposta;
}

export async function ikinciCihaz(browser: Browser, eposta: string) {
  const c = await cihaz(browser);
  await saat(c.sayfa, PAZARTESI);
  await girisYap(c.sayfa, eposta);
  await sekme(c.sayfa, 'Haftalık Programım');
  await expect(satir(c.sayfa, 'Örnek test')).toBeVisible();
  return c;
}
