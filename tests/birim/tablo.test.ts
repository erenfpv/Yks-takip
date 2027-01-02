import { describe, expect, it } from 'vitest';
import { gorevleriKur, type Hafta, type Ilerleme } from '../../src/program';
import {
  ayEkle,
  ayTablosu,
  ayinGunleri,
  ayinHaftalari,
  buguneKadar,
  dersOzetleri,
  gununHaftalari,
  haftaCizgileri,
  haftaTablosu,
  type Tablo,
} from '../../src/tablo';
import type { HaftaKaynagi } from '../../src/skor';
import type { Oturum } from '../../src/sure';
import { ilerleme, kur, oturum } from './yardim';

const kaynak = (hafta: Hafta, ilerlemeler: Ilerleme[] = [], bagli: Oturum[] = [], bagsiz: Oturum[] = []): HaftaKaynagi => ({
  hafta,
  gorevler: gorevleriKur(hafta, ilerlemeler, bagli),
  bagsiz,
  obur: [],
});
const yap = (h: Hafta, ...adlar: string[]) => adlar.map((ad) => ilerleme(h, ad, { yapildi: true }));
const ISARET = { bitti: '#', bitmedi: 'o', bekliyor: '?', yok: '.' };
/** Her ders bir satır: "Matematik ..#o.". */
const ciz = (t: Tablo) => t.satirlar.map((s) => `${s.ad} ${s.kutular.map((k) => ISARET[k]).join('')}`);
const yuzdeler = (t: Tablo) => t.sutunlar.map((s) => (s.yuzde === null ? null : Math.round(s.yuzde)));
const yuvarla = (n: number | null) => (n === null ? null : Math.round(n));

const HAFTA = kur(`HAFTA: 02.01.2027 - 09.01.2027
GÜN: 04.01.2027 Pazartesi
1 | TYT Matematik | A | 60 dk | - | Hedef | Ev
2 | AYT Matematik | B | 40 dk | - | Hedef | Ev
3 | Fizik | C | 30 dk | - | Yetişirse | Ev
GÜN: 05.01.2027 Salı
1 | ayt matematik | D | 50 dk | - | Hedef | Ev
2 | Okuma | E | 50 dk | - | Hedef | Okul
GÜN: 06.01.2027 Çarşamba
1 | TYT Paragraf | F | 20 dk | - | Hedef | Ev
2 | Kimya | G | 80 dk | - | Hedef | Ev
GÜN: 08.01.2027 Cuma
1 | Matematik | H | 100 dk | - | Hedef | Ev`);
const CARSAMBA = '2027-01-06';

describe('haftanın tablosu', () => {
  it('TYT ve AYT aynı satırdır; kutu ancak o günün bütün Hedef işleri bitince dolar', () => {
    const t = haftaTablosu(kaynak(HAFTA, yap(HAFTA, 'A', 'D')), CARSAMBA);
    // Cmt Paz Pzt Sal Çar Per Cum Cmt. Yetişirse (Fizik) satır açmaz, listede olmayan ders sondadır.
    expect(ciz(t)).toEqual(['Paragraf ....?...', 'Matematik ..o#..?.', 'Kimya ....?...', 'Okuma ...o....']);
    expect(ciz(haftaTablosu(kaynak(HAFTA, yap(HAFTA, 'A', 'B')), CARSAMBA))[1]).toBe('Matematik ..#o..?.');
  });

  it('günün yüzdesi Görev %dir; gelecek gün ve plansız gün boştur; hafta yalnızca bugüne kadarki plana bakar', () => {
    const t = haftaTablosu(kaynak(HAFTA, yap(HAFTA, 'A', 'D', 'G')), CARSAMBA);
    expect(yuzdeler(t)).toEqual([null, null, 60, 50, 80, null, null, null]);
    // 60 + 50 + 80, plan 100 + 100 + 100; Cuma'nın 100 dakikası sayılmaz.
    expect(buguneKadar(t, CARSAMBA)).toEqual({ plan: 300, yapilan: 190, yuzde: (190 / 300) * 100 });
    // Bitmiş haftada bütün plan sayılır.
    const bitmis = haftaTablosu(kaynak(HAFTA, yap(HAFTA, 'A', 'D', 'G')), '2027-01-20');
    expect(yuvarla(buguneKadar(bitmis, '2027-01-20').yuzde)).toBe(48);
    expect(ciz(bitmis)).toContain('Matematik ..o#..o.');
  });

  it('iş ertesi gün bitirilirse kutu kendi gününde dolar, yüzde yapıldığı güne girer ve 100ü aşabilir', () => {
    const { gorevler, ...h } = HAFTA;
    const ad = (x: string) => Object.entries(gorevler).find(([, g]) => g.ad === x)![0];
    const k = kaynak({ ...h, gorevler }, yap(HAFTA, 'A', 'B', 'D', 'E'), [
      oturum(`${HAFTA.id}/${ad('A')}`, '2027-01-05', 60),
      oturum(`${HAFTA.id}/${ad('B')}`, '2027-01-05', 40),
    ]);
    const t = haftaTablosu(k, CARSAMBA);
    expect(ciz(t)).toContain('Matematik ..##..?.');
    expect(yuzdeler(t).slice(2, 4)).toEqual([0, 200]);
  });

  it('Ekstra kutuya girmez, yüzdeye girer; planı olmayan haftada yüzde yoktur', () => {
    const ekstra: Ilerleme = { ...yap(HAFTA, 'F')[0]!, id: 'x', ad: 'Fazladan', ders: 'Tarih', tahmini: 25 };
    const t = haftaTablosu(kaynak(HAFTA, [ekstra]), CARSAMBA);
    expect(ciz(t).join()).not.toContain('Tarih');
    expect(yuzdeler(t)[4]).toBe(25);
    const bos = kur('HAFTA: 02.01.2027 - 09.01.2027\nGÜN: 04.01.2027\n1 | Fizik | C | 30 dk | - | Yetişirse | Ev');
    const bosTablo = haftaTablosu(kaynak(bos, yap(bos, 'C')), CARSAMBA);
    expect(bosTablo.satirlar).toEqual([]);
    expect(buguneKadar(bosTablo, CARSAMBA).yuzde).toBeNull();
  });
});

