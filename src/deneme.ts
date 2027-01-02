import type { Alan } from './dersler';

export type DenemeTuru = 'tyt' | 'ayt' | 'tyt-brans' | 'ayt-brans';
export type Sinav = 'tyt' | 'ayt';

/** Doğru, yanlış, boş. Net ve yüzde saklanmaz, hep bunlardan hesaplanır. */
export interface Sonuc {
  d: number;
  y: number;
  b: number;
}

/** Girilmeyen ders burada yer almaz; 0 sayılmaz. */
export type Sonuclar = Record<string, Sonuc>;

export interface DenemeVerisi {
  tur: DenemeTuru;
  /** YYYY-AA-GG */
  tarih: string;
  ad: string;
  /** Dakika. */
  sure: number | null;
  not: string;
  sonuclar: Sonuclar;
}

export interface Deneme extends DenemeVerisi {
  id: string;
  durum: 'tamam' | 'siliniyor';
  surum: string;
  onceki: string;
}

export interface AltDal {
  id: string;
  ad: string;
  soru: number;
}

export interface DenemeDersi extends AltDal {
  altlar: AltDal[];
}

export const TURLER: DenemeTuru[] = ['tyt', 'ayt', 'tyt-brans', 'ayt-brans'];
export const SOSYAL = 'sosyal';
export const AD_SINIRI = 100;
export const NOT_SINIRI = 2000;
export const SURE_SINIRI = 1440;
export const SORU_SINIRI = 500;

const matematik: DenemeDersi = {
  id: 'matematik',
  ad: 'Matematik',
  soru: 40,
  altlar: [
    { id: 'temel-matematik', ad: 'Temel Matematik', soru: 30 },
    { id: 'geometri', ad: 'Geometri', soru: 10 },
  ],
};

const fen = (soru: number, fizik: number, kimya: number, biyoloji: number): DenemeDersi => ({
  id: 'fen',
  ad: 'Fen',
  soru,
  altlar: [
    { id: 'fizik', ad: 'Fizik', soru: fizik },
    { id: 'kimya', ad: 'Kimya', soru: kimya },
    { id: 'biyoloji', ad: 'Biyoloji', soru: biyoloji },
  ],
});

const edebiyatSosyal1: DenemeDersi = { id: 'edebiyat-sosyal1', ad: 'Edebiyat-Sosyal 1', soru: 40, altlar: [] };

const TYT: DenemeDersi[] = [
  { id: 'turkce', ad: 'Türkçe', soru: 40, altlar: [] },
  { id: SOSYAL, ad: 'Sosyal', soru: 20, altlar: [] },
  matematik,
  fen(20, 7, 7, 6),
];

const AYT: Record<Alan, DenemeDersi[]> = {
  sayisal: [matematik, fen(40, 14, 13, 13)],
  'esit-agirlik': [matematik, edebiyatSosyal1],
  sozel: [edebiyatSosyal1, { id: 'sosyal2', ad: 'Sosyal 2', soru: 40, altlar: [] }],
  dil: [{ id: 'yabanci-dil', ad: 'Yabancı Dil', soru: 80, altlar: [] }],
};

export const sinavi = (tur: DenemeTuru): Sinav => (tur.startsWith('tyt') ? 'tyt' : 'ayt');
export const bransMi = (tur: DenemeTuru): boolean => tur.endsWith('-brans');

export function sinavDersleri(sinav: Sinav, alan: Alan): DenemeDersi[] {
  return sinav === 'tyt' ? TYT : AYT[alan];
}

/** Ana dersler ve hemen altlarında alt dalları, tek sırada. */
export function hepsiSirayla(dersler: DenemeDersi[]): (DenemeDersi | AltDal)[] {
  return dersler.flatMap((d) => [d, ...d.altlar]);
}

export const sinavAdi = (sinav: Sinav, alan: Alan): string =>
  sinav === 'tyt' ? 'TYT' : alan === 'dil' ? 'YDT' : 'AYT';

export const turAdi = (tur: DenemeTuru, alan: Alan): string =>
  sinavAdi(sinavi(tur), alan) + (bransMi(tur) ? ' Branş' : '');

export const net = (s: Sonuc): number => s.d - s.y / 4;
export const soruSayisi = (s: Sonuc): number => s.d + s.y + s.b;
export const yuzde = (s: Sonuc): number => (soruSayisi(s) === 0 ? 0 : (net(s) / soruSayisi(s)) * 100);

function topla(liste: Sonuc[]): Sonuc {
  return liste.reduce((t, s) => ({ d: t.d + s.d, y: t.y + s.y, b: t.b + s.b }), { d: 0, y: 0, b: 0 });
}

/** Dersin sonucu; girilmemişse ama bütün alt dalları girilmişse onların toplamı. Yoksa null. */
export function dersSonucu(sonuclar: Sonuclar, ders: DenemeDersi | AltDal): Sonuc | null {
  const dogrudan = sonuclar[ders.id];
  if (dogrudan) return dogrudan;
  const altlar = 'altlar' in ders ? ders.altlar : [];
  if (altlar.length === 0) return null;
  const girilen = altlar.map((a) => sonuclar[a.id]).filter((s) => s !== undefined);
  return girilen.length === altlar.length ? topla(girilen) : null;
}

/** Bütün dersler. Dersin kendisi yoksa girilen alt dalları sayılır. Hiçbir şey yoksa null. */
export function toplamSonuc(sonuclar: Sonuclar, dersler: DenemeDersi[]): Sonuc | null {
  const parcalar: Sonuc[] = [];
  for (const ders of dersler) {
    const s = dersSonucu(sonuclar, ders);
    if (s) parcalar.push(s);
    else for (const a of ders.altlar) if (sonuclar[a.id]) parcalar.push(sonuclar[a.id]!);
  }
  return parcalar.length === 0 ? null : topla(parcalar);
}

