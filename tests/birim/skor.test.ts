import { describe, expect, it } from 'vitest';
import { elleDuzelt, elleyiKirp, gorevleriKur, type Hafta, type Ilerleme } from '../../src/program';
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
  haftaSkoru({ hafta: h, gorevler: gorevleriKur(h, ilerlemeler, bagli), bagsiz: serbest, obur: [] }, bugun);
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
    expect(hafta).toEqual({ plan: 150, yapilan: 0, calisilan: 0, bagsiz: 0, isaretten: 0, hedefSoru: 40, cozulen: 0 });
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
    // A son olarak Salı çalışıldı. D'nin dakikası yok: işareti Salı'ya, tahmini 50 dakikası çalışılana girer.
    expect(sal).toMatchObject({ yapilan: 110, calisilan: 85, isaretten: 50, cozulen: 20 });
    expect(yuzdeler(sal!)).toEqual([220, 170]);
    expect(yuzdeler(hafta)).toEqual([73, 70]);
  });

  it('Yetişirse ve Ekstra yüzdeyi 100 üstüne çıkarır; süresi olmayan Ekstra gerçek dakikasıyla sayılır', () => {
    const ekstra: Ilerleme = {
      ...ilerleme(HAFTA, 'A', { yapildi: true, elle: { '2027-01-04': { dk: 45, soru: 0 } } }),
      ...{ id: 'x', ad: 'Fazladan', tahmini: null, hedefSoru: null },
    };
    const hepsi = ['A', 'B', 'C'].map((ad) => ilerleme(HAFTA, ad, { yapildi: true }));
    const pzt = skor([...hepsi, ekstra]).gunler[1]!;
    // 60 + 40 + 30 işaretten, 45 Ekstra'nın elle yazılan dakikası.
    expect(pzt).toMatchObject({ plan: 100, yapilan: 175, calisilan: 175, isaretten: 130 });
    expect(yuzdeler(pzt)).toEqual([175, 175]);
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

  it('dakikası olmayan işin işareti ne zaman konursa konsun yazılı olduğu güne sayılır', () => {
    for (const yapildigiGun of ['2027-01-02', '2027-01-06', '2027-01-20']) {
      const { gunler } = skor([ilerleme(HAFTA, 'D', { yapildi: true, yapildigiGun })], [], [], '2027-01-20');
      expect(gunler.filter((g) => g.yapilan > 0).map((g) => g.gun)).toEqual(['2027-01-05']);
      expect(gunler[2]).toMatchObject({ calisilan: 50, durum: 'eksik' });
    }
  });

  it('görevde dakika varsa yalnızca o sayılır; kronometresi sürerken ya da sıfırlandıysa işaretten süre gelmez', () => {
    const isaretli = (ek: Partial<Ilerleme> = {}) => [ilerleme(HAFTA, 'A', { yapildi: true, ...ek })];
    const bag = kimlik(HAFTA, 'A');
    const pzt = (i: Ilerleme[], o: Oturum[] = []) => {
      const { calisilan, isaretten } = skor(i, o).gunler[1]!;
      return [calisilan, isaretten];
    };
    expect(pzt(isaretli())).toEqual([60, 60]);
    expect(pzt(isaretli(), [oturum(bag, '2027-01-04', 20)])).toEqual([20, 0]);
    expect(pzt(isaretli({ elle: { '2027-01-04': { dk: 15, soru: 0 } } }))).toEqual([15, 0]);
    expect(pzt(isaretli({ elle: { '2027-01-04': { dk: -20, soru: 0 } } }), [oturum(bag, '2027-01-04', 20)])).toEqual([0, 0]);
    expect(pzt(isaretli(), [oturum(bag, '2027-01-04', 0, { durum: 'acik', bitis: null })])).toEqual([0, 0]);
    expect(pzt(isaretli(), [oturum(bag, '2027-01-04', 200, { durum: 'onay' })])).toEqual([0, 0]);
    // Yalnız soru yazıldıysa süre yine işaretten gelir; soru kendiliğinden eklenmez.
    expect(pzt(isaretli({ elle: { '2027-01-04': { dk: 0, soru: 9 } } }))).toEqual([60, 60]);
    expect(skor(isaretli()).gunler[1]!.cozulen).toBe(0);
    expect(pzt(isaretli({ yapildi: false }))).toEqual([0, 0]);
  });

  it('elle yazılan dakika sıfırlanınca tahmini dakika geri gelmez; kutu boşaltılınca gelir', () => {
    const gorev = (elle: Ilerleme['elle'], o: Oturum[] = []) =>
      gorevleriKur(HAFTA, [ilerleme(HAFTA, 'A', { yapildi: true, elle })], o).find((g) => g.ad === 'A')!;
    const isaretten = (elle: Ilerleme['elle']) =>
      skor([ilerleme(HAFTA, 'A', { yapildi: true, elle })]).gunler[1]!.isaretten;
    const otuz = elleDuzelt(gorev({}), 30, 0, '2027-01-04');
    const sifir = elleDuzelt(gorev(otuz), 0, 0, '2027-01-04', true);
    expect(isaretten(otuz)).toBe(0);
    expect(isaretten(sifir)).toBe(0);
    expect(gorev(sifir).gercek).toBe(0);
    expect(isaretten(elleDuzelt(gorev(otuz), 0, 0, '2027-01-04'))).toBe(60);
    // Sonradan eklenen soru ve silinen kronometre kaydı sıfırı bozmaz; yeni dakika bozar.
    expect(isaretten(elleDuzelt(gorev(sifir), 0, 5, '2027-01-04', true))).toBe(0);
    const kayit = oturum(kimlik(HAFTA, 'A'), '2027-01-04', 20);
    const eksi = elleDuzelt(gorev({}, [kayit]), 0, 0, '2027-01-04', true);
    expect(elleyiKirp(gorev(eksi, [kayit]), kayit, null)!.elle).toEqual({ '2027-01-04': { dk: 0, soru: 0, sifir: true } });
    expect(elleDuzelt(gorev(sifir), 15, 0, '2027-01-04')).toEqual({ '2027-01-04': { dk: 15, soru: 0 } });
  });

  it('aynı gün aynı dersten bağlı olmayan kayıt işaretten düşülür, sıfırın altına inmez', () => {
    const isaretli = [ilerleme(HAFTA, 'A', { yapildi: true })];
    const pzt = (...serbest: Oturum[]) => {
      const { calisilan, isaretten, bagsiz: b } = skor(isaretli, [], serbest).gunler[1]!;
      return [calisilan, isaretten, b];
    };
    // Görev "Matematik", kayıt "AYT Matematik": aynı ders.
    expect(pzt(bagsiz('2027-01-04', 25, { dersId: 'ayt-matematik' }))).toEqual([60, 35, 25]);
    expect(pzt(bagsiz('2027-01-04', 90))).toEqual([90, 0, 90]);
    expect(pzt(bagsiz('2027-01-04', 25, { dersId: 'tyt-geometri' }))).toEqual([85, 60, 25]);
    expect(pzt(bagsiz('2027-01-05', 25))).toEqual([60, 60, 0]);
    // Ortak Cumartesi'de öbür haftaya sayılan kayıt da düşülür.
    const h = kur('HAFTA: 02.01.2027 - 09.01.2027\nGÜN: 02.01.2027\n1 | Matematik | S | 50 dk | - | Hedef | Ev');
    const gorevler = gorevleriKur(h, [ilerleme(h, 'S', { yapildi: true })], []);
    const { gunler } = haftaSkoru({ hafta: h, gorevler, bagsiz: [], obur: [bagsiz('2027-01-02', 20)] }, '2027-01-02');
    expect(gunler[0]).toMatchObject({ calisilan: 30, isaretten: 30, bagsiz: 0 });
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
    for (const alan of ['plan', 'yapilan', 'calisilan', 'isaretten', 'hedefSoru', 'cozulen'] as const) {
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
  const dk = (h: Hafta, haftalar: Hafta[], o: Oturum[]) => bagsizKayitlar(h, haftalar, o).bagsiz.map((x) => x.id);

  it('ortak Cumartesi 12.00’ye kadar biten, sonra yeni haftaya girer; öbür hafta yoksa var olana', () => {
    const iki = [ONCEKI, HAFTA];
    expect(dk(ONCEKI, iki, [sabah, ogle])).toEqual([sabah.id]);
    expect(dk(HAFTA, iki, [sabah, ogle])).toEqual([ogle.id]);
    expect(bagsizKayitlar(HAFTA, iki, [sabah, ogle]).obur).toEqual([sabah]);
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
