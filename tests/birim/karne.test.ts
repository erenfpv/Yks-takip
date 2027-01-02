import { expect, it } from 'vitest';
import type { Analiz, CikanKonu, KacanSoru } from '../../src/analiz';
import type { Deneme, DenemeTuru } from '../../src/deneme';
import {
  adDegisikligi,
  adGeciyor,
  dikkatListesi,
  karneSatirlari,
  konuAdlari,
  konuKimligi,
  konulariTopla,
  okunacakHaftalar,
  sonCalisma,
  type KonuKaydi,
} from '../../src/karne';
import { gorevleriKur } from '../../src/program';
import { ilerleme, kur, oturum } from './yardim';

const deneme = (no: number, tur: DenemeTuru = 'tyt'): Deneme => ({
  id: `d${no}`,
  tur,
  tarih: `2027-01-${String(no).padStart(2, '0')}`,
  ad: `Deneme ${no}`,
  sure: null,
  not: '',
  sonuclar: { matematik: { d: 30, y: 5, b: 5 } },
  durum: 'tamam',
  surum: 'A',
  onceki: '',
});
const kacan = (konu: string, ek: Partial<KacanSoru> = {}): KacanSoru => ({
  ...{ sira: 1, ders: 'Matematik', no: null, konu, sonuc: 'yanlis', sebep: '', not: '' },
  ...ek,
});
const analiz = (no: number, kacanlar: KacanSoru[], konular: CikanKonu[] = []): Analiz => ({
  id: `d${no}`,
  kacanlar: Object.fromEntries(kacanlar.map((k, i) => [`k${i}`, { ...k, sira: i }])),
  konular: Object.fromEntries(konular.map((k, i) => [`c${i}`, k])),
  durum: 'tamam',
  surum: 'A',
  onceki: '',
});
const kayit = (ad: string, ek: Partial<KonuKaydi> = {}): KonuKaydi => ({
  ...{ id: konuKimligi({ sinav: 'tyt', ders: 'Matematik', ad }), sinav: 'tyt', ders: 'Matematik', ad, yeniAd: '' },
  ...{ calistim: [], tekrarlar: {}, durum: 'tamam', surum: 'A', onceki: '' },
  ...ek,
});
const topla = (denemeler: Deneme[], analizler: Analiz[], kayitlar: KonuKaydi[] = []) =>
  konulariTopla(denemeler, analizler, kayitlar);
const ozet = (konular: ReturnType<typeof topla>, sinav: 'tyt' | 'ayt' = 'tyt') =>
  karneSatirlari(konular.values(), sinav).map((s) => [s.konu.ad, s.kacan, s.bos, s.sebepler[0]?.sebep ?? null]);

it('karne: son beş denemeye bakar, çok kaybettiren üstte; daha eskide kaçan en sonda', () => {
  const denemeler = [1, 2, 3, 4, 5, 6, 7].map((n) => deneme(n));
  const konular = topla(denemeler, [
    analiz(1, [kacan('Eski konu'), kacan('Eski konu'), kacan('Eski konu')]),
    analiz(2, [kacan('Örnek bir', { sebep: 'yol' })]),
    analiz(3, [kacan('Örnek iki', { sonuc: 'bos', sebep: 'sure' }), kacan('örnek  İKİ', { sebep: 'sure' })]),
    // Kaçan sorusu girilmemiş deneme beşten sayılmaz.
    analiz(4, [], [{ sira: 1, ders: 'Matematik', konu: 'Örnek bir', d: 1, y: 0, b: 0 }]),
    analiz(5, [kacan('Örnek iki', { sebep: 'bilmiyordum' }), kacan('Örnek iki', { sebep: 'bilmiyordum' })]),
    analiz(6, [kacan('Örnek bir')]),
    analiz(7, [kacan('Örnek üç', { ders: 'Fizik' })]),
  ]);
  expect(ozet(konular)).toEqual([
    ['Örnek iki', 4, 1, 'bilmiyordum'],
    ['Örnek bir', 2, 0, 'yol'],
    ['Örnek üç', 1, 0, null],
    ['Eski konu', 0, 0, null],
  ]);
  expect(konuAdlari(konular.values(), 'tyt', 'matematik')).toEqual(['Eski konu', 'Örnek bir', 'Örnek iki']);
});

