import { expect, type Page } from '@playwright/test';
import { bolum } from './programYardim';
import { sekme } from './yardim';

/** "İçe aktar" metnindeki bir deneme. Sayılar uydurmadır. */
export const deneme = (ad: string, tarih: string, ek: object = {}) => ({
  tarih,
  ad,
  sinav: 'TYT',
  dersler: { Türkçe: [38, 1, 1], Sosyal: [20, 0, 0], Matematik: [37, 2, 1], Fen: [20, 0, 0] },
  ...ek,
});
export const soru = (konu: string, ek: object = {}) => ({ ders: 'Matematik', konu, sonuc: 'yanlış', ...ek });

export async function listele(p: Page, liste: object[]) {
  await p.getByRole('button', { name: 'İçe aktar' }).click();
  await p.getByLabel('Deneme metni').fill(JSON.stringify({ denemeler: liste }));
  await p.getByRole('button', { name: 'Listeyi göster' }).click();
}
/** Denemelerim sekmesinden içe aktarır. */
export async function denemeEkle(p: Page, ...liste: object[]) {
  await sekme(p, 'Denemelerim');
  await listele(p, liste);
  await p.getByRole('button', { name: /denemeyi kaydet$/ }).click();
  await expect(p.locator('.deneme-listesi')).toBeVisible();
}
export const denemeyiAc = (p: Page, ad: string) =>
  p.locator('.deneme-listesi li').filter({ hasText: ad }).getByRole('button').click();

export const kacanlar = (p: Page) => bolum(p, 'Kaçan sorular');
export const karne = (p: Page) => bolum(p, 'Konu karnesi');
export const konuSatirlari = (p: Page) => karne(p).getByRole('listitem');
export const pencere = (p: Page) => p.getByRole('dialog');
