import { expect, it } from 'vitest';
import type { Analiz, CikanKonu, KacanSoru, Sebep } from '../../src/analiz';
import type { Deneme, DenemeTuru, Sonuclar } from '../../src/deneme';
import { konuKimligi, konulariTopla, type KarneKonusu, type KonuKaydi, type Tekrar } from '../../src/karne';
import {
  bugununTekrarlari,
  gelecekTekrarlar,
  isinTekrari,
  kodlariTopla,
  konuDurumlari,
  tekrarAdi,
  tekrarIsi,
  tekrarKimligi,
  tuttuMu,
  type TekrarOnerisi,
} from '../../src/tekrar';

const g = (gun: string) => (gun.length > 5 ? gun : `2027-${gun}`);
const YANLISLI: Sonuclar = { matematik: { d: 30, y: 5, b: 5 } };
const deneme = (gun: string, tur: DenemeTuru = 'tyt', sonuclar = YANLISLI): Deneme => ({
  ...{ id: `d${gun}${tur}`, tur, tarih: g(gun), ad: `Deneme ${gun}`, sure: null, not: '', sonuclar },
  ...{ durum: 'tamam', surum: 'A', onceki: '' },
});
const kacan = (konu: string, sebep: Sebep | '', ders = 'Matematik'): KacanSoru => ({
  ...{ sira: 1, ders, no: null, konu, sonuc: 'yanlis', sebep, not: '' },
});
const analiz = (d: Deneme, kacanlar: KacanSoru[], konular: CikanKonu[] = []): Analiz => ({
  id: d.id,
  kacanlar: Object.fromEntries(kacanlar.map((k, i) => [`k${i}`, { ...k, sira: i }])),
  konular: Object.fromEntries(konular.map((k, i) => [`c${i}`, k])),
  ...{ durum: 'tamam', surum: 'A', onceki: '' },
});
/** "01-04 5/6" */
const tekrar = (yazi: string, karma = false): [string, Tekrar] => {
  const [gun = '', sonuc = ''] = yazi.split(' ');
  const [dogru = 0, soru = 0] = sonuc.split('/').map(Number);
  return [g(gun), { gun: g(gun), soru, dogru, karma }];
};
const kayit = (ad: string, tekrarlar: string[] = [], calistim: string[] = [], ek: Partial<KonuKaydi> = {}): KonuKaydi => ({
  ...{ id: konuKimligi({ sinav: 'tyt', ders: 'Matematik', ad }), sinav: 'tyt', ders: 'Matematik', ad, yeniAd: '' },
  ...{ calistim: calistim.map(g), tekrarlar: Object.fromEntries(tekrarlar.map((t) => tekrar(t))) },
  ...{ durum: 'tamam', surum: 'A', onceki: '' },
  ...ek,
});

/** Tek konunun ("X") durumu: "çalış 01-06", "karma", "oturdu", "-". */
function durum(
  denemeler: [gun: string, sebepler: (Sebep | '')[], sonuclar?: Sonuclar, tur?: DenemeTuru][],
  k: KonuKaydi[],
  bugun = '2027-06-01',
  baska: KacanSoru[] = [],
): string {
  const liste = denemeler.map(([gun, , s, tur]) => deneme(gun, tur, s));
  const analizler = denemeler.flatMap(([, sebepler], i) =>
    sebepler.length + baska.length > 0 ? [analiz(liste[i]!, [...sebepler.map((s) => kacan('X', s)), ...baska])] : [],
  );
  const konular = konulariTopla(liste, analizler, k);
  const d = konuDurumlari(konular.values(), liste, bugun).get(konuKimligi({ sinav: 'tyt', ders: 'Matematik', ad: 'X' }))!;
  return [d.onceCalis && 'çalış', d.karma && 'karma', d.gelis?.slice(5), d.oturdu && 'oturdu'].filter(Boolean).join(' ') || '-';
}

