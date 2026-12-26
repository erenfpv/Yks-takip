import { expect, it } from 'vitest';
import type { Deneme } from '../../src/deneme';
import { bekleyeneEkle, kabulEdildi, kayitOf, oku, reddet, reddiKapat, type Girdi } from '../../src/gunluk';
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

const deneme = (surum: string): Deneme => ({
  id: 'd',
  tur: 'tyt',
  tarih: '2026-01-10',
  ad: 'Örnek',
  sure: null,
  not: '',
  sonuclar: { turkce: { d: 30, y: 6, b: 4 } },
  durum: 'tamam',
  surum,
  onceki: 'A',
});
const kalan = (uid: string) => oku('reddedilen', uid).map((g) => kayitOf(g).surum);

it('kaydedilemeyen denemenin sayıları sonraki retle silinmez; kronometre kaydında yalnız son ret kalır', () => {
  reddet('u1', { tur: 'yaz', deneme: deneme('B') });
  reddet('u1', { tur: 'yaz', deneme: deneme('C') });
  reddet('u1', { tur: 'sil', deneme: deneme('D') });
  expect(kalan('u1')).toEqual(['B', 'C', 'D']);
  reddiKapat('u1', 'C');
  expect(kalan('u1')).toEqual(['B', 'D']);

  reddet('u2', yaz);
  reddet('u2', { tur: 'yaz', oturum: { ...o, surum: 'E' } });
  expect(kalan('u2')).toEqual(['E']);
});

it('diske yazılamıyorsa günlük bellekte birikir', () => {
  // Bu ortamda localStorage yoktur: her yazma başarısızdır.
  bekleyeneEkle('u3', yaz);
  bekleyeneEkle('u3', { tur: 'yaz', deneme: deneme('F') });
  expect(oku('bekleyen', 'u3')).toHaveLength(2);
});