it('karne: TYT ile AYT ve ayrı dersler karışmaz; branş kendi sınavına girer', () => {
  const konular = topla(
    [deneme(1), deneme(2, 'ayt'), deneme(3, 'tyt-brans')],
    [analiz(1, [kacan('Ortak')]), analiz(2, [kacan('Ortak')]), analiz(3, [kacan('Ortak'), kacan('Ortak', { ders: 'Fizik' })])],
  );
  expect(ozet(konular)).toEqual([['Ortak', 2, 0, null], ['Ortak', 1, 0, null]]);
  expect(ozet(konular, 'ayt')).toEqual([['Ortak', 1, 0, null]]);
});

it('denemesi silinmiş analiz sayılmaz', () => {
  expect(topla([], [analiz(1, [kacan('Örnek')])]).size).toBe(0);
});

it('ad değişince eski adla gelen soru da doğru konuya girer; kaçan soruların yazısı değişmez', () => {
  const kayitlar = [kayit('Yanlış ad', { yeniAd: 'Doğru ad' })];
  const konular = topla([deneme(1), deneme(2)], [analiz(1, [kacan('Yanlış ad')]), analiz(2, [kacan('yanlış ad')])], kayitlar);
  expect(ozet(konular)).toEqual([['Doğru ad', 2, 0, null]]);
  const [konu] = [...konular.values()];
  expect(konu!.kacanlar[0]!.soru.konu).toBe('Yanlış ad');
  expect(konu!.adlar.sort()).toEqual(['doğru ad', 'yanlış ad']);

  // Eski adına dönülünce adlar birbirini göstermez, yalnız görünen ad değişir.
  const geri = adDegisikligi(konu!, 'Yanlış ad', konular, kayitlar);
  expect(geri).toEqual({ degisen: { ad: 'Yanlış ad' }, hedef: null });
  const sonra = topla([deneme(1)], [analiz(1, [kacan('Yanlış ad')])], [
    ...kayitlar,
    kayit('Doğru ad', { ad: 'Yanlış ad' }),
  ]);
  expect(ozet(sonra)).toEqual([['Yanlış ad', 1, 0, null]]);
});

it('var olan ada değiştirmek birleştirmedir; tekrarlar ve çalışılan günler birlikte sayılır', () => {
  const t = (gun: string) => ({ gun, soru: 6, dogru: 6, karma: false });
  const kayitlar = [
    kayit('A konusu', { calistim: ['2027-01-03'], tekrarlar: { b: t('2027-01-09') } }),
    kayit('B konusu', { calistim: ['2027-01-02'], tekrarlar: { a: t('2027-01-05') } }),
  ];
  const veri = [[deneme(1)], [analiz(1, [kacan('A konusu'), kacan('B konusu'), kacan('B konusu')])]] as const;
  const once = topla([...veri[0]], [...veri[1]], kayitlar);
  const a = [...once.values()].find((k) => k.ad === 'A konusu')!;
  const d = adDegisikligi(a, 'b KONUSU', once, kayitlar);
  expect(d.hedef?.ad).toBe('B konusu');
  expect(adDegisikligi(a, 'Yepyeni', once, kayitlar).hedef).toBeNull();

  const sonra = topla([...veri[0]], [...veri[1]], [{ ...kayitlar[0]!, ...d.degisen }, kayitlar[1]!]);
  expect(ozet(sonra)).toEqual([['B konusu', 3, 0, null]]);
  const [b] = [...sonra.values()];
  expect(b!.calistim).toEqual(['2027-01-02', '2027-01-03']);
  expect(b!.tekrarlar.map((x) => x.gun)).toEqual(['2027-01-05', '2027-01-09']);
});

it('iki cihaz ters yönde birleştirirse her cihazda aynı tek konu çıkar; yeniden adlandırılabilir', () => {
  for (const adlar of [['A', 'B'], ['C', 'A', 'B']]) {
    const kayitlar = adlar.map((ad, i) => kayit(ad, { yeniAd: adlar[(i + 1) % adlar.length]! }));
    const disaridan = kayit('D', { yeniAd: adlar[0]! });
    const analizler = [analiz(1, [...adlar, 'D'].map((ad) => kacan(ad)))];
    for (const sira of [[...kayitlar, disaridan], [disaridan, ...kayitlar].reverse()]) {
      const konular = topla([deneme(1)], analizler, sira);
      expect(ozet(konular)).toEqual([['A', adlar.length + 1, 0, null]]);
      const [konu] = [...konular.values()];
      const d = adDegisikligi(konu!, 'Yeni', konular, sira);
      const sonra = topla([deneme(1)], analizler, sira.map((k) => (k.id === konu!.id ? { ...k, ...d.degisen } : k)));
      expect(ozet(sonra)).toEqual([['Yeni', adlar.length + 1, 0, null]]);
    }
  }
});