export function toplamNet(sonuclar: Sonuclar, dersler: DenemeDersi[]): number | null {
  const t = toplamSonuc(sonuclar, dersler);
  return t && net(t);
}

/** Toplama giren her dersi var mı? Yoksa toplam olduğundan düşük görünür. */
export function tamMi(sonuclar: Sonuclar, dersler: DenemeDersi[]): boolean {
  return dersler.every((d) => dersSonucu(sonuclar, d) !== null);
}

/** Girilen dersler ve alt dallar, sayfadaki sırasıyla. */
export function girilenler(sonuclar: Sonuclar, dersler: DenemeDersi[]) {
  const liste: { id: string; ad: string; alt: boolean; sonuc: Sonuc }[] = [];
  for (const ders of dersler) {
    const ana = dersSonucu(sonuclar, ders);
    if (ana) liste.push({ id: ders.id, ad: ders.ad, alt: false, sonuc: ana });
    for (const a of ders.altlar) {
      const sonuc = sonuclar[a.id];
      if (sonuc) liste.push({ id: a.id, ad: a.ad, alt: ana !== null, sonuc });
    }
  }
  return liste;
}

/** Branş denemesinin ait olduğu dersler: dersin kendisi, o yoksa girilen alt dalları. */
export function bransDersleri(sonuclar: Sonuclar, dersler: DenemeDersi[]): (DenemeDersi | AltDal)[] {
  return dersler.flatMap((ders) =>
    dersSonucu(sonuclar, ders) ? [ders] : ders.altlar.filter((a) => sonuclar[a.id]),
  );
}

/** Formdaki bir satır. İki sayı da boşsa ders girilmemiştir; biri boşsa 0 sayılır. */
export function satirSonucu(soru: string, d: string, y: string): { sonuc: Sonuc | null; hata: string | null } {
  if (d === '' && y === '') return { sonuc: null, hata: null };
  const [s, dogru, yanlis] = [Number(soru), Number(d), Number(y)];
  if (![s, dogru, yanlis].every(Number.isInteger) || s < 1 || s > SORU_SINIRI) {
    return { sonuc: null, hata: `Soru sayısı 1 ile ${SORU_SINIRI} arasında olmalı.` };
  }
  if (dogru + yanlis > s) {
    return { sonuc: null, hata: `Doğru ile yanlışın toplamı ${dogru + yanlis}, ama ${s} soru var.` };
  }
  return { sonuc: { d: dogru, y: yanlis, b: s - dogru - yanlis }, hata: null };
}

/** Alt dal sayıları dersinkilerle çelişiyorsa uyarılar. Kaydetmeyi engellemez. */
export function celiskiler(sonuclar: Sonuclar, dersler: DenemeDersi[]): string[] {
  const uyarilar: string[] = [];
  for (const ders of dersler) {
    const ana = sonuclar[ders.id];
    const girilen = ders.altlar.map((a) => sonuclar[a.id]).filter((s) => s !== undefined);
    if (!ana || girilen.length === 0) continue;
    const t = topla(girilen);
    const hepsi = girilen.length === ders.altlar.length;
    for (const [k, ad] of [['d', 'doğru'], ['y', 'yanlış'], ['b', 'boş']] as const) {
      if (t[k] > ana[k] || (hepsi && t[k] !== ana[k])) {
        uyarilar.push(`${ders.ad}: ${ad} sayısı ${ana[k]}, alt dalların toplamı ${t[k]}.`);
      }
    }
  }
  return uyarilar;
}

/** Büyük/küçük harf ve fazla boşluk fark etmez. */
export const adAnahtari = (ad: string): string => ad.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr');

/** Aynı tür, tarih ve ad aynı deneme demektir. */
export function denemeAnahtari(d: Pick<DenemeVerisi, 'tur' | 'tarih' | 'ad'>): string {
  return `${d.tur}|${d.tarih}|${adAnahtari(d.ad)}`;
}

/** Eskiden yeniye. Aynı gün içinde ada göre ("Deneme 2", "Deneme 10"dan önce). */
export function tariheGore(a: Deneme, b: Deneme): number {
  return (
    a.tarih.localeCompare(b.tarih) ||
    a.ad.localeCompare(b.ad, 'tr', { numeric: true }) ||
    a.id.localeCompare(b.id)
  );
}

export function tarihGecerli(tarih: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih)) return false;
  const t = new Date(`${tarih}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(tarih);
}

export function tarihYaz(tarih: string, kisa = false): string {
  return new Date(`${tarih}T00:00:00Z`).toLocaleDateString('tr-TR', {
    timeZone: 'UTC',
    day: 'numeric',
    month: kisa ? 'short' : 'long',
    year: kisa ? undefined : 'numeric',
  });
}

/** 19 Aralık; içinde bulunulan yıldan değilse 19 Ara 2025. */
export function gunAyYaz(tarih: string, bugun: string): string {
  const buYil = tarih.slice(0, 4) === bugun.slice(0, 4);
  return buYil ? tarihYaz(tarih).replace(/ \d+$/, '') : `${tarihYaz(tarih, true)} ${tarih.slice(0, 4)}`;
}

/** Cihazın takvimine göre bugün: YYYY-AA-GG */
export function bugunTarihi(simdi = new Date()): string {
  const iki = (n: number) => String(n).padStart(2, '0');
  return `${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}`;
}

/** 28,5 · −1,25 */
export function netYaz(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 2 }).replace('-', '−');
}

/** %71,3 · −%5 */
export function yuzdeYaz(n: number): string {
  const y = Math.round(Math.abs(n) * 10) / 10;
  return `${n < 0 && y > 0 ? '−' : ''}%${y.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;
}
