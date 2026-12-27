import { describe, expect, it } from 'vitest';
import { gorevleriKur, type Hafta, type Ilerleme } from '../../src/program';
import { bagsizKayitlar, gorevYuzdesi, haftaSkoru, saatYuzdesi, type Skor } from '../../src/skor';
import type { Oturum } from '../../src/sure';
import { ilerleme, kur, oturum } from './yardim';

const HAFTA = kur(`HAFTA: 02.01.2027 - 09.01.2027
GÜN: 04.01.2027 Pazartesi | en az 2 saat
1 | Matematik | A | 60 dk | 25 soru | Hedef | Ev
2 | Kimya | B | 40 dk | 15 soru | Hedef | Okul
3 | Fizik | C | 30 dk | 10 soru | Yetişirse | Ev
GÜN: 05.01.2027 Salı | en az 1 saat
1 | Matematik | D | 50 dk | - | Hedef | Ev
GÜN: 07.01.2027 Perşembe
1 | Fizik | E | 20 dk | - | Yetişirse | Ev`);
const kimlik = (h: Hafta, ad: string) => `${h.id}/${Object.entries(h.gorevler).find(([, g]) => g.ad === ad)![0]}`;
const bagsiz = (gun: string, dk: number, ek: Partial<Oturum> = {}): Oturum => {
  const { gorev: _, ...o } = oturum('', gun, dk, ek);
  return { ...o, ...ek };
};
const skor = (ilerlemeler: Ilerleme[], bagli: Oturum[] = [], serbest: Oturum[] = [], bugun = '2027-01-06', h = HAFTA) =>
  haftaSkoru(h, gorevleriKur(h, ilerlemeler, bagli), serbest, bugun);
const yuzdeler = (s: Skor) => [gorevYuzdesi(s), saatYuzdesi(s)].map((y) => (y === null ? null : Math.round(y)));

describe('hafta skoru', () => {
  it('plan yalnızca Hedef görevlerdir; her gün görünür, boş uç günler görünmez', () => {
    const { gunler, hafta } = skor([]);
    expect(gunler.map((g) => [g.gun.slice(8), g.plan, g.hedefSoru, g.durum])).toEqual([
      ['03', 0, 0, null],
      ['04', 100, 40, 'eksik'],
      ['05', 50, 0, 'eksik'],
      ['06', 0, 0, 'bugun'],
      ['07', 0, 0, null],
      ['08', 0, 0, null],
    ]);
    expect(hafta).toEqual({ plan: 150, yapilan: 0, calisilan: 0, bagsiz: 0, hedefSoru: 40, cozulen: 0 });
  });

  it('iş yapıldığı güne, plan yazılı olduğu güne sayılır; Pazartesi eksik kalır, Salı 100 üstüne çıkar', () => {
    const { gunler, hafta } = skor(
      [ilerleme(HAFTA, 'A', { yapildi: true }), ilerleme(HAFTA, 'D', { yapildi: true })],
      [
        oturum(kimlik(HAFTA, 'A'), '2027-01-04', 20, { soru: 5 }),
        oturum(kimlik(HAFTA, 'A'), '2027-01-05', 35, { soru: 20 }),
      ],
    );
    const [, pzt, sal] = gunler;
    expect(pzt).toMatchObject({ yapilan: 0, calisilan: 20, cozulen: 5, hedefSoru: 40 });
    expect(yuzdeler(pzt!)).toEqual([0, 20]);
    // A son olarak Salı çalışıldı, D'nin dakikası yok: işaretlendiği gün Salı.
    expect(sal).toMatchObject({ yapilan: 110, calisilan: 35, cozulen: 20 });
    expect(yuzdeler(sal!)).toEqual([220, 70]);
    expect(yuzdeler(hafta)).toEqual([73, 37]);
  });

  it('Yetişirse ve Ekstra yüzdeyi 100 üstüne çıkarır; süresi olmayan Ekstra gerçek dakikasıyla sayılır', () => {
    const ekstra: Ilerleme = {
      ...ilerleme(HAFTA, 'A', { yapildi: true, elle: { '2027-01-04': { dk: 45, soru: 0 } } }),
      ...{ id: 'x', ad: 'Fazladan', tahmini: null, hedefSoru: null },
    };
    const hepsi = ['A', 'B', 'C'].map((ad) => ilerleme(HAFTA, ad, { yapildi: true }));
    const pzt = skor([...hepsi, ekstra]).gunler[1]!;
    expect(pzt).toMatchObject({ plan: 100, yapilan: 175, calisilan: 45 });
    expect(yuzdeler(pzt)).toEqual([175, 45]);
  });

  it('bağlı olmayan kayıt Saat %’ye girer, Görev %’ye girmez; plansız günde yüzde yoktur', () => {
    const { gunler, hafta } = skor([], [], [bagsiz('2027-01-04', 50), bagsiz('2027-01-06', 25)]);
    expect(yuzdeler(gunler[1]!)).toEqual([0, 50]);
    expect(gunler[3]).toMatchObject({ gun: '2027-01-06', plan: 0, calisilan: 25, bagsiz: 25 });
    expect(yuzdeler(gunler[3]!)).toEqual([null, null]);
    // Plansız günün saati haftanın toplamındadır.
    expect(hafta).toMatchObject({ calisilan: 75, bagsiz: 75 });
    expect(yuzdeler(hafta)).toEqual([0, 50]);
  });

  it('gün bitince "en az"ın altındaysa eksiktir; tuttuysa gün bitmeden de tamamdır', () => {
    const calis = (dk: number, bugun: string) => skor([], [], [bagsiz('2027-01-04', dk)], bugun).gunler[1]!.durum;
    expect(calis(119, '2027-01-04')).toBe('bugun');
    expect(calis(120, '2027-01-04')).toBe('tamam');
    expect(calis(119, '2027-01-05')).toBe('eksik');
    expect(calis(120, '2027-01-05')).toBe('tamam');
  });

  it('hafta bittikten sonraki işaret ve haftadan taşan kayıt görevin kendi gününe girer; hiçbir şey kaybolmaz', () => {
    const { gunler, hafta } = skor(
      [ilerleme(HAFTA, 'A', { yapildi: true, yapildigiGun: '2027-01-12' })],
      [oturum(kimlik(HAFTA, 'D'), '2027-01-01', 30)],
      [],
      '2027-01-12',
    );
    expect(gunler[1]).toMatchObject({ yapilan: 60 });
    expect(gunler[2]).toMatchObject({ calisilan: 30 });
    for (const alan of ['plan', 'yapilan', 'calisilan', 'hedefSoru', 'cozulen'] as const) {
      expect(gunler.reduce((t, g) => t + g[alan], 0)).toBe(hafta[alan]);
    }
  });

  it('haftada hiç Hedef yoksa haftanın yüzdesi de yoktur', () => {
    const h = kur('HAFTA: 02.01.2027 - 09.01.2027\nGÜN: 04.01.2027\n1 | Fizik | E | 20 dk | - | Yetişirse | Ev');
    expect(yuzdeler(skor([ilerleme(h, 'E', { yapildi: true })], [], [], '2027-01-06', h).hafta)).toEqual([null, null]);
  });
});

