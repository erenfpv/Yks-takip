import type { Analiz, Sebep } from './analiz';
import {
  adAnahtari,
  sinavAdi,
  sinavi,
  soruSayisi,
  tariheGore,
  type Deneme,
  type Sinav,
  type Sonuc,
} from './deneme';
import type { Alan } from './dersler';
import { iyelikli } from './ek';
import { karneSatirlari, konuKimligi, type KarneKonusu } from './karne';
import { DERS_SINIRI, gorevAdi, gunFarki, tarihEkle } from './program';
import { SINAV_GUNU } from './sinav';

/** Tekrar kuyruğu. Hiçbir şey saklanmaz: denemelerden, "Çalıştım" günlerinden ve biten tekrarlardan hesaplanır. */

/** Günde en çok iki tekrar: 2 × 12 dk, 25 dakikayı aşmaz. */
export const GUNLUK_TEKRAR = 2;
export const TEK = { soru: 6, dk: 12 };
/** Konu başına soru, setin toplam dakikası. */
export const KARMA = { konu: 3, soru: 4, dk: 18 };

const ARALIKLAR = [2, 7, 21];
const OTURMA = 3;

/** Tekrardan sonraki bekleme. Üç aralıktan sonra sınava kalan günün %15'i, en az 5 gün. */
function aralik(basamak: number, gun: string, sinav: Sinav): number {
  return ARALIKLAR[basamak] ?? Math.max(5, Math.round(gunFarki(gun, SINAV_GUNU[sinav]) * 0.15));
}

export interface KonuDurumu {
  /** Karnede "Önce çalış" yazar; "Çalıştım" denince kalkar. */
  onceCalis: boolean;
  /** Sıradaki tekrarın günü. Geçmişse tekrar bugün de gelir. */
  gelis: string | null;
  /** "Süre yetmedi": karma sete girer. */
  karma: boolean;
  oturdu: boolean;
}

const ONCELIK: Sebep[] = ['bilmiyordum', 'yol', 'sure'];

/** Sonucu konunun dersini kapsayan deneme dersleri; soldaki varsa sağdakine bakılmaz. */
const KAPSAYAN: Record<string, string[][]> = {
  türkçe: [['turkce']],
  paragraf: [['turkce']],
  matematik: [['matematik'], ['temel-matematik']],
  geometri: [['geometri'], ['matematik']],
  fen: [['fen']],
  fizik: [['fizik'], ['fen']],
  kimya: [['kimya'], ['fen']],
  biyoloji: [['biyoloji'], ['fen']],
  sosyal: [['sosyal']],
  tarih: [['sosyal', 'edebiyat-sosyal1', 'sosyal2']],
  coğrafya: [['sosyal', 'edebiyat-sosyal1', 'sosyal2']],
  felsefe: [['sosyal', 'sosyal2']],
  'felsefe grubu': [['sosyal2']],
  'din kültürü': [['sosyal', 'sosyal2']],
  edebiyat: [['edebiyat-sosyal1']],
  'edebiyat-sosyal 1': [['edebiyat-sosyal1']],
  'sosyal 2': [['sosyal2']],
  'yabancı dil': [['yabanci-dil']],
};

/** Denemede bu dersten alınan sonuçlar; ders denemede yoksa boş. */
function dersinSonuclari(d: Deneme, ders: string): Sonuc[] {
  for (const idler of KAPSAYAN[adAnahtari(ders)] ?? []) {
    const sonuclar = idler.flatMap((id) => d.sonuclar[id] ?? []);
    if (sonuclar.length > 0) return sonuclar;
  }
  return [];
}

type Olay =
  | { gun: string; sira: 0; tekrar: KarneKonusu['tekrarlar'][number] }
  | { gun: string; sira: 1; deneme: Deneme }
  | { gun: string; sira: 2 };

/**
 * Bütün konuların durumu. Aynı gün içinde önce tekrar, sonra deneme, en son "Çalıştım" sayılır.
 * `bugun`den sonrasına bakılmaz.
 */
