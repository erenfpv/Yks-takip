import { expect, it } from 'vitest';
import { adimGruplari, adimSatirlari, adimVerisi, bitenler, degisenler, type Adim } from '../../src/adim';

let sayac = 0;
const adim = (ad: string, ek: Partial<Adim> = {}): Adim => ({
  ...{ id: `a${sayac}`, ad, grup: '', bitis: '', bitti: false, not: '', sira: sayac++ },
  ...{ durum: 'tamam', surum: 'A', onceki: '' },
  ...ek,
});

it('her dolu satır bir adımdır', () => {
  expect(adimSatirlari('- Test 1\n\n  •  Test   2 \r\n3-4 arası\n')).toEqual(['Test 1', 'Test 2', '3-4 arası']);
});

it('adımlar gruplanır; grup içinde önce tarihe, sonra ekleniş sırasına bakılır', () => {
  const gruplar = adimGruplari([
    adim('tarihsiz', { grup: '2. hafta' }),
    adim('geç', { grup: '2. Hafta ', bitis: '2027-01-20' }),
    adim('erken', { grup: '1. hafta', bitis: '2027-01-05' }),
    adim('yalnız'),
    adim('orta', { grup: '1. hafta', bitis: '2027-01-06', bitti: true }),
    adim('orta 2', { grup: '1. hafta', bitis: '2027-01-06' }),
  ]);
  expect(gruplar.map((g) => [g.ad, g.adimlar.map((a) => a.ad)])).toEqual([
    ['1. hafta', ['erken', 'orta', 'orta 2']],
    ['2. Hafta ', ['geç', 'tarihsiz']],
    ['', ['yalnız']],
  ]);
  expect(bitenler(gruplar[0]!.adimlar)).toMatchObject({ biten: 1, hepsi: 3 });
  expect(bitenler([]).yuzde).toBe(0);
});

it('yalnızca dokunulan alanlar değişmiş sayılır', () => {
  const eski = adimVerisi(adim('A', { bitis: '2027-01-10' }));
  expect(degisenler({ ...eski, bitis: '2027-01-12' }, eski)).toEqual({ bitis: '2027-01-12' });
  expect(degisenler(eski, eski)).toEqual({});
  expect(Object.keys(degisenler(eski, null))).toHaveLength(5);
});