describe('Biten, Yüzde, Üst üste', () => {
  const ders = (...gunler: number[]) =>
    kur(
      `HAFTA: 01.02.2027 - 08.02.2027\n${gunler
        .map((n) => `GÜN: 0${n}.02.2027\n1 | Fizik | İş ${n} | 30 dk | - | Hedef | Ev`)
        .join('\n')}`,
    );
  const ozet = (h: Hafta, bitenler: number[], bugun: string) =>
    dersOzetleri(haftaTablosu(kaynak(h, yap(h, ...bitenler.map((n) => `İş ${n}`))), bugun), bugun)[0];

  it('ders programda olmayan gün diziyi bozmaz, bitmeyen gün bozar; en uzun dizi yazar', () => {
    expect(ozet(ders(1, 3, 4, 6, 7), [1, 3, 4, 7], '2027-02-20')).toMatchObject({ biten: 4, kutu: 5, yuzde: 80, ustUste: 3 });
  });

  it('henüz bitmemiş bugün diziyi bozmaz ama kutu sayılır; gelecek günler sayılmaz', () => {
    const h = ders(1, 2, 3, 4);
    expect(ozet(h, [1, 2], '2027-02-03')).toMatchObject({ biten: 2, kutu: 3, ustUste: 2 });
    expect(ozet(h, [1, 2, 3], '2027-02-03')).toMatchObject({ biten: 3, kutu: 3, ustUste: 3 });
    // Ertesi gün, bitmemiş kalan gün artık diziyi keser.
    expect(ozet(h, [1, 2, 4], '2027-02-04')).toMatchObject({ biten: 3, kutu: 4, ustUste: 2 });
    // İşaretlenmiş gelecek gün de sayılmaz.
    expect(ozet(h, [1, 2, 3, 4], '2027-02-03')).toMatchObject({ biten: 3, kutu: 3, ustUste: 3 });
  });

  it('bütün günleri ileride olan ders listede yoktur', () => {
    expect(ozet(ders(5), [], '2027-02-03')).toBeUndefined();
  });
});