it('kuyruğa giriş: sebebe göre; ağır olan önce gelir, biten tekrar öncekileri kapatır', () => {
  expect(durum([['01-04', ['yol']]], [])).toBe('01-06');
  expect(durum([['01-04', ['bilmiyordum']]], [])).toBe('çalış');
  expect(durum([['01-04', ['bilmiyordum']]], [kayit('X', [], ['01-10'])])).toBe('01-12');
  // Denemeden önceki "Çalıştım" sayılmaz; aynı günkü sayılır.
  expect(durum([['01-04', ['bilmiyordum']]], [kayit('X', [], ['01-03'])])).toBe('çalış');
  expect(durum([['01-04', ['bilmiyordum']]], [kayit('X', [], ['01-04'])])).toBe('01-06');
  expect(durum([['01-04', ['sure']]], [])).toBe('karma');
  expect(durum([['01-04', ['dikkat', '']]], [])).toBe('-');
  expect(durum([['01-04', ['sure', 'yol', 'dikkat']]], [])).toBe('01-06');
  // Başka denemelerdeki sebepler de birlikte tartılır.
  expect(durum([['01-04', ['bilmiyordum']], ['01-08', ['sure']]], [])).toBe('çalış');
  expect(durum([['01-04', ['yol']], ['01-08', ['bilmiyordum']]], [])).toBe('çalış');
  // Gelmiş tekrar, yeni deneme yüzünden ertelenmez.
  expect(durum([['01-04', ['yol']], ['01-08', ['yol']]], [])).toBe('01-06');
  // Tekrar "Yolunu kuramadım"ı kapattı; yeni sebep "Süre yetmedi".
  expect(durum([['01-04', ['yol']], ['01-08', ['sure']]], [kayit('X', ['01-06 3/6'])])).toBe('karma 01-08');
  expect(durum([['01-04', ['yol']]], [], '2027-01-03')).toBe('-');
});

it('aralıklar: 2, 7, 21, sonra kalan günün %15’i; %50–80 aynı aralık, %50 altı baştan', () => {
  const d = (...t: string[]) => durum([['01-04', ['yol']]], [kayit('X', t)]);
  expect(d('01-06 5/6')).toBe('01-13');
  expect(d('01-06 4/5')).toBe('01-13');
  expect(d('01-06 4/6')).toBe('01-08');
  expect(d('01-06 3/6')).toBe('01-08');
  expect(d('01-06 2/6')).toBe('çalış 01-08');
  expect(d('01-06 6/6', '01-13 6/6')).toBe('02-03');
  expect(d('01-06 6/6', '01-13 4/6')).toBe('01-20');
  // 3 Şubat'tan TYT'ye 136 gün: %15'i 20 gün.
  expect(d('01-06 6/6', '01-13 6/6', '02-03 6/6')).toBe('02-23');
  // Sınav yaklaşınca da en az 5 gün.
  expect(durum([['04-30', ['yol']]], [kayit('X', ['05-01 6/6', '05-02 6/6', '05-03 6/6', '06-01 6/6'])])).toBe('06-06');
  // %50 altından sonra "Çalıştım" denirse yalnızca "Önce çalış" kalkar.
  expect(durum([['01-04', ['yol']]], [kayit('X', ['01-06 1/6'], ['01-07'])])).toBe('01-08');
  // Yeniden kaçarsa baştan başlar.
  expect(durum([['01-04', ['yol']], ['01-20', ['yol']]], [kayit('X', ['01-06 6/6', '01-13 6/6'])])).toBe('01-22');
});

it('oturdu: üst üste üç iyi tekrar ve ardından temiz ilk deneme; yeniden kaçarsa açılır', () => {
  const uc = kayit('X', ['01-06 6/6', '01-13 6/6', '02-03 5/6']);
  const ilk: [string, Sebep[]] = ['01-04', ['yol']];
  const Y = [kacan('Y', 'dikkat')];
  expect(durum([ilk, ['02-10', []]], [uc], undefined, Y)).toBe('oturdu');
  // O dersten hiçbir şey yazılmamış denemeye bakılmaz; hiç yanlışı yoksa bakılır.
  expect(durum([ilk, ['02-10', []]], [uc])).toBe('02-23');
  expect(durum([ilk, ['02-10', [], { matematik: { d: 40, y: 0, b: 0 } }]], [uc])).toBe('oturdu');
  expect(durum([ilk, ['02-10', [], { fizik: { d: 7, y: 0, b: 0 } }, 'tyt-brans']], [uc])).toBe('02-23');
  expect(durum([ilk, ['02-10', [], { matematik: { d: 40, y: 0, b: 0 } }, 'ayt']], [uc])).toBe('02-23');
  // İki iyi tekrar yetmez; aradaki kötü sayacı sıfırlar.
  expect(durum([ilk, ['02-10', []]], [kayit('X', ['01-06 6/6', '01-13 6/6'])], undefined, Y)).toBe('02-03');
  expect(durum([ilk, ['02-20', []]], [kayit('X', ['01-06 6/6', '01-13 4/6', '01-20 6/6', '02-10 6/6'])], undefined, Y)).toBe('03-01');
  // Sonraki denemede dikkatten kaçtıysa oturmaz; kuyruk sürer, yeni tekrar ve yeni deneme beklenir.
  expect(durum([ilk, ['02-10', ['dikkat']], ['02-12', []]], [uc], undefined, Y)).toBe('02-23');
  // Oturduktan sonra yeniden kaçarsa.
  expect(durum([ilk, ['02-10', []], ['03-10', ['yol']]], [uc], undefined, Y)).toBe('03-12');
  expect(durum([ilk, ['02-10', []], ['03-10', ['dikkat']]], [uc], undefined, Y)).toBe('-');
});