it('"Denemeden önce oku": yalnız işlem ya da dikkat, en yenisi üstte', () => {
  const konular = topla(
    [deneme(1), deneme(2), deneme(3, 'ayt')],
    [
      analiz(1, [kacan('Örnek', { sebep: 'dikkat', no: 4 }), kacan('Örnek', { sebep: 'yol' })]),
      analiz(2, [kacan('Başka', { sebep: 'dikkat', no: 9 }), kacan('Örnek', { sebep: 'dikkat', no: 2 })]),
      analiz(3, [kacan('Örnek', { sebep: 'dikkat', no: 1 })]),
    ],
  );
  expect(dikkatListesi(konular.values(), 'tyt').map((x) => [x.konu.ad, x.deneme.ad, x.soru.no])).toEqual([
    ['Başka', 'Deneme 2', 9],
    ['Örnek', 'Deneme 2', 2],
    ['Örnek', 'Deneme 1', 4],
  ]);
});

it('konu adı, işin adında sözcük başından aranır', () => {
  expect(adGeciyor('Türev testleri', ['türev'])).toBe(true);
  expect(adGeciyor('Örnek kitap: TÜREV 3', ['türev'])).toBe(true);
  expect(adGeciyor('Kümeler', ['meler'])).toBe(false);
  expect(adGeciyor('Başka iş', ['', 'türev'])).toBe(false);
});

it('en son çalışma: bitmiş işten ya da tekrardan; eski hafta ancak konu geçiyorsa okunur', () => {
  const hafta = (bas: string, bit: string, gun: string, ad: string) =>
    kur(`HAFTA: ${bas} - ${bit}\nGÜN: ${gun}\n1 | Matematik | ${ad} | 30 dk | - | Hedef | Ev`);
  const haftalar = [
    hafta('14.11.2026', '21.11.2026', '17.11.2026', 'Türev eski'),
    hafta('21.11.2026', '28.11.2026', '24.11.2026', 'Türev test'),
    hafta('28.11.2026', '05.12.2026', '01.12.2026', 'Boş iş'),
    ...[5, 12, 19, 26].map((g) => {
      const t = (n: number) => new Date(Date.UTC(2026, 11, g + n)).toISOString().slice(0, 10).split('-').reverse().join('.');
      return hafta(t(0), t(7), t(3), g === 26 ? 'Limit testi' : 'Boş iş');
    }),
  ];
  const konular = topla([deneme(1)], [analiz(1, [kacan('Türev'), kacan('Limit')])]);
  const [turev, limit] = [...konular.values()] as [never, never];
  const okunan = new Map<string, ReturnType<typeof gorevleriKur>>();
  const sor = () => okunacakHaftalar([turev, limit], haftalar, (h) => okunan.get(h.id) ?? null, '2027-01-02');
  const oku = (id: string, bitti: boolean) => {
    const h = haftalar.find((x) => x.id === id)!;
    const ad = Object.values(h.gorevler)[0]!.ad;
    okunan.set(id, gorevleriKur(h, [ilerleme(h, ad, { yapildi: bitti })], []));
  };
  expect(sor()).toHaveLength(4);
  for (const id of sor()) oku(id, true);
  // "Boş iş" haftası okunmaz. Bitmemiş iş bulunursa bir öncekine bakılır.
  expect(sor()).toEqual(['2026-11-21_2026-11-28']);
  oku('2026-11-21_2026-11-28', false);
  expect(sor()).toEqual(['2026-11-14_2026-11-21']);
  oku('2026-11-14_2026-11-21', true);
  expect(sor()).toEqual([]);

  const hepsi = [...okunan.values()].flat();
  expect(sonCalisma(turev, hepsi)).toBe('2026-11-17');
  expect(sonCalisma(limit, hepsi)).toBe('2026-12-29');
  // Dakikası olan iş, son çalışıldığı gündedir.
  const h = haftalar.at(-1)!;
  const id = Object.keys(h.gorevler)[0]!;
  const g = gorevleriKur(h, [ilerleme(h, 'Limit testi', { yapildi: true })], [oturum(`${h.id}/${id}`, '2026-12-31', 20)]);
  expect(sonCalisma(limit, g)).toBe('2026-12-31');
  const kayitli = topla([deneme(1)], [analiz(1, [kacan('Limit')])], [
    kayit('Limit', { tekrarlar: { a: { gun: '2027-01-01', soru: 6, dogru: 3, karma: false } } }),
  ]);
  expect(sonCalisma([...kayitli.values()][0]!, g)).toBe('2027-01-01');
  expect(sonCalisma(limit, [])).toBeNull();
});