export function konuDurumlari(konular: Iterable<KarneKonusu>, denemeler: Deneme[], bugun: string): Map<string, KonuDurumu> {
  const liste = [...konular];
  /** Denemede analizi yazılmış dersler. */
  const yazilan = new Map<string, Set<string>>();
  for (const k of liste) {
    for (const { deneme } of [...k.kacanlar, ...k.cikanlar]) {
      if (!yazilan.has(deneme.id)) yazilan.set(deneme.id, new Set());
      yazilan.get(deneme.id)!.add(adAnahtari(k.ders));
    }
  }
  const olanlar = denemeler.filter((d) => d.tarih <= bugun).sort(tariheGore);
  return new Map(liste.map((k) => [k.id, konuDurumu(k, olanlar, yazilan, bugun)]));
}

function konuDurumu(k: KarneKonusu, denemeler: Deneme[], yazilan: Map<string, Set<string>>, bugun: string): KonuDurumu {
  const d: KonuDurumu = { onceCalis: false, gelis: null, karma: false, oturdu: false };
  let kuyrukta = false;
  /** Daha tekrarla kapanmamış en ağır sebep. */
  let acik: Sebep | null = null;
  let basamak = 0;
  let ustuste = 0;
  /** Üç tekrar iyi geçti; konunun oturup oturmadığını sonraki deneme söyler. */
  let sinanacak = false;

  const ders = adAnahtari(k.ders);
  const olaylar: Olay[] = [
    ...k.tekrarlar.map((tekrar) => ({ gun: tekrar.gun, sira: 0 as const, tekrar })),
    ...denemeler.filter((x) => sinavi(x.tur) === k.sinav).map((deneme) => ({ gun: deneme.tarih, sira: 1 as const, deneme })),
    ...k.calistim.map((gun) => ({ gun, sira: 2 as const })),
  ];
  olaylar.sort((a, b) => a.gun.localeCompare(b.gun) || a.sira - b.sira);

  for (const o of olaylar) {
    if (o.gun > bugun) break;
    if (o.sira === 0) {
      if (!kuyrukta) continue;
      const { dogru, soru } = o.tekrar;
      const iyi = dogru * 100 >= soru * 80;
      const kotu = dogru * 100 < soru * 50;
      basamak = iyi ? Math.min(basamak + 1, ARALIKLAR.length) : kotu ? 0 : basamak;
      ustuste = iyi ? ustuste + 1 : 0;
      sinanacak = ustuste >= OTURMA;
      acik = null;
      d.karma = false;
      d.onceCalis = kotu;
      d.gelis = tarihEkle(o.gun, aralik(basamak, o.gun, k.sinav));
    } else if (o.sira === 1) {
      const kacanlar = k.kacanlar.filter((x) => x.deneme.id === o.deneme.id).map((x) => x.soru.sebep);
      const kacti =
        kacanlar.length > 0 || k.cikanlar.some((x) => x.deneme.id === o.deneme.id && x.konu.y + x.konu.b > 0);
      if (!kacti) {
        const sonuclar = dersinSonuclari(o.deneme, k.ders);
        const ilgili =
          yazilan.get(o.deneme.id)?.has(ders) || (sonuclar.length > 0 && sonuclar.every((s) => s.y + s.b === 0));
        if (sinanacak && ilgili) {
          Object.assign(d, { oturdu: true, onceCalis: false, gelis: null, karma: false });
          kuyrukta = false;
        }
        if (ilgili) sinanacak = false;
        continue;
      }
      sinanacak = false;
      d.oturdu = false;
      const yeni = ONCELIK.find((s) => kacanlar.includes(s));
      // Yalnız dikkatten ya da sebebi yazılmadan kaçtıysa kuyruk değişmez.
      if (!yeni) continue;
      const sebep: Sebep = ONCELIK.find((s) => s === acik || s === yeni)!;
      kuyrukta = true;
      acik = sebep;
      basamak = 0;
      ustuste = 0;
      d.onceCalis = sebep === 'bilmiyordum';
      d.karma = sebep === 'sure';
      const ikiGunSonra = tarihEkle(o.gun, ARALIKLAR[0]!);
      if (sebep === 'bilmiyordum') d.gelis = null;
      // Zaten bekleyen tekrar yeni deneme yüzünden ertelenmez.
      if (sebep === 'yol' && (!d.gelis || d.gelis > ikiGunSonra)) d.gelis = ikiGunSonra;
    } else if (d.onceCalis) {
      d.onceCalis = false;
      if (acik === 'bilmiyordum') acik = null;
      d.gelis ??= tarihEkle(o.gun, ARALIKLAR[0]!);
    }
  }
  return d;
}

