import { expect, it } from 'vitest';
import { kabulEdildi, type Girdi } from '../../src/gunluk';
import type { Oturum } from '../../src/sure';

const o: Oturum = { id: 'x', dersId: 'tyt-fizik', baslangic: 1, bitis: 2, durum: 'tamam', surum: 'B', onceki: 'A' };
const yaz: Girdi = { tur: 'yaz', oturum: o };

it('sunucuda bizim damgamız varsa kabul edilmiştir', () => {
  expect(kabulEdildi(yaz, o)).toBe(true);
  expect(kabulEdildi(yaz, { ...o, surum: 'C', onceki: 'B' })).toBe(true);
});

it('başka cihazın damgası varsa ya da kayıt yoksa reddedilmiştir', () => {
  expect(kabulEdildi(yaz, { ...o, surum: 'Z', onceki: 'A' })).toBe(false);
  expect(kabulEdildi(yaz, null)).toBe(false);
});

it('başlatma, kayıt sunucudaysa kabul edilmiştir; sonradan kaç kez değiştiği fark etmez', () => {
  const baslat: Girdi = { tur: 'yaz', oturum: { ...o, bitis: null, durum: 'acik', surum: 'A', onceki: '' } };
  expect(kabulEdildi(baslat, { ...o, surum: 'D', onceki: 'C' })).toBe(true);
  expect(kabulEdildi(baslat, null)).toBe(false);
});

it('silme, kayıt sunucudan kalkınca kabul edilmiştir', () => {
  expect(kabulEdildi({ tur: 'sil', oturum: o }, null)).toBe(true);
  expect(kabulEdildi({ tur: 'sil', oturum: o }, o)).toBe(false);
});
