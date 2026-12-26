import { expect, it } from 'vitest';
import { ALANLAR, bolumler, dersAdi } from '../../src/dersler';

it('her alanda TYT ile birlikte doğru ikinci sınav var', () => {
  expect(ALANLAR.map((a) => bolumler(a.id).map((b) => b.ad))).toEqual([
    ['TYT', 'AYT'],
    ['TYT', 'AYT'],
    ['TYT', 'AYT'],
    ['TYT', 'YDT'],
  ]);
});

it('sayısal AYT dersleri', () => {
  expect(bolumler('sayisal')[1]!.dersler.map((d) => d.ad)).toEqual([
    'Matematik',
    'Geometri',
    'Fizik',
    'Kimya',
    'Biyoloji',
    'Deneme',
  ]);
});

it('TYT ve AYT aynı dersi ayrı adla gösterir; bilinmeyen ders kaybolmaz', () => {
  expect(dersAdi('tyt-matematik')).toBe('TYT Matematik');
  expect(dersAdi('ayt-matematik')).toBe('AYT Matematik');
  expect(dersAdi('eski-ders')).toBe('eski-ders');
});

it('bir alanda aynı ders kimliği iki kez geçmez', () => {
  for (const a of ALANLAR) {
    const idler = bolumler(a.id).flatMap((b) => b.dersler.map((d) => d.id));
    expect(new Set(idler).size).toBe(idler.length);
  }
});
