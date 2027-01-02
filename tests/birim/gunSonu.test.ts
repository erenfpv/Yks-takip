import { expect, it } from 'vitest';
import { claudeEki } from '../../src/claudeEki';
import { aksaminHaftasi, bekleyenIsler, kalanIsler, kapanacakGun, type GunKaydi } from '../../src/gunSonu';
import { konuKimligi, type KarneKonusu } from '../../src/karne';
import { gorevBagi, gorevleriKur, type Hafta, type Ilerleme } from '../../src/program';
import type { HaftaKaynagi } from '../../src/skor';
import type { Oturum } from '../../src/sure';
import { ilerleme, kur, oturum } from './yardim';

const hafta = (bas: string, bit: string, gunler: Record<string, string[]>) =>
  kur(
    [
      `HAFTA: ${bas}.2027 - ${bit}.2027`,
      ...Object.entries(gunler).map(([gun, isler]) =>
        [`GÜN: ${gun}.2027`, ...isler.map((ad, i) => `${i + 1} | Fizik | ${ad} | 30 dk | - | Hedef | Ev`)].join('\n'),
      ),
    ].join('\n'),
  );
const kaynak = (h: Hafta, kayitlar: Ilerleme[] = [], bagsiz: Oturum[] = []): HaftaKaynagi => ({
  hafta: h,
  gorevler: gorevleriKur(h, kayitlar, []),
  bagsiz,
  obur: [],
});
const gunKaydi = (gun: string, birakilan: string[]): GunKaydi => ({
  ...{ id: gun, gun, kapandi: false, soruKapandi: false, birakilan, durum: 'tamam', surum: 'A', onceki: '' },
});

it('günü kapat: 20.00’den sonra bugün, 04.00’e kadar dün; biten ve bırakılan sayılmaz', () => {
  const gun = (saat: number) => kapanacakGun('2027-01-04', saat);
  expect([19, 20, 23, 0, 3, 4].map(gun)).toEqual([null, '2027-01-04', '2027-01-04', '2027-01-03', '2027-01-03', null]);
  const h = hafta('02.01', '09.01', { '04.01': ['A', 'B', 'C'], '05.01': ['D'] });
  const { gorevler } = kaynak(h, [ilerleme(h, 'A', { yapildi: true })]);
  const b = gorevler.find((g) => g.ad === 'B')!;
  expect(kalanIsler(gorevler, '2027-01-04', null).map((g) => g.ad)).toEqual(['B', 'C']);
  expect(kalanIsler(gorevler, '2027-01-04', gunKaydi('2027-01-04', [gorevBagi(b)])).map((g) => g.ad)).toEqual(['C']);
  // Ortak Cumartesi'nin akşamı yeni haftanındır; yeni hafta yoksa eskisinin.
  const sonraki = hafta('09.01', '16.01', { '09.01': ['E'] });
  expect(aksaminHaftasi([h, sonraki], '2027-01-09')!.id).toBe(sonraki.id);
  expect(aksaminHaftasi([h], '2027-01-09')!.id).toBe(h.id);
});

const sor = (kaynaklar: HaftaKaynagi[], bugun: string, gunler: GunKaydi[] = [], okunan = kaynaklar) => {
  const s = bekleyenIsler(
    kaynaklar.map((k) => k.hafta),
    (h) => okunan.find((k) => k.hafta.id === h.id) ?? null,
    gunler,
    bugun,
  );
  return s.okunacak.length > 0 ? s.okunacak : s.isler.map((g) => g.ad);
};

it('hangi üçü: programlı son iki ya da daha çok gün boş geçtiyse, o günlerin işleri', () => {
  const h = hafta('02.01', '09.01', { '03.01': ['A'], '04.01': ['B', 'C'], '06.01': ['D'], '07.01': ['E'] });
  expect(sor([kaynak(h)], '2027-01-07')).toEqual(['A', 'B', 'C', 'D']);
  // Programsız gün sayılmaz; tek boş gün yetmez.
  expect(sor([kaynak(h)], '2027-01-04')).toEqual([]);
  expect(sor([kaynak(h)], '2027-01-05')).toEqual(['A', 'B', 'C']);
  // İş yapılan güne gelince durulur.
  const b = ilerleme(h, 'B', { yapildi: true });
  expect(sor([kaynak(h, [b])], '2027-01-07')).toEqual([]);
  expect(sor([kaynak(h, [b])], '2027-01-08')).toEqual(['D', 'E']);
  // Göreve bağlı olmayan kronometre de çalışmadır.
  const { gorev: _, ...bagsiz } = oturum('', '2027-01-06', 20);
  expect(sor([kaynak(h, [], [bagsiz])], '2027-01-07')).toEqual([]);
  // Bırakılan iş yeniden sorulmaz.
  const e = gorevleriKur(h, [], []).find((g) => g.ad === 'E')!;
  expect(sor([kaynak(h)], '2027-01-08', [gunKaydi('2027-01-07', [gorevBagi(e)])])).toEqual(['A', 'B', 'C', 'D']);
});

