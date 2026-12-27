import { describe, expect, it } from 'vitest';
import { dersRengi, dersSirasi, ortakDers } from '../../src/ortakDers';

describe('ortak ders', () => {
  it('bölüm adı atılır, harf farkı ayırmaz, bilinen ders kendi adıyla yazar', () => {
    for (const ad of ['TYT Matematik', 'ayt matematik', 'Matematik', ' MATEMATİK ', 'TYT - Matematik', 'tyt: matematik']) {
      expect(ortakDers(ad)).toEqual({ anahtar: 'matematik', ad: 'Matematik' });
    }
    expect(ortakDers('AYT Örnek Ders')).toEqual({ anahtar: 'örnek ders', ad: 'Örnek Ders' });
    // Yalnız bölüm adı yazılmışsa satır adsız kalmaz.
    expect(ortakDers('TYT').ad).toBe('TYT');
  });

  it('sıra: önce ana dersler, sonra öbür dersler, en sonda listede olmayanlar', () => {
    const adlar = ['Zeka', 'Tarih', 'AYT Kimya', 'TYT Türkçe', 'Fizik', 'Örnek', 'Matematik', 'TYT Paragraf'];
    expect(adlar.map(ortakDers).sort(dersSirasi).map((d) => d.ad)).toEqual([
      'Paragraf', 'Matematik', 'Fizik', 'Kimya', 'Türkçe', 'Tarih', 'Örnek', 'Zeka',
    ]);
  });

  it('serbest yazılmış ders adında tanınan ilk sözcüğün rengi kullanılır', () => {
    expect(['TYT Matematik', 'Matematik tekrarı', 'Din Kültürü', 'Örnek'].map(dersRengi)).toEqual([
      'ders-matematik', 'ders-matematik', 'ders-sosyal', 'ders-baska',
    ]);
  });
});
