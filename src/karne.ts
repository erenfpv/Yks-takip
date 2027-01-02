import type { Analiz, KacanSoru, CikanKonu, Sebep } from './analiz';
import { SEBEPLER } from './analiz';
import { adAnahtari, sinavi, tariheGore, type Deneme, type Sinav } from './deneme';
import type { Gorev, Hafta } from './program';

/** Bitmiş bir tekrarın sonucu. */
export interface Tekrar {
  /** YYYY-AA-GG */
  gun: string;
  soru: number;
  dogru: number;
  karma: boolean;
}

/** Konunun adı, "Çalıştım" günleri ve tekrarları. Durumu saklanmaz, hesaplanır. */
export interface KonuKaydi {
  id: string;
  sinav: Sinav;
  ders: string;
  ad: string;
  /** Doluysa konu bu adla sayılır: adı değiştirilmiş ya da başka konuyla birleştirilmiştir. */
  yeniAd: string;
  calistim: string[];
  tekrarlar: Record<string, Tekrar>;
  durum: 'tamam' | 'siliniyor';
  surum: string;
  onceki: string;
}

export interface KonuYeri {
  sinav: Sinav;
  ders: string;
  ad: string;
}

/** Aynı sınavın aynı dersinde adı aynı olan konu tek konudur. */
export const konuKimligi = (k: KonuYeri): string =>
  encodeURIComponent([k.sinav, adAnahtari(k.ders), adAnahtari(k.ad)].join('|'));

/**
 * Konunun ad değişiklikleri izlenince varılan kimlik. İki cihaz aynı konuları ters yönde birleştirdiyse
 * adlar birbirini gösterir: her cihaz aynı konuyu, kimliği alfabede önce geleni seçer.
 */
export function kimligiBul(
  k: KonuYeri,
  kayitlar: Map<string, KonuKaydi>,
  /** Kaydın kendi kimliği; görünen adı sonradan değişmiş olabilir. */
  ilk = konuKimligi(k),
): string {
  const yol: string[] = [];
  for (let id = ilk; ; ) {
    const donus = yol.indexOf(id);
    if (donus >= 0) return yol.slice(donus).sort()[0]!;
    yol.push(id);
    const yeniAd = kayitlar.get(id)?.yeniAd;
    if (!yeniAd) return id;
    id = konuKimligi({ ...k, ad: yeniAd });
  }
}

export interface KarneKonusu extends KonuYeri {
  id: string;
  /** Konunun bütün adları, `adAnahtari` ile. */
  adlar: string[];
  /** Eskiden yeniye. */
  kacanlar: { deneme: Deneme; soru: KacanSoru }[];
  cikanlar: { deneme: Deneme; konu: CikanKonu }[];
  calistim: string[];
  tekrarlar: Tekrar[];
  /** Değişikliğin yazılacağı belge; daha açılmadıysa null. */
  kayit: KonuKaydi | null;
}

/** Bütün konular; kimliğinden. Adı değişen ve birleştirilen konular tek konudur. */
export function konulariTopla(
  denemeler: Deneme[],
  analizler: Analiz[],
  kayitListesi: KonuKaydi[],
): Map<string, KarneKonusu> {
  const kayitlar = new Map(kayitListesi.map((k) => [k.id, k]));
  const konular = new Map<string, KarneKonusu>();
  const adlari = new Map<string, Set<string>>();
  const bul = (k: KonuYeri, ilk?: string): KarneKonusu => {
    const id = kimligiBul(k, kayitlar, ilk);
    let konu = konular.get(id);
    if (!konu) {
      const kayit = kayitlar.get(id) ?? null;
      const { sinav, ders } = k;
      konu = { id, sinav, ders, ad: kayit?.ad ?? '', adlar: [], kacanlar: [], cikanlar: [], calistim: [], tekrarlar: [], kayit };
      konular.set(id, konu);
      adlari.set(id, new Set());
    }
    adlari.get(id)!.add(adAnahtari(k.ad));
    return konu;
  };

  const analizi = new Map(analizler.map((a) => [a.id, a]));
  for (const deneme of [...denemeler].sort(tariheGore)) {
    const a = analizi.get(deneme.id);
    if (!a) continue;
    const sinav = sinavi(deneme.tur);
    const sirala = <T extends { sira: number }>(m: Record<string, T>) => Object.values(m).sort((x, y) => x.sira - y.sira);
    for (const soru of sirala(a.kacanlar)) bul({ sinav, ders: soru.ders, ad: soru.konu }).kacanlar.push({ deneme, soru });
    for (const konu of sirala(a.konular)) bul({ sinav, ders: konu.ders, ad: konu.konu }).cikanlar.push({ deneme, konu });
  }
  const tekrarlar = new Map<string, [string, Tekrar][]>();
  for (const k of [...kayitListesi].sort((a, b) => a.id.localeCompare(b.id))) {
    const konu = bul(k, k.id);
    konu.calistim.push(...k.calistim);
    tekrarlar.set(konu.id, [...(tekrarlar.get(konu.id) ?? []), ...Object.entries(k.tekrarlar)]);
    if (k.yeniAd) adlari.get(konu.id)!.add(adAnahtari(k.yeniAd));
  }
  for (const konu of konular.values()) {
    konu.calistim.sort();
    konu.tekrarlar = (tekrarlar.get(konu.id) ?? [])
      .sort(([a, x], [b, y]) => x.gun.localeCompare(y.gun) || a.localeCompare(b))
      .map(([, t]) => t);
    konu.ad ||= yazilanAd(konu, kayitListesi);
    konu.adlar = [...adlari.get(konu.id)!.add(adAnahtari(konu.ad))];
  }
  return konular;
}

