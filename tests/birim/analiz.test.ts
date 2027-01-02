import { describe, expect, it } from 'vitest';
import { analizTarifi, ekler, metniCoz, type AktarSatiri } from '../../src/aktarma';
import {
  analizDersi,
  analizDersleri,
  ayniMi,
  farkiUygula,
  kacanSirasi,
  kacanUyarisi,
  satirFarki,
  type Analiz,
  type KacanSoru,
} from '../../src/analiz';
import type { Deneme } from '../../src/deneme';

const ham = (ek: object = {}) => ({
  tarih: '2027-01-10',
  ad: 'Örnek',
  sinav: 'TYT',
  dersler: { Türkçe: [30, 6, 4], Matematik: [20, 4, 16], Fen: [10, 4, 6] },
  ...ek,
});
const satirlar = (...denemeler: object[]): AktarSatiri[] => {
  const s = metniCoz(JSON.stringify({ denemeler }), 'sayisal');
  if ('hata' in s) throw new Error(s.hata);
  return s.satirlar;
};
const soru = (ek: object = {}) => ({ ders: 'Matematik', konu: 'Örnek konu', sonuc: 'boş', ...ek });

describe('kaçan soruların içe aktarılması', () => {
  it('istenen biçim okunur; numara, sebep ve not olmayabilir', () => {
    const [s] = satirlar(
      ham({
        kacanlar: [
          { ders: 'Matematik', no: 14, konu: 'Örnek konu', sonuc: 'boş', sebep: 'yolunu kuramadım' },
          { ders: 'temel matematik', konu: ' Başka   konu ', sonuc: 'Yanlış', not: 'kısa not' },
          { ders: 'Paragraf', konu: 'X', sonuc: 'yanlis', sebep: 'ISLEM YA DA DIKKAT' },
          { ders: 'Fizik', konu: 'Y', sonuc: 'bos', sebep: 'Süre yetmedi' },
          { ders: 'Fizik', konu: 'Y', sonuc: 'bos', sebep: 'bilmiyordum' },
        ],
        konular: [{ ders: 'Matematik', konu: 'Örnek konu', sorular: [2, 0, 1] }],
      }),
    );
    expect(s!.nedenler).toEqual([]);
    expect(s!.uyarilar).toEqual([]);
    expect(s!.analiz).toEqual({
      kacanlar: [
        { sira: 0, ders: 'Matematik', no: 14, konu: 'Örnek konu', sonuc: 'bos', sebep: 'yol', not: '' },
        { sira: 1, ders: 'Matematik', no: null, konu: 'Başka konu', sonuc: 'yanlis', sebep: '', not: 'kısa not' },
        { sira: 2, ders: 'Paragraf', no: null, konu: 'X', sonuc: 'yanlis', sebep: 'dikkat', not: '' },
        { sira: 3, ders: 'Fizik', no: null, konu: 'Y', sonuc: 'bos', sebep: 'sure', not: '' },
        { sira: 4, ders: 'Fizik', no: null, konu: 'Y', sonuc: 'bos', sebep: 'bilmiyordum', not: '' },
      ],
      konular: [{ sira: 0, ders: 'Matematik', konu: 'Örnek konu', d: 2, y: 0, b: 1 }],
    });
  });

  it('bu alanlar yoksa ya da boşsa deneme eskisi gibi okunur', () => {
    for (const ek of [{}, { kacanlar: [], konular: null }]) {
      const [s] = satirlar(ham(ek));
      expect(s!.veri).not.toBeNull();
      expect(s!.analiz).toEqual({ kacanlar: null, konular: null });
    }
  });

  it('hatalı satır nedeniyle birlikte söylenir, tanınmayan bilgi sessizce atılmaz', () => {
    const hatali: [object, string][] = [
      [{ kacanlar: [soru({ ders: 'Müzik' })] }, 'TYT denemesinde "Müzik" diye bir ders yok.'],
      [{ kacanlar: [soru({ konu: ' ' })] }, 'Kaçan sorular, 1. satır: konusu yok.'],
      [{ kacanlar: [soru({ konu: 'a'.repeat(101) })] }, 'konusu 100 harften uzun.'],
      [{ kacanlar: [soru(), soru({ sonuc: 'doğru' })] }, '2. satır: sonucu "yanlış" ya da "boş" olmalı.'],
      [{ kacanlar: [soru({ sebep: 'uykum vardı' })] }, 'sebebi şunlardan biri olmalı'],
      [{ kacanlar: [soru({ sebep: 5 })] }, 'sebebi şunlardan biri olmalı'],
      [{ kacanlar: [soru({ sebep: '?' })] }, 'sebebi şunlardan biri olmalı'],
      [{ kacanlar: [soru({ no: 'on' })] }, 'soru numarası bir sayı olmalı.'],
      [{ kacanlar: [soru({ not: 5 })] }, 'notu bir yazı olmalı'],
      [{ kacanlar: ['x'] }, 'okunamadı.'],
      [{ kacanlar: {} }, '"kacanlar" bölümü okunamadı.'],
      [{ konular: [{ ders: 'Fizik', konu: 'X', sorular: [1, 2] }] }, 'üç sayı olmalı'],
      [{ konular: [{ ders: 'Fizik', konu: 'X', sorular: [0, 0, 0] }] }, 'üç sayı olmalı'],
      [
        { konular: ['X', 'x'].map((konu) => ({ ders: 'Fizik', konu, sorular: [1, 0, 0] })) },
        'Çıkan konular, 2. satır: "x" iki kez yazılmış.',
      ],
    ];
    for (const [ek, neden] of hatali) {
      const [s] = satirlar(ham(ek));
      expect(s!.veri).toBeNull();
      expect(s!.nedenler.join(' ')).toContain(neden);
    }
    const [s] = satirlar(ham({ kacanlar: [soru({ süre: 5 })] }));
    expect(s!.veri).not.toBeNull();
    expect(s!.uyarilar).toEqual(['"süre" tanınmadı, kaydedilmeyecek.']);
  });

  it('var olan denemeye: yoksa eklenir, aynıysa dokunulmaz, başkaysa sorulur', () => {
    const metin = satirlar(
      ham({ kacanlar: [soru({ no: 1 })], konular: [{ ders: 'Fizik', konu: 'X', sorular: [1, 0, 0] }] }),
    );
    const d: Deneme = { ...metin[0]!.veri!, ad: 'ÖRNEK', id: 'd1', durum: 'tamam', surum: 'A', onceki: '' };
    const analiz = (kacanlar: Record<string, KacanSoru>): Analiz => ({
      ...{ id: 'd1', kacanlar, konular: {}, durum: 'tamam', surum: 'A', onceki: '' },
    });
    const k = metin[0]!.analiz.kacanlar![0]!;
    expect(ekler(metin, [], [])).toEqual([null]);
    expect(ekler(metin, [d], [])).toEqual([{ deneme: d, kacanlar: 'ekle', konular: 'ekle' }]);
    // Alanların sırası sunucudan başka gelir.
    const ayni = analiz({ z: { not: k.not, sebep: k.sebep, sonuc: k.sonuc, konu: k.konu, no: k.no, ders: k.ders, sira: 7 } });
    expect(ekler(metin, [d], [ayni])[0]!.kacanlar).toBe('ayni');
    expect(ekler(metin, [d], [analiz({ z: { ...k, no: 2 } })])[0]!.kacanlar).toBe('sor');
    // Metinde iki kez yazılan denemenin ikincisi eklenmez.
    expect(ekler([...metin, ...metin], [d], []).map(Boolean)).toEqual([true, false]);
    // Sayıları tutan, aynı adlı öbür denemeye yazılır.
    const baska = { ...d, id: 'd2', sonuclar: { turkce: { d: 1, y: 0, b: 39 } } };
    expect(ekler(metin, [baska, d], [])[0]!.deneme.id).toBe('d1');
  });
});