// ---- Bugünün tekrarı ----

/** Bir konunun tekrarı ya da üç konunun karma seti. */
export interface TekrarOnerisi {
  konular: KarneKonusu[];
  karma: boolean;
}

/** Çok kaybettiren önce; eşitse çoktan beri bekleyen. */
function kayipSirasi(konular: KarneKonusu[], durumlar: Map<string, KonuDurumu>) {
  const kayip = new Map(
    (['tyt', 'ayt'] as const).flatMap((s) => karneSatirlari(konular, s).map((x) => [x.konu.id, x.kacan] as const)),
  );
  const gelis = (k: KarneKonusu) => durumlar.get(k.id)?.gelis ?? '9';
  return {
    kayip: (k: KarneKonusu) => kayip.get(k.id) ?? 0,
    sirala: (a: KarneKonusu, b: KarneKonusu) =>
      (kayip.get(b.id) ?? 0) - (kayip.get(a.id) ?? 0) ||
      gelis(a).localeCompare(gelis(b)) ||
      a.ad.localeCompare(b.ad, 'tr') ||
      a.id.localeCompare(b.id),
  };
}

/** Karma set çıkabilecek dersler: aynı sınavın aynı dersinden en az üç konu. */
function karmaOlanlar(konular: KarneKonusu[]): KarneKonusu[][] {
  const dersler = new Map<string, KarneKonusu[]>();
  for (const k of konular) {
    const ders = `${k.sinav}|${adAnahtari(k.ders)}`;
    dersler.set(ders, [...(dersler.get(ders) ?? []), k]);
  }
  return [...dersler.values()].filter((l) => l.length >= KARMA.konu);
}

/**
 * Bugün önerilecek tekrarlar. `isler`: bugün başlatılmış ya da bitirilmiş tekrarların konuları; onlar da
 * günün payından sayılır. Yetişmeyen, hiçbir yere yazılmadan yarına kalır.
 */
export function bugununTekrarlari(
  konular: Iterable<KarneKonusu>,
  durumlar: Map<string, KonuDurumu>,
  bugun: string,
  isler: TekrarOnerisi[] = [],
): TekrarOnerisi[] {
  const hepsi = [...konular];
  const bugunku = hepsi.flatMap((k) => k.tekrarlar.filter((t) => t.gun === bugun).map((t) => ({ id: k.id, karma: t.karma })));
  if (isler.some((t) => t.karma) || bugunku.some((t) => t.karma)) return [];
  const yapilan = new Set([...bugunku.map((t) => t.id), ...isler.flatMap((t) => t.konular.map((k) => k.id))]);

  const { kayip, sirala } = kayipSirasi(hepsi, durumlar);
  const acik = hepsi.filter((k) => bugun < SINAV_GUNU[k.sinav] && !yapilan.has(k.id)).sort(sirala);
  const geldi = (k: KarneKonusu) => {
    const { gelis } = durumlar.get(k.id)!;
    return gelis !== null && gelis <= bugun;
  };
  if (yapilan.size === 0) {
    const setler = karmaOlanlar(acik.filter((x) => geldi(x) || durumlar.get(x.id)!.karma)).map((l) => l.slice(0, KARMA.konu));
    const toplam = (l: KarneKonusu[]) => l.reduce((t, k) => t + kayip(k), 0);
    const set = setler.reduce<KarneKonusu[] | null>((en, l) => (!en || toplam(l) > toplam(en) ? l : en), null);
    if (set) return [{ konular: set, karma: true }];
  }
  return acik
    .filter(geldi)
    .slice(0, Math.max(0, GUNLUK_TEKRAR - yapilan.size))
    .map((k) => ({ konular: [k], karma: false }));
}