/** Kaydı olmayan konunun adı: en son yazıldığı gibi; hiç yazılmadıysa ona verilen yeni ad. */
function yazilanAd(konu: KarneKonusu, kayitlar: KonuKaydi[]): string {
  const yazilanlar = [
    ...konu.kacanlar.map(({ deneme, soru }) => ({ deneme, ad: soru.konu })),
    ...konu.cikanlar.map(({ deneme, konu: c }) => ({ deneme, ad: c.konu })),
  ]
    .filter(({ ad }) => konuKimligi({ ...konu, ad }) === konu.id)
    .sort((a, b) => tariheGore(a.deneme, b.deneme));
  const verilen = kayitlar
    .map((k) => k.yeniAd)
    .filter((ad) => ad && konuKimligi({ ...konu, ad }) === konu.id)
    .sort();
  return yazilanlar.at(-1)?.ad ?? verilen[0] ?? konu.kacanlar.at(-1)?.soru.konu ?? '';
}

/** Kayıtlı konu adları, derse göre. */
export function konuAdlari(konular: Iterable<KarneKonusu>, sinav: Sinav, ders: string): string[] {
  return [...konular]
    .filter((k) => k.sinav === sinav && adAnahtari(k.ders) === adAnahtari(ders))
    .map((k) => k.ad)
    .sort((a, b) => a.localeCompare(b, 'tr'));
}

// ---- Ad değiştirme ----

/** Konunun belgesi; yoksa açılacak hali. */
export function konuVerisi(k: KarneKonusu): Omit<KonuKaydi, 'durum' | 'surum' | 'onceki'> {
  const { id, sinav, ders, ad, kayit } = k;
  return {
    ...{ id, sinav, ders, ad: kayit?.ad ?? ad, yeniAd: kayit?.yeniAd ?? '' },
    ...{ calistim: kayit?.calistim ?? [], tekrarlar: kayit?.tekrarlar ?? {} },
  };
}

/**
 * Yeni ad zaten bu konuya varıyorsa (yalnız harfi değişti ya da eski adına dönülüyor) görünen ad değişir;
 * yoksa konu o adla sayılır. `hedef`: o adla bulunan başka konu; birleştirmeden önce sorulur.
 */
export function adDegisikligi(
  k: KarneKonusu,
  yeniAd: string,
  konular: Map<string, KarneKonusu>,
  kayitListesi: KonuKaydi[],
): { degisen: Partial<KonuKaydi>; hedef: KarneKonusu | null } {
  const id = kimligiBul({ ...k, ad: yeniAd }, new Map(kayitListesi.map((x) => [x.id, x])));
  return id === k.id ? { degisen: { ad: yeniAd }, hedef: null } : { degisen: { yeniAd }, hedef: konular.get(id) ?? null };
}

// ---- Karne ----

export const KARNE_DENEMESI = 5;
export const ILK_GORUNEN = 10;

export interface KarneSatiri {
  konu: KarneKonusu;
  /** Son beş denemede kaçan soru; konu yalnızca daha eskilerde kaçtıysa 0. */
  kacan: number;
  bos: number;
  /** Yazılmış sebepler ve kaç kez yazıldıkları, çoktan aza. */
  sebepler: { sebep: Sebep; sayi: number }[];
}

