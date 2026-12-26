import { describe, expect, it } from 'vitest';
import {
  DAKIKA,
  SAAT,
  dakikaYaz,
  durdurmaSonucu,
  gunlereAyir,
  kalanGun,
  oldugugibiOnaylanir,
  sayacYaz,
  sureGecerli,
  sureyiUygula,
  type Oturum,
} from '../../src/sure';

const T = Date.parse('2027-01-10T10:00:00+03:00');

function kayit(id: string, basla: string, dk: number, durum: Oturum['durum'] = 'tamam'): Oturum {
  const baslangic = Date.parse(basla);
  return { id, dersId: 'tyt-fizik', baslangic, bitis: baslangic + dk * DAKIKA, durum, surum: id, onceki: '' };
}

describe('durdurma', () => {
  it('3 saate kadar doğrudan kaydeder', () => {
    expect(durdurmaSonucu(T, T + 2.5 * SAAT)).toEqual({ bitis: T + 2.5 * SAAT, durum: 'tamam' });
    expect(durdurmaSonucu(T, T + 3 * SAAT).durum).toBe('tamam');
  });
  it('3 saati geçince onay ister, bitişi yine yazar', () => {
    expect(durdurmaSonucu(T, T + 3 * SAAT + 1)).toEqual({ bitis: T + 3 * SAAT + 1, durum: 'onay' });
  });
  it('saat ters ise kaydı atmaz, onay ister', () => {
    expect(durdurmaSonucu(T, T - 30 * DAKIKA)).toEqual({ bitis: T - 30 * DAKIKA, durum: 'onay' });
  });
});

describe('süre düzeltme', () => {
  it('başlangıcı korur, bitişi değiştirir', () => {
    expect(sureyiUygula(T, T + 5 * SAAT, 2 * SAAT, T + 6 * SAAT)).toEqual({ baslangic: T, bitis: T + 2 * SAAT });
  });
  it('bitiş gelecekte kalacaksa başlangıcı geri alır', () => {
    const bitis = T + 30 * DAKIKA;
    expect(sureyiUygula(T, bitis, 2 * SAAT, bitis + DAKIKA)).toEqual({ baslangic: bitis - 2 * SAAT, bitis });
  });
  it('saatler ters ise bitişi esas alır', () => {
    const bitis = T - 30 * DAKIKA;
    expect(sureyiUygula(T, bitis, SAAT, T + 9 * SAAT)).toEqual({ baslangic: bitis - SAAT, bitis });
  });
  it('sınırlar', () => {
    expect(sureGecerli(0)).toBe(false);
    expect(sureGecerli(DAKIKA)).toBe(true);
    expect(sureGecerli(24 * SAAT)).toBe(true);
    expect(sureGecerli(24 * SAAT + 1)).toBe(false);
    expect(sureGecerli(Number.NaN)).toBe(false);
    expect(oldugugibiOnaylanir(T, T + 5 * SAAT)).toBe(true);
    expect(oldugugibiOnaylanir(T, T - 1)).toBe(false);
    expect(oldugugibiOnaylanir(T, T + 25 * SAAT)).toBe(false);
  });
});

describe('yazım', () => {
  it('süre', () => {
    expect(dakikaYaz(0)).toBe('1 dk’dan az');
    expect(dakikaYaz(45)).toBe('45 dk');
    expect(dakikaYaz(120)).toBe('2 sa');
    expect(dakikaYaz(125)).toBe('2 sa 5 dk');
  });
  it('sayaç', () => {
    expect(sayacYaz(3_909_999)).toBe('1:05:09');
    expect(sayacYaz(-5000)).toBe('0:00:00');
  });
});

describe('kalan gün (Türkiye takvimi)', () => {
  it('sayar', () => {
    expect(kalanGun('2027-06-19', Date.parse('2026-12-26T12:00:00+03:00'))).toBe(175);
    expect(kalanGun('2027-06-20', Date.parse('2026-12-26T12:00:00+03:00'))).toBe(176);
  });
  it('gece yarısında Türkiye saatine göre değişir', () => {
    expect(kalanGun('2027-06-19', Date.parse('2027-06-18T23:59:59+03:00'))).toBe(1);
    expect(kalanGun('2027-06-19', Date.parse('2027-06-19T00:00:00+03:00'))).toBe(0);
    expect(kalanGun('2027-06-19', Date.parse('2027-06-19T23:59:59+03:00'))).toBe(0);
    expect(kalanGun('2027-06-19', Date.parse('2027-06-20T00:00:00+03:00'))).toBe(-1);
  });
});

describe('gün gruplama', () => {
  it('en yeni üstte, gece yarısını geçen kayıt başladığı günde, onay bekleyen toplamda yok', () => {
    const gunler = gunlereAyir([
      kayit('a', '2027-01-09T09:00:00+03:00', 60),
      kayit('b', '2027-01-09T23:30:00+03:00', 90),
      kayit('c', '2027-01-10T08:00:00+03:00', 45),
      kayit('d', '2027-01-10T12:00:00+03:00', 300, 'onay'),
    ]);
    expect(gunler.map((g) => g.kayitlar.map((k) => k.id))).toEqual([['c'], ['b', 'a']]);
    expect(gunler.map((g) => g.toplamDk)).toEqual([45, 150]);
  });
});