/** Önümüzdeki yedi günde gelecek tekrarlar, gelme sırasıyla; yedi günün payı kadar. */
export function gelecekTekrarlar(
  konular: Iterable<KarneKonusu>,
  durumlar: Map<string, KonuDurumu>,
  bugun: string,
): KarneKonusu[] {
  const hepsi = [...konular];
  const { sirala } = kayipSirasi(hepsi, durumlar);
  const son = tarihEkle(bugun, 7);
  /** Günü geçmiş olanlar bugün gelmiş sayılır. */
  const gunu = (k: KarneKonusu) => {
    const g = durumlar.get(k.id)?.gelis;
    return g ? (g < bugun ? bugun : g) : null;
  };
  // "Süre yetmedi" olan, aynı dersten üçüncü konunun da hazır olduğu gün karma sette gelir.
  const hazir = (k: KarneKonusu) => (durumlar.get(k.id)?.karma ? bugun : gunu(k));
  const karmaGunu = new Map<KarneKonusu, string>();
  for (const l of karmaOlanlar(hepsi.filter((k) => bugun < SINAV_GUNU[k.sinav] && hazir(k) !== null))) {
    const ucuncu = l.map((k) => hazir(k)!).sort()[KARMA.konu - 1]!;
    for (const k of l) if (durumlar.get(k.id)!.karma) karmaGunu.set(k, ucuncu);
  }
  const gelis = (k: KarneKonusu) => [gunu(k), karmaGunu.get(k)].filter((g) => !!g).sort()[0] ?? null;
  return hepsi
    .filter((k) => gelis(k) !== null && gelis(k)! <= son && gelis(k)! < SINAV_GUNU[k.sinav])
    .sort((a, b) => gelis(a)!.localeCompare(gelis(b)!) || sirala(a, b))
    .slice(0, 7 * GUNLUK_TEKRAR);
}

// ---- Tekrarın Ekstra işi ----

const ON_EK = 'tekrar-';