const kur = (adlar: [ad: string, sebep: Sebep, kez: number, ders?: string][], kayitlar: KonuKaydi[] = [], gun = '01-04') => {
  const d = deneme(gun);
  const a = analiz(d, adlar.flatMap(([ad, sebep, kez, ders]) => Array.from({ length: kez }, () => kacan(ad, sebep, ders))));
  const konular = konulariTopla([d], [a], kayitlar);
  return { konular, d, oner: (bugun: string, isler?: TekrarOnerisi[]) => {
    const durumlar = konuDurumlari(konular.values(), [d], g(bugun));
    return bugununTekrarlari(konular.values(), durumlar, g(bugun), isler);
  } };
};
const adlar = (t: TekrarOnerisi[]) => t.map(tekrarAdi);
const konu = (konular: Map<string, KarneKonusu>, ad: string) => [...konular.values()].find((k) => k.ad === ad)!;

it('bugünün tekrarı: en çok iki, çok kaybettiren önce; yapılan ve başlatılan paydan düşer', () => {
  const { konular, oner } = kur([['A', 'yol', 1], ['B', 'yol', 3, 'Fizik'], ['C', 'yol', 2, 'Kimya'], ['D', 'bilmiyordum', 5]]);
  expect(adlar(oner('01-05'))).toEqual([]);
  expect(adlar(oner('01-06'))).toEqual(['B', 'C']);
  // Yetişmeyen sonraki güne kayar.
  expect(adlar(oner('01-20'))).toEqual(['B', 'C']);
  expect(adlar(oner('01-06', [{ konular: [konu(konular, 'B')], karma: false }]))).toEqual(['C']);
  const biten = kayit('A', ['01-06 5/6']);
  expect(adlar(kur([['A', 'yol', 1], ['B', 'yol', 3, 'Fizik'], ['C', 'yol', 2, 'Kimya']], [biten]).oner('01-06'))).toEqual(['B']);
  // Sınav günü ve sonrasında gelmez.
  expect(adlar(oner('06-18'))).toEqual(['B', 'C']);
  expect(adlar(oner('06-19'))).toEqual([]);
});

it('karma set: aynı dersten üç konu; "Süre yetmedi" yalnız burada gelir', () => {
  const uc: [string, Sebep, number][] = [['A', 'yol', 1], ['B', 'sure', 3], ['C', 'sure', 2]];
  expect(adlar(kur(uc).oner('01-06'))).toEqual(['Karma set: 4 B, 4 C, 4 A']);
  // Üç konu yoksa karma set de yoktur, "Süre yetmedi" bekler.
  expect(adlar(kur(uc).oner('01-05'))).toEqual([]);
  expect(adlar(kur(uc.slice(0, 2)).oner('01-06'))).toEqual(['A']);
  // Dördüncüsü ertesi güne kalır; çok kaybettiren ders seçilir.
  const iki = kur([...uc, ['D', 'sure', 5], ['E', 'sure', 4, 'Fizik'], ['F', 'sure', 4, 'Fizik'], ['G', 'sure', 4, 'Fizik']]);
  expect(adlar(iki.oner('01-06'))).toEqual(['Karma set: 4 E, 4 F, 4 G']);
  // O gün tekrar yapıldıysa karma set gelmez; karma yapıldıysa başka tekrar gelmez.
  const yapilan = { konular: [konu(iki.konular, 'E')], karma: false };
  expect(adlar(iki.oner('01-06', [yapilan]))).toEqual(['A']);
  const karmali = kayit('B', [], [], { tekrarlar: Object.fromEntries([tekrar('01-06 4/4', true)]) });
  expect(adlar(kur([...uc, ['D', 'yol', 1]], [karmali]).oner('01-06'))).toEqual([]);
});

it('önümüzdeki yedi günün tekrarları: "Süre yetmedi" olanlar karma set kurulabiliyorsa sayılır', () => {
  const gelen = (l: [string, Sebep, number][], bugun: string) => {
    const { konular, d } = kur(l);
    return gelecekTekrarlar(konular.values(), konuDurumlari(konular.values(), [d], g(bugun)), g(bugun)).map((k) => k.ad);
  };
  const uc: [string, Sebep, number][] = [['A', 'yol', 1], ['B', 'sure', 3], ['C', 'sure', 2]];
  expect(gelen(uc, '01-04')).toEqual(['B', 'C', 'A']);
  expect(gelen(uc.slice(0, 2), '01-04')).toEqual(['A']);
  expect(gelen([...uc.slice(1), ['D', 'sure', 1]], '01-04')).toEqual(['B', 'C', 'D']);
});