describe('ay', () => {
  const gorev = (gun: string, dersAdi: string, ad: string, dk: number) =>
    `GÜN: ${gun}\n1 | ${dersAdi} | ${ad} | ${dk} dk | - | Hedef | Ev`;
  const H1 = kur(`HAFTA: 26.12.2026 - 02.01.2027
${gorev('30.12.2026', 'Fizik', 'Aralık işi', 40)}
${gorev('02.01.2027', 'Fizik', 'Eski Cumartesi', 60)}`);
  const H2 = kur(`HAFTA: 02.01.2027 - 09.01.2027
${gorev('02.01.2027', 'TYT Fizik', 'Yeni Cumartesi', 40)}
${gorev('05.01.2027', 'Fizik', 'Salı işi', 50)}`);
  const OCAK = '2027-01';
  const BUGUN = '2027-01-05';

  it('ayın günleri ve ay adımları yıl sınırını geçer', () => {
    expect(ayinGunleri('2027-02')).toHaveLength(28);
    expect(ayinGunleri('2028-02').at(-1)).toBe('2028-02-29');
    expect([ayEkle('2026-12', 1), ayEkle('2027-01', -1)]).toEqual(['2027-01', '2026-12']);
  });

  it('ortak Cumartesi: iki haftanın işleri birlikte ve bir kez sayılır', () => {
    const haftalar = [kaynak(H1, yap(H1, 'Aralık işi', 'Eski Cumartesi')), kaynak(H2, yap(H2, 'Salı işi'))];
    const t = ayTablosu(OCAK, haftalar, BUGUN);
    expect(t.sutunlar).toHaveLength(31);
    // Cumartesi: 60 / (60 + 40). Yeni haftanın işi bitmediği için kutu boş.
    expect(yuzdeler(t).slice(0, 6)).toEqual([null, 60, null, null, 100, null]);
    expect(ciz(t)[0]!.slice(0, 11)).toBe('Fizik .o..#');
    expect(buguneKadar(t, BUGUN)).toMatchObject({ plan: 150, yapilan: 110 });
    // Aralık yalnızca kendi günlerini sayar.
    expect(buguneKadar(ayTablosu('2026-12', haftalar, BUGUN), BUGUN)).toMatchObject({ plan: 40, yapilan: 40 });
  });

  it('haftanın çizgisi bütün haftanın yüzdesidir; ortak gün başlayan haftanındır; başlamamış haftanın çizgisi yoktur', () => {
    const haftalar = [kaynak(H1, yap(H1, 'Aralık işi')), kaynak(H2, yap(H2, 'Yeni Cumartesi'))];
    const cizgi = (ay: string, bugun: string) =>
      haftaCizgileri(ay, haftalar, bugun).map((c) => [c.ilk, c.son, yuvarla(c.yuzde)]);
    // Eski hafta 40 / 100; yeni hafta Salı dahil 40 / 90.
    expect(cizgi(OCAK, BUGUN)).toEqual([[1, 1, 40], [2, 9, 44]]);
    expect(cizgi('2026-12', BUGUN)).toEqual([[26, 31, 40]]);
    // Yeni yılın ilk günü yeni hafta başlamamıştır; eski haftanın Cumartesi'si de sayılmaz.
    expect(cizgi(OCAK, '2027-01-01')).toEqual([[1, 1, 100]]);
  });

  it('iç içe haftalarda aynı plan iki kez sayılmaz; günün sahibi en geç başlayan, sonra en geç biten haftadır', () => {
    const uzun = kur(`HAFTA: 02.01.2027 - 10.01.2027\n${gorev('05.01.2027', 'Fizik', 'Salı işi', 50)}`);
    const kisa = kur(`HAFTA: 03.01.2027 - 09.01.2027\n${gorev('05.01.2027', 'Fizik', 'Salı işi', 50)}`);
    const sahipler = (gun: string, ...h: Hafta[]) => gununHaftalari(h, gun).map((x) => x.id);
    expect(sahipler('2027-01-05', kisa, uzun)).toEqual([kisa.id]);
    expect(sahipler('2027-01-02', kisa, uzun)).toEqual([uzun.id]);
    expect(sahipler('2027-01-10', kisa, uzun)).toEqual([uzun.id]);
    expect(sahipler('2027-01-05', H2, uzun)).toEqual([uzun.id]);
    expect(sahipler('2027-01-02', H1, H2)).toEqual([H2.id, H1.id]);
    expect(sahipler('2027-01-20', H1, H2)).toEqual([]);
    const t = ayTablosu(OCAK, [kaynak(uzun), kaynak(kisa, yap(kisa, 'Salı işi'))], BUGUN);
    expect(buguneKadar(t, BUGUN)).toMatchObject({ plan: 50, yapilan: 50, yuzde: 100 });
    // Bir günü bile sayılmayan hafta okunmaz.
    expect(ayinHaftalari([H1, H2, uzun], OCAK).map((h) => h.id)).toEqual([H1.id, uzun.id]);
  });

  it('hiç hafta yoksa tablo boştur', () => {
    const t = ayTablosu(OCAK, [], BUGUN);
    expect([t.satirlar, buguneKadar(t, BUGUN).yuzde, haftaCizgileri(OCAK, [], BUGUN)]).toEqual([[], null, []]);
  });
});