it('hangi üçü: önceki hafta yalnız gerekirse okunur, iki haftadan geriye bakılmaz', () => {
  const eski = kur('HAFTA: 26.12.2026 - 02.01.2027\nGÜN: 31.12.2026\n1 | Fizik | X | 30 dk | - | Hedef | Ev');
  const h = hafta('02.01', '09.01', { '03.01': ['A'], '04.01': ['B'] });
  const k = [kaynak(eski), kaynak(h)];
  expect(sor(k, '2027-01-05')).toEqual(['X', 'A', 'B']);
  expect(sor(k, '2027-01-05', [], [k[1]!])).toEqual([eski.id]);
  const a = kaynak(h, [ilerleme(h, 'A', { yapildi: true })]);
  expect(sor([k[0]!, a], '2027-01-05', [], [a])).toEqual([]);
  // X, 15 Ocak'ta on beş gün önce kalır.
  expect(sor(k, '2027-01-15')).toEqual(['A', 'B']);
});

it('Claude metninin sonu: tempo, konular ve tekrarlar; verisi olmayan bölüm yazılmaz', () => {
  const konu = (ad: string, kacan: number, bos: number): KarneKonusu => {
    const yer = { sinav: 'tyt' as const, ders: 'Fizik', ad };
    const deneme = {
      ...{ id: 'd', tur: 'tyt' as const, tarih: '2027-01-20', ad: 'D', sure: null, not: '', sonuclar: {} },
      ...{ durum: 'tamam' as const, surum: 'A', onceki: '' },
    };
    const kacanlar = Array.from({ length: kacan }, (_, i) => ({
      deneme,
      soru: {
        ...{ sira: i, ders: 'Fizik', no: null, konu: ad, not: '' },
        sonuc: i < bos ? ('bos' as const) : ('yanlis' as const),
        sebep: i === 0 ? ('bilmiyordum' as const) : ('yol' as const),
      },
    }));
    return { ...yer, id: konuKimligi(yer), adlar: [], kacanlar, cikanlar: [], calistim: [], tekrarlar: [], kayit: null };
  };
  const konular = new Map(
    [konu('A konusu', 3, 1), ...['B', 'C', 'D', 'E', 'F'].map((x) => konu(x, 1, 0))].map((k) => [k.id, k]),
  );
  const d = (gelis: string | null) => ({ onceCalis: false, gelis, karma: false, oturdu: false });
  const [a, b, c] = [...konular.keys()];
  const durumlar = new Map([[a!, d('2027-01-25')], [b!, d('2027-01-10')], [c!, d('2027-02-20')]]);
  const haftalar = [hafta('02.01', '09.01', { '05.01': ['A'] }), hafta('09.01', '16.01', { '12.01': ['B'] })];
  const kaynaklar = haftalar.map((h, i) => {
    const { gorev: _, ...o } = oturum('', i === 0 ? '2027-01-05' : '2027-01-12', 60 + i * 30);
    return kaynak(h, [], [o]);
  });
  expect(claudeEki(kaynaklar, konular, durumlar, 'sayisal', '2027-01-20')).toBe(`
GERÇEK TEMPO (son haftaların ortalaması)
Salı: planlanan 30 dk, çalışılan 1 sa 15 dk

EN ÇOK KAYBETTİREN KONULAR (son beş deneme)
TYT Fizik | A konusu | 3 soru kaçtı, 1’i boş | Yolunu kuramadım 2, Bilmiyordum 1
TYT Fizik | B | 1 soru kaçtı | Bilmiyordum 1
TYT Fizik | C | 1 soru kaçtı | Bilmiyordum 1
TYT Fizik | D | 1 soru kaçtı | Bilmiyordum 1
TYT Fizik | E | 1 soru kaçtı | Bilmiyordum 1

ÖNÜMÜZDEKİ HAFTA GELECEK TEKRARLAR
TYT Fizik | B
TYT Fizik | A konusu

Yeni haftayı yazarken günlük süreleri bu ortalamaların çok üstüne çıkarma.`);
  expect(claudeEki(kaynaklar.slice(0, 1), new Map(), new Map(), 'sayisal', '2027-01-20')).toBe('');
});