it('tekrarın işi: kimliğinden konuları bulunur, adı değişse de', () => {
  const { konular } = kur([['A|b', 'yol', 1], ['B', 'yol', 1], ['C', 'yol', 1]]);
  const uc = [...konular.values()];
  const is = tekrarIsi({ konular: uc.slice(0, 1), karma: false }, '2027-01-06', 'sayisal');
  expect(is).toMatchObject({ ad: 'Tekrar: A/b', ders: 'TYT Matematik', tahmini: 12, hedefSoru: 6, gun: '2027-01-06' });
  expect(tekrarIsi({ konular: uc, karma: true }, '2027-01-06', 'sayisal')).toMatchObject({ tahmini: 18, hedefSoru: 12 });
  // Konuların sırası kimliği değiştirmez.
  const kimlik = tekrarKimligi('2027-01-06', uc);
  expect(tekrarKimligi('2027-01-06', [...uc].reverse())).toBe(kimlik);
  expect(kimlik.length).toBeLessThan(70);

  // B, C ile birleşti: eski iş ikisinin tek konusunu gösterir.
  const birlesik = kur([['A|b', 'yol', 1], ['B', 'yol', 1], ['C', 'yol', 1]], [kayit('B', [], [], { yeniAd: 'C' })]).konular;
  const kodlar = kodlariTopla(birlesik.values());
  const bulunan = isinTekrari({ id: kimlik }, kodlar)!;
  expect(bulunan.karma).toBe(true);
  expect(bulunan.konular.map((k) => k.ad).sort()).toEqual(['A|b', 'C']);
  expect(isinTekrari({ id: is.id }, kodlar)!.konular[0]!.ad).toBe('A|b');
  expect(isinTekrari({ id: 'g1' }, kodlar)).toBeNull();
  expect(isinTekrari({ id: 'tekrar-2027-01-06-yok' }, kodlar)).toBeNull();
});

it('tuttu mu: yalnız denemeden önce kapatılan ve çıkan konular sayılır', () => {
  const ilk = deneme('01-04');
  const son = deneme('02-01');
  const cikan = (ad: string, d: number, y: number): CikanKonu => ({ sira: 1, ders: 'Matematik', konu: ad, d, y, b: 0 });
  const yaz = (adlar: string[], cikanlar: CikanKonu[], d = son) => {
    const kayitlar = adlar.map((x) => kayit(x, ['01-06 5/6', '01-13 1/6']));
    const a = analiz(d, [], cikanlar);
    const konular = konulariTopla([ilk, d], [analiz(ilk, adlar.map((x) => kacan(x, 'yol'))), a], kayitlar);
    return tuttuMu(konular.values(), d, a);
  };
  const alti = ['A', 'B', 'C', 'D', 'E', 'F'];
  expect(yaz(alti, [cikan('A', 2, 0), cikan('B', 1, 0), cikan('C', 2, 0), cikan('D', 1, 1), cikan('Başka', 0, 3)])).toBe(
    'Bu denemeden önce kapattığın 6 konudan 4’ü çıktı, 3’ü tuttu.',
  );
  expect(yaz(alti, [cikan('A', 2, 0), cikan('D', 1, 1)])).toBe(
    'Bu denemeden önce kapattığın 6 konudan 2’si çıktı, 1’i tuttu. Soru az, kesin konuşmak için erken.',
  );
  expect(yaz(['A'], [cikan('A', 0, 6)])).toBe('Bu denemeden önce kapattığın 1 konu çıktı ama tutmadı.');
  expect(yaz(['A', 'B'], [cikan('Başka', 6, 0)])).toMatch(/2 konudan hiçbiri çıkmadı\. Soru az/);
  expect(yaz([], [cikan('Başka', 6, 0)])).toBe('Bu denemeden önce kapattığın konu yok.');
  expect(yaz(alti, [])).toBe('Bu denemenin çıkan konuları girilmediği için ölçülemedi.');
  // Aynı gün biten tekrar "önce" sayılmaz; başka dersin branş denemesine konu girmez.
  expect(yaz(['A'], [cikan('A', 6, 0)], deneme('01-06'))).toContain('konu yok');
  const fizik = deneme('02-02', 'tyt-brans', { fizik: { d: 7, y: 0, b: 0 } });
  expect(yaz(['A'], [{ ...cikan('F', 7, 0), ders: 'Fizik' }], fizik)).toContain('konu yok');
});
