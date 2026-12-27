import { describe, expect, test } from 'vitest';
import { durumlar, metniCoz, type AktarSatiri } from '../../src/aktarma';
import {
  bransDersleri,
  celiskiler,
  denemeAnahtari,
  dersSonucu,
  girilenler,
  net,
  netYaz,
  satirSonucu,
  sinavDersleri,
  tamMi,
  tarihGecerli,
  tariheGore,
  toplamNet,
  turAdi,
  yuzde,
  yuzdeYaz,
  type Deneme,
  type Sonuclar,
} from '../../src/deneme';
import { ALANLAR } from '../../src/dersler';
import { olcek } from '../../src/olcek';

const TYT = sinavDersleri('tyt', 'sayisal');
const AYT = sinavDersleri('ayt', 'sayisal');
const s = (d: number, y: number, b: number) => ({ d, y, b });

describe('hesaplar', () => {
  test('net dört yanlışta bir doğru götürür, eksi olabilir', () => {
    expect(net(s(30, 6, 4))).toBe(28.5);
    expect(net(s(0, 5, 5))).toBe(-1.25);
    expect(yuzde(s(5, 0, 5))).toBe(50);
    expect(yuzde(s(0, 4, 4))).toBe(-12.5);
  });

  test('Türkçe yazım', () => {
    expect(netYaz(28.5)).toBe('28,5');
    expect(netYaz(-1.25)).toBe('−1,25');
    expect(yuzdeYaz(71.25)).toBe('%71,3');
    expect(yuzdeYaz(-12.5)).toBe('−%12,5');
    expect(yuzdeYaz(-0.01)).toBe('%0');
    expect([yuzdeYaz(3.75), yuzdeYaz(-3.75)]).toEqual(['%3,8', '−%3,8']);
  });

  test('soru sayıları sınavdaki gibi; alt dallar derse eşit', () => {
    expect(TYT.map((d) => [d.ad, d.soru])).toEqual([['Türkçe', 40], ['Sosyal', 20], ['Matematik', 40], ['Fen', 20]]);
    expect(AYT.map((d) => [d.ad, d.soru])).toEqual([['Matematik', 40], ['Fen', 40]]);
    for (const alan of ALANLAR) {
      for (const ders of [...sinavDersleri('tyt', alan.id), ...sinavDersleri('ayt', alan.id)]) {
        if (ders.altlar.length > 0) expect(ders.altlar.reduce((t, a) => t + a.soru, 0)).toBe(ders.soru);
      }
      expect(sinavDersleri('ayt', alan.id).reduce((t, d) => t + d.soru, 0)).toBe(80);
    }
    expect(turAdi('ayt-brans', 'dil')).toBe('YDT Branş');
  });

  test('girilmeyen ders 0 sayılmaz, eksik deneme genel grafiğe girmez', () => {
    const eksik: Sonuclar = { turkce: s(30, 6, 4), fen: s(10, 4, 6) };
    expect(toplamNet(eksik, TYT, true)).toBe(37.5);
    expect(tamMi(eksik, TYT)).toBe(false);
    const sosyalsiz: Sonuclar = { ...eksik, matematik: s(20, 4, 16) };
    expect(tamMi(sosyalsiz, TYT)).toBe(false);
    expect(tamMi({ ...sosyalsiz, sosyal: s(10, 4, 6) }, TYT)).toBe(true);
    expect(toplamNet({}, TYT, true)).toBeNull();
  });

  test('Sosyal hariç toplam', () => {
    const d: Sonuclar = { turkce: s(30, 0, 10), sosyal: s(10, 0, 10), matematik: s(20, 0, 20), fen: s(5, 0, 15) };
    expect(toplamNet(d, TYT, true)).toBe(65);
    expect(toplamNet(d, TYT, false)).toBe(55);
  });

  test('alt dallar: hepsi varsa dersin sonucudur, toplama iki kez girmez', () => {
    const altlar: Sonuclar = { 'temel-matematik': s(20, 4, 6), geometri: s(4, 0, 6) };
    expect(dersSonucu(altlar, TYT[2]!)).toEqual(s(24, 4, 12));
    expect(dersSonucu({ geometri: s(4, 0, 6) }, TYT[2]!)).toBeNull();
    expect(toplamNet({ geometri: s(4, 0, 6) }, TYT, false)).toBe(4);
    expect(toplamNet({ ...altlar, matematik: s(25, 4, 11) }, TYT, false)).toBe(24);
    expect(girilenler(altlar, TYT).map((g) => [g.ad, g.alt])).toEqual([
      ['Matematik', false],
      ['Temel Matematik', true],
      ['Geometri', true],
    ]);
    expect(bransDersleri(altlar, TYT).map((d) => d.id)).toEqual(['matematik']);
    expect(bransDersleri({ geometri: s(4, 0, 6) }, TYT).map((d) => d.id)).toEqual(['geometri']);
  });

  test('alt dal dersten fazlaysa uyarır', () => {
    expect(celiskiler({ matematik: s(20, 4, 16), geometri: s(4, 1, 5) }, TYT)).toEqual([]);
    expect(celiskiler({ matematik: s(20, 0, 20), geometri: s(4, 1, 5) }, TYT)).toHaveLength(1);
    expect(
      celiskiler({ matematik: s(20, 4, 16), 'temel-matematik': s(10, 4, 16), geometri: s(4, 0, 6) }, TYT),
    ).toHaveLength(2);
  });

  test('form satırı', () => {
    expect(satirSonucu('40', '', '')).toEqual({ sonuc: null, hata: null });
    expect(satirSonucu('40', '30', '6').sonuc).toEqual(s(30, 6, 4));
    expect(satirSonucu('40', '30', '').sonuc).toEqual(s(30, 0, 10));
    expect(satirSonucu('40', '30', '11').hata).toContain('41');
    expect(satirSonucu('', '3', '1').hata).toContain('Soru sayısı');
  });

  test('sıralama tarihe, sonra ada göre', () => {
    const d = (tarih: string, ad: string) => ({ id: ad, tarih, ad }) as Deneme;
    const sirali = [d('2026-03-01', 'Örnek 10'), d('2026-03-01', 'Örnek 2'), d('2026-01-05', 'Örnek 3')].sort(tariheGore);
    expect(sirali.map((x) => x.ad)).toEqual(['Örnek 3', 'Örnek 2', 'Örnek 10']);
    expect(tarihGecerli('2026-02-29')).toBe(false);
    expect(tarihGecerli('2028-02-29')).toBe(true);
    expect(tarihGecerli('10.01.2026')).toBe(false);
  });
});