/** Kaçan sorusu girilmiş son beş denemede kaybettirdiği soruya göre. */
export function karneSatirlari(konular: Iterable<KarneKonusu>, sinav: Sinav): KarneSatiri[] {
  const buSinav = [...konular].filter((k) => k.sinav === sinav && k.kacanlar.length > 0);
  const denemeler = new Map(buSinav.flatMap((k) => k.kacanlar.map(({ deneme }) => [deneme.id, deneme] as const)));
  const sonlar = new Set([...denemeler.values()].sort(tariheGore).slice(-KARNE_DENEMESI).map((d) => d.id));
  const sonKacis = (s: KarneSatiri) => s.konu.kacanlar.at(-1)!.deneme.tarih;
  return buSinav
    .map((konu): KarneSatiri => {
      const sorular = konu.kacanlar.filter(({ deneme }) => sonlar.has(deneme.id)).map(({ soru }) => soru);
      // Sayıları eşitse listede önce gelen.
      const sebepler = SEBEPLER.map(({ id }) => ({ sebep: id, sayi: sorular.filter((x) => x.sebep === id).length }))
        .filter(({ sayi }) => sayi > 0)
        .sort((a, b) => b.sayi - a.sayi);
      return { konu, kacan: sorular.length, bos: sorular.filter((x) => x.sonuc === 'bos').length, sebepler };
    })
    .sort(
      (a, b) =>
        b.kacan - a.kacan || sonKacis(b).localeCompare(sonKacis(a)) || a.konu.ad.localeCompare(b.konu.ad, 'tr'),
    );
}

/** Sebebi "İşlem ya da dikkat" olan sorular, yeniden eskiye. */
export function dikkatListesi(konular: Iterable<KarneKonusu>, sinav: Sinav) {
  return [...konular]
    .filter((k) => k.sinav === sinav)
    .flatMap((konu) => konu.kacanlar.filter(({ soru }) => soru.sebep === 'dikkat').map((k) => ({ ...k, konu })))
    .sort((a, b) => tariheGore(b.deneme, a.deneme) || a.soru.sira - b.soru.sira);
}

// ---- En son ne zaman çalışıldı? ----

const harfMi = /[\p{L}\p{N}]/u;

/** İşin adında konu, sözcük başından başlayarak geçiyor mu? "Türev testleri" içinde "Türev" geçer. */
export function adGeciyor(isAdi: string, adlar: string[]): boolean {
  const yazi = adAnahtari(isAdi);
  return adlar.some((ad) => {
    if (!ad) return false;
    for (let i = yazi.indexOf(ad); i >= 0; i = yazi.indexOf(ad, i + 1)) {
      if (i === 0 || !harfMi.test(yazi[i - 1]!)) return true;
    }
    return false;
  });
}

/** Biten işin son çalışıldığı gün; dakikası yoksa programda yazılı olduğu gün. */
function isGunu(g: Gorev): string {
  const son = Object.keys(g.gunluk).sort().at(-1);
  const isaret = g.kayit?.yapildigiGun || g.gun;
  return son ?? (isaret < g.gun ? isaret : g.gun);
}

const SON_HAFTALAR = 4;

/** Konunun son çalışıldığı gün: biten tekrar ya da adında konu geçen bitmiş iş. null: bulunamadı. */
export function sonCalisma(k: KarneKonusu, gorevler: Gorev[]): string | null {
  const gunler = [
    ...k.tekrarlar.map((t) => t.gun),
    ...gorevler.filter((g) => g.yapildi && adGeciyor(g.ad, k.adlar)).map(isGunu),
  ];
  return gunler.sort().at(-1) ?? null;
}

/**
 * Son çalışmaları bulmak için okunacak haftalar: son dört hafta; konu orada yoksa, programında adı geçen
 * en yeni eski hafta. Firebase'in günlük okuma sınırı olduğu için gerisine bakılmaz.
 */
export function okunacakHaftalar(
  konular: KarneKonusu[],
  haftalar: Hafta[],
  gorevleri: (h: Hafta) => Gorev[] | null,
  bugun: string,
): string[] {
  const baslamis = haftalar.filter((h) => h.baslangic <= bugun).reverse();
  const sonlar = baslamis.slice(0, SON_HAFTALAR);
  const okunmamis = sonlar.filter((h) => !gorevleri(h));
  if (okunmamis.length > 0) return okunmamis.map((h) => h.id);
  const istenen = new Set<string>();
  for (const k of konular) {
    if (sonCalisma(k, sonlar.flatMap((h) => gorevleri(h)!))) continue;
    for (const h of baslamis.slice(SON_HAFTALAR)) {
      if (!Object.values(h.gorevler).some((g) => adGeciyor(g.ad, k.adlar))) continue;
      const gorevler = gorevleri(h);
      if (!gorevler) istenen.add(h.id);
      if (!gorevler || sonCalisma(k, gorevler)) break;
    }
  }
  return [...istenen];
}