it('dersler: denemedekiler ve kronometredekiler; "Temel Matematik", Matematik sayılır', () => {
  expect(analizDersleri('tyt', 'sayisal')).toEqual([
    ...['Türkçe', 'Sosyal', 'Matematik', 'Geometri', 'Fen', 'Fizik', 'Kimya', 'Biyoloji'],
    ...['Paragraf', 'Tarih', 'Coğrafya', 'Felsefe', 'Din Kültürü'],
  ]);
  expect(analizDersleri('ayt', 'sayisal')).toEqual(['Matematik', 'Geometri', 'Fen', 'Fizik', 'Kimya', 'Biyoloji']);
  expect(analizDersi('Temel-Matematik', 'tyt', 'sayisal')).toBe('Matematik');
  expect(analizDersi('edebiyat sosyal 1', 'ayt', 'esit-agirlik')).toBe('Edebiyat-Sosyal 1');
  expect(analizDersi('Tarih', 'ayt', 'sayisal')).toBeNull();
});

it('kaçan soru sayısı denemeyi tutmuyorsa uyarır', () => {
  const sonuclar = { turkce: { d: 37, y: 2, b: 1 }, fizik: { d: 6, y: 1, b: 0 } };
  const k = (yanlis: number, bos: number) => [
    ...Array.from({ length: yanlis }, () => ({ sonuc: 'yanlis' as const })),
    ...Array.from({ length: bos }, () => ({ sonuc: 'bos' as const })),
  ];
  expect(kacanUyarisi(k(3, 1), sonuclar, 'tyt', 'sayisal')).toBeNull();
  expect(kacanUyarisi(k(2, 2), sonuclar, 'tyt', 'sayisal')).toBe(
    'Denemede 3 yanlış, 1 boş var; kaçan sorularda 2 yanlış, 2 boş yazıyor.',
  );
  expect(kacanUyarisi([], sonuclar, 'tyt', 'sayisal')).toBeNull();
});