describe('eksen', () => {
  test('bütün değerleri kapsar', () => {
    for (const degerler of [[5], [0], [12.5, 12.5], [-1.25, 7], [31, 58.75, 90], [-100, 100], [0, 480]]) {
      const e = olcek(degerler, 4);
      expect(e.alt).toBeLessThanOrEqual(Math.min(...degerler));
      expect(e.ust).toBeGreaterThanOrEqual(Math.max(...degerler));
      expect(e.ust).toBeGreaterThan(e.alt);
      expect(e.cizgiler.length).toBeLessThanOrEqual(5);
    }
  });
});

describe('içe aktarma', () => {
  const ornek = {
    tarih: '2026-01-10',
    ad: 'Örnek',
    sinav: 'TYT',
    sure: 165,
    dersler: { Türkçe: [30, 6, 4], Matematik: [20, 4, 16], Fen: [10, 4, 6] },
    alt: { Geometri: [4, 1, 5] },
  };
  const coz = (...denemeler: unknown[]): AktarSatiri[] => {
    const sonuc = metniCoz(JSON.stringify({ denemeler }), 'sayisal');
    if ('hata' in sonuc) throw new Error(sonuc.hata);
    return sonuc.satirlar;
  };

  test('örnek metin', () => {
    expect(coz(ornek)[0]).toMatchObject({
      nedenler: [],
      uyarilar: [],
      veri: {
        tur: 'tyt',
        tarih: '2026-01-10',
        ad: 'Örnek',
        sure: 165,
        not: '',
        sonuclar: { turkce: s(30, 6, 4), matematik: s(20, 4, 16), fen: s(10, 4, 6), geometri: s(4, 1, 5) },
      },
    });
  });

  test('süre, alt, Sosyal olmayabilir; açıklama ve kod işaretleri arasından okunur', () => {
    const { sure: _, alt: __, ...sade } = ornek;
    const metin = 'İşte denemelerin:\n```json\n' + JSON.stringify({ denemeler: [sade] }) + '\n```\nKolay gelsin!';
    const sonuc = metniCoz(metin, 'sayisal');
    expect('satirlar' in sonuc && sonuc.satirlar[0]!.veri).toMatchObject({ sure: null });
    const egik = JSON.stringify({ denemeler: [sade] }).replace(/"/g, '”');
    expect('satirlar' in metniCoz(egik, 'sayisal')).toBe(true);
  });

  test('toplamı tutmayan deneme nedeniyle geri çevrilir, ötekiler kalır', () => {
    const satirlar = coz(ornek, { ...ornek, ad: 'Bozuk', dersler: { Türkçe: [30, 6, 5] } }, { ...ornek, ad: 'Alt', alt: { Fizik: [5, 1, 0] } });
    expect(satirlar[1]!.veri).toBeNull();
    expect(satirlar[1]!.nedenler).toEqual(['Türkçe: toplam 41, olması gereken 40.']);
    expect(satirlar[2]!.nedenler).toEqual(['Fizik: toplam 6, olması gereken 7.']);
    expect(durumlar(satirlar, [])).toEqual(['yeni', 'hatali', 'hatali']);
  });

  test('branşta soru sayısı serbest, yalnız alt dal da olur', () => {
    const [bir, iki] = coz(
      { tarih: '2026-02-01', ad: 'Örnek branş', sinav: 'AYT Branş', dersler: { Matematik: [10, 2, 13] } },
      { tarih: '2026-02-02', ad: 'Örnek geometri', sinav: 'tyt branş', dersler: {}, alt: { Geometri: [8, 1, 3] } },
    );
    expect(bir!.veri).toMatchObject({ tur: 'ayt-brans', sonuclar: { matematik: s(10, 2, 13) } });
    expect(iki!.veri).toMatchObject({ tur: 'tyt-brans', sonuclar: { geometri: s(8, 1, 3) } });
  });

  test('tanınmayan bilgi ve iki kez yazılan ders sessizce geçmez', () => {
    const { sure: _, alt, ...sade } = ornek;
    const satir = coz({ ...sade, süre: 165, altlar: alt })[0]!;
    expect(satir.veri).not.toBeNull();
    expect(satir.uyarilar).toEqual(['"süre" tanınmadı, kaydedilmeyecek.', '"altlar" tanınmadı, kaydedilmeyecek.']);
    expect(coz({ ...ornek, alt: { Fen: [10, 4, 6] } })[0]!.nedenler).toEqual(['Fen iki kez yazılmış.']);
  });

  test('hatalı alanlar söylenir', () => {
    const neden = (degisen: object) => coz({ ...ornek, ...degisen })[0]!.nedenler.join(' ');
    expect(neden({ tarih: '10.01.2026' })).toContain('Tarihi');
    expect(neden({ ad: ' ' })).toContain('Adı yok');
    expect(neden({ sinav: 'LGS' })).toContain('Sınav türü');
    expect(neden({ sure: '165' })).toContain('Süresi');
    expect(neden({ dersler: { Türkçe: [30.5, 5.5, 4] } })).toContain('üç sayı');
    expect(neden({ dersler: { Türkçe: [-1, 1, 40] } })).toContain('üç sayı');
    expect(neden({ dersler: { Müzik: [1, 2, 3] } })).toContain('"Müzik" diye bir ders yok');
    expect(neden({ dersler: {}, alt: {} })).toContain('ders sonucu yok');
    expect(coz(null)[0]!.veri).toBeNull();
    expect(metniCoz('{"denemeler":[', 'sayisal')).toHaveProperty('hata');
    expect(metniCoz('merhaba', 'sayisal')).toHaveProperty('hata');
    expect(metniCoz('{"denemeler":[]}', 'sayisal')).toHaveProperty('hata');
  });

  test('aynı deneme ikinci kez eklenmez', () => {
    const satirlar = coz(ornek, { ...ornek, ad: '  ÖRNEK ' }, { ...ornek, sinav: 'TYT Branş' }, { ...ornek, tarih: '2026-01-11' });
    expect(durumlar(satirlar, [])).toEqual(['yeni', 'var', 'yeni', 'yeni']);
    expect(durumlar(satirlar, [{ ...satirlar[0]!.veri!, ad: 'örnek' }])).toEqual(['var', 'var', 'yeni', 'yeni']);
    expect(denemeAnahtari({ tur: 'tyt', tarih: 'x', ad: 'Işık  1' })).toBe(denemeAnahtari({ tur: 'tyt', tarih: 'x', ad: 'IŞIK 1' }));
  });
});