describe('bağlı olmayan kayıtlar', () => {
  const ONCEKI = kur('HAFTA: 26.12.2026 - 02.01.2027\nGÜN: 28.12.2026\n1 | Fizik | Eski | 20 dk | - | Hedef | Ev');
  const saatte = (saat: string) => new Date(`2027-01-02T${saat}:00`).getTime();
  const sabah = bagsiz('2027-01-02', 30, { baslangic: saatte('11:59'), bitis: saatte('12:29') });
  const ogle = bagsiz('2027-01-02', 40, { baslangic: saatte('12:00'), bitis: saatte('12:40') });
  const dk = (h: Hafta, haftalar: Hafta[], o: Oturum[]) => bagsizKayitlar(h, haftalar, o).map((x) => x.id);

  it('ortak Cumartesi 12.00’ye kadar biten, sonra yeni haftaya girer; öbür hafta yoksa var olana', () => {
    const iki = [ONCEKI, HAFTA];
    expect(dk(ONCEKI, iki, [sabah, ogle])).toEqual([sabah.id]);
    expect(dk(HAFTA, iki, [sabah, ogle])).toEqual([ogle.id]);
    expect(dk(HAFTA, [HAFTA], [sabah, ogle])).toEqual([sabah.id, ogle.id]);
  });

  it('görevin dakikası ikinci kez sayılmaz; süren ve onay bekleyen girmez; haftası silinmiş kayıt girer', () => {
    const kayitlar = [
      oturum(kimlik(HAFTA, 'A'), '2027-01-04', 10),
      oturum(kimlik(ONCEKI, 'Eski'), '2027-01-04', 10),
      bagsiz('2027-01-04', 10, { durum: 'onay' }),
      bagsiz('2027-01-04', 10, { durum: 'acik', bitis: null }),
    ];
    expect(dk(HAFTA, [ONCEKI, HAFTA], kayitlar)).toEqual([]);
    expect(dk(HAFTA, [HAFTA], kayitlar)).toEqual([kayitlar[1]!.id]);
  });
});