it('kaçan sorular ders ve numara sırasıyladır', () => {
  const s = (ders: string, no: number | null, sira: number): KacanSoru => ({
    ...{ ders, no, sira, konu: 'X', sonuc: 'bos', sebep: '', not: '' },
  });
  const liste = [s('Fizik', 2, 0), s('Türkçe', null, 1), s('Türkçe', 9, 2), s('Eski ders', 1, 3), s('Türkçe', 3, 4)];
  expect(liste.sort(kacanSirasi('tyt', 'sayisal')).map((x) => x.sira)).toEqual([4, 2, 1, 0, 3]);
});

it('yeniden uygulanan değişiklik yalnız dokunulan satırları taşır', () => {
  const eski = { a: { x: 1, y: 2 }, b: { x: 3, y: 4 }, c: { x: 5, y: 6 } };
  const fark = satirFarki({ a: { y: 2, x: 1 }, b: { x: 9, y: 4 }, d: { x: 0, y: 0 } }, eski);
  expect(fark).toEqual({ konan: { b: { x: 9, y: 4 }, d: { x: 0, y: 0 } }, kalkan: ['c'] });
  const simdiki = { a: { x: 7, y: 7 }, c: { x: 5, y: 6 }, e: { x: 8, y: 8 } };
  expect(farkiUygula(simdiki, fark)).toEqual({ a: simdiki.a, e: simdiki.e, ...fark.konan });
  expect(ayniMi([1, { a: 1, b: 2 }], [1, { b: 2, a: 1 }])).toBe(true);
  expect(ayniMi({ a: 1 }, { a: 2 })).toBe(false);
});

it('analiz tarifi: biçimi, sebepleri, kayıtlı konuları anlatır; örneği uygulama okur', () => {
  const tarif = analizTarifi('sayisal', [
    { sinav: 'tyt', ders: 'Matematik', ad: 'Örnek iki' },
    { sinav: 'tyt', ders: 'Matematik', ad: 'Örnek bir' },
    { sinav: 'ayt', ders: 'Fizik', ad: 'Başka' },
  ]);
  for (const s of ['Bilmiyordum', 'Yolunu kuramadım', 'İşlem ya da dikkat', 'Süre yetmedi']) expect(tarif).toContain(s);
  expect(tarif).toContain('Aynı konuyu hep aynı adla yaz.');
  expect(tarif).toContain('- AYT Fizik: Başka\n- TYT Matematik: Örnek bir; Örnek iki');
  const ornek = metniCoz(tarif.split('\n').find((s) => s.startsWith('{'))!, 'sayisal');
  expect('satirlar' in ornek && ornek.satirlar[0]!.nedenler).toEqual([]);
  expect('satirlar' in ornek && ornek.satirlar[0]!.analiz.kacanlar).toHaveLength(1);
  expect(analizTarifi('dil', [])).toContain('YDT: Yabancı Dil');
  expect(analizTarifi('dil', [])).not.toContain('KAYITLI KONULARIM');
});