/** Konu kimliğinin işin kimliğinde duran kısa kodu. */
export function kisaKod(id: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < id.length; i++) {
    const c = id.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Aynı tekrar iki cihazda başlatılırsa iki iş açılmasın diye kimlik, gün ve konulardan oluşur. */
export const tekrarKimligi = (gun: string, konular: KarneKonusu[]): string =>
  `${ON_EK}${gun}-${konular.map((k) => kisaKod(k.id)).sort().join('-')}`;

export const tekrarIsiMi = (g: { id: string }): boolean => g.id.startsWith(ON_EK);

/** Kısa koddan konuya. Başlatıldıktan sonra adı değişen ya da birleştirilen konu da bulunur. */
export function kodlariTopla(konular: Iterable<KarneKonusu>): Map<string, KarneKonusu> {
  const kodlar = new Map<string, KarneKonusu>();
  for (const k of konular) {
    for (const ad of k.adlar) kodlar.set(kisaKod(konuKimligi({ ...k, ad })), k);
    kodlar.set(kisaKod(k.id), k);
  }
  return kodlar;
}

/** İşin konuları; tekrar işi değilse ya da konuları artık yoksa null. */
export function isinTekrari(g: { id: string }, kodlar: Map<string, KarneKonusu>): TekrarOnerisi | null {
  if (!tekrarIsiMi(g)) return null;
  const parcalar = g.id.slice(ON_EK.length + 11).split('-');
  const konular = [...new Set(parcalar.flatMap((p) => kodlar.get(p) ?? []))];
  return konular.length > 0 ? { konular, karma: parcalar.length > 1 } : null;
}

/** "Örnek konu" · "Karma set: 4 A konusu, 4 B konusu, 4 C konusu" */
export const tekrarAdi = (t: TekrarOnerisi): string =>
  t.karma ? `Karma set: ${t.konular.map((k) => `${KARMA.soru} ${k.ad}`).join(', ')}` : t.konular[0]!.ad;
export const tekrarSorusu = (t: TekrarOnerisi): number => (t.karma ? KARMA.soru * t.konular.length : TEK.soru);
export const tekrarDakikasi = (t: TekrarOnerisi): number => (t.karma ? KARMA.dk : TEK.dk);

/** Programdaki ders adı: "TYT Matematik". */
export const konununDersi = (k: KarneKonusu, alan: Alan): string =>
  `${sinavAdi(k.sinav, alan)} ${k.ders}`.slice(0, DERS_SINIRI);

/** Güne yazılacak Ekstra iş. */
export function tekrarIsi(t: TekrarOnerisi, gun: string, alan: Alan) {
  return {
    ...{ id: tekrarKimligi(gun, t.konular), gun, ders: konununDersi(t.konular[0]!, alan) },
    ad: gorevAdi(t.karma ? tekrarAdi(t) : `Tekrar: ${tekrarAdi(t)}`),
    ...{ tahmini: tekrarDakikasi(t), hedefSoru: tekrarSorusu(t) },
  };
}

// ---- Tuttu mu? ----

const AZ_SORU = 5;

/** Denemeden önce kapatılan konulardan kaçı çıktı, kaçı tuttu? Yazı; çıkan konular girilmemişse o da yazar. */
export function tuttuMu(konular: Iterable<KarneKonusu>, deneme: Deneme, analiz: Analiz | null): string {
  if (!analiz || Object.keys(analiz.konular).length === 0) {
    return 'Bu denemenin çıkan konuları girilmediği için ölçülemedi.';
  }
  const kapatilan = [...konular].filter(
    (k) =>
      k.sinav === sinavi(deneme.tur) &&
      k.tekrarlar.some((t) => t.gun < deneme.tarih && t.dogru * 100 >= t.soru * 80) &&
      // Branş denemesinde yalnız o dersin konuları sayılır.
      (dersinSonuclari(deneme, k.ders).length > 0 || k.cikanlar.some((c) => c.deneme.id === deneme.id)),
  );
  const n = kapatilan.length;
  if (n === 0) return 'Bu denemeden önce kapattığın konu yok.';
  const cikan = kapatilan
    .map((k) => ({
      cikan: k.cikanlar.filter((c) => c.deneme.id === deneme.id).map((c) => c.konu),
      kacti: k.kacanlar.some((c) => c.deneme.id === deneme.id),
    }))
    .filter((k) => k.cikan.length > 0);
  const tutan = cikan.filter((k) => !k.kacti && k.cikan.every((c) => c.y + c.b === 0)).length;
  const sonuc =
    n === 1
      ? `1 konu ${cikan.length === 0 ? 'çıkmadı' : tutan === 1 ? 'çıktı ve tuttu' : 'çıktı ama tutmadı'}`
      : `${n} konudan ${
          cikan.length === 0
            ? 'hiçbiri çıkmadı'
            : `${iyelikli(cikan.length)} çıktı, ${tutan === 0 ? 'hiçbiri tutmadı' : `${iyelikli(tutan)} tuttu`}`
        }`;
  const soru = cikan.flatMap((k) => k.cikan).reduce((t, c) => t + soruSayisi(c), 0);
  return `Bu denemeden önce kapattığın ${sonuc}.${soru < AZ_SORU ? ' Soru az, kesin konuşmak için erken.' : ''}`;
}
