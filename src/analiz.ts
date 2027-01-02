import { bolumler, type Alan } from './dersler';
import {
  adAnahtari,
  hepsiSirayla,
  sinavDersleri,
  toplamSonuc,
  type Sinav,
  type Sonuclar,
} from './deneme';

export type SoruSonucu = 'yanlis' | 'bos';
export type Sebep = 'bilmiyordum' | 'yol' | 'dikkat' | 'sure';

/** Yanlış ya da boş bırakılmış bir soru. */
export interface KacanSoru {
  sira: number;
  ders: string;
  /** Kitapçıktaki numarası. */
  no: number | null;
  konu: string;
  sonuc: SoruSonucu;
  sebep: Sebep | '';
  not: string;
}

/** Denemede bir konudan çıkan soruların sonucu. */
export interface CikanKonu {
  sira: number;
  ders: string;
  konu: string;
  d: number;
  y: number;
  b: number;
}

export interface AnalizVerisi {
  kacanlar: Record<string, KacanSoru>;
  konular: Record<string, CikanKonu>;
}

/** Bir denemenin analizi; kimliği denemeninkiyle aynıdır. */
export interface Analiz extends AnalizVerisi {
  id: string;
  durum: 'tamam' | 'siliniyor';
  surum: string;
  onceki: string;
}

export const SEBEPLER: { id: Sebep; ad: string }[] = [
  { id: 'bilmiyordum', ad: 'Bilmiyordum' },
  { id: 'yol', ad: 'Yolunu kuramadım' },
  { id: 'dikkat', ad: 'İşlem ya da dikkat' },
  { id: 'sure', ad: 'Süre yetmedi' },
];
export const SONUC_ADI: Record<SoruSonucu, string> = { yanlis: 'Yanlış', bos: 'Boş' };
export const sebepAdi = (s: Sebep | ''): string => SEBEPLER.find((x) => x.id === s)?.ad ?? '';

export const KONU_ADI_SINIRI = 100;
export const SORU_NOTU_SINIRI = 300;
/** Bir denemeye yazılabilecek kaçan soru ve çıkan konu. */
export const ANALIZ_SINIRI = 300;

export const BOS_ANALIZ: AnalizVerisi = { kacanlar: {}, konular: {} };
export const analizBos = (a: AnalizVerisi | null | undefined): boolean =>
  !a || Object.keys(a.kacanlar).length + Object.keys(a.konular).length === 0;

/** Kaçan sorunun yazılabileceği dersler: denemedekiler, sonra kronometredekiler. */
export function analizDersleri(sinav: Sinav, alan: Alan): string[] {
  const denemede = hepsiSirayla(sinavDersleri(sinav, alan)).filter((d) => d.id !== 'temel-matematik');
  const kronometrede = bolumler(alan)[sinav === 'tyt' ? 0 : 1]!.dersler.filter((d) => d.ad !== 'Deneme');
  return [...new Set([...denemede, ...kronometrede].map((d) => d.ad))];
}

/** Yazılan dersin listedeki adı. "Temel Matematik", "Matematik" sayılır. */
export function analizDersi(ad: string, sinav: Sinav, alan: Alan): string | null {
  const aranan = adAnahtari(ad.replace(/[-_.]+/g, ' ')).replace(/^temel matematik$/, 'matematik');
  return analizDersleri(sinav, alan).find((d) => adAnahtari(d.replace(/-/g, ' ')) === aranan) ?? null;
}

/** Ders sırasıyla, içinde soru numarasıyla; numarasızlar sonda. */
export function kacanSirasi(sinav: Sinav, alan: Alan) {
  const dersler = analizDersleri(sinav, alan);
  const yer = (d: string) => (dersler.includes(d) ? dersler.indexOf(d) : dersler.length);
  return (a: KacanSoru, b: KacanSoru): number =>
    yer(a.ders) - yer(b.ders) || (a.no ?? Infinity) - (b.no ?? Infinity) || a.sira - b.sira || 0;
}

export function cikanSirasi(sinav: Sinav, alan: Alan) {
  const dersler = analizDersleri(sinav, alan);
  const yer = (d: string) => (dersler.includes(d) ? dersler.indexOf(d) : dersler.length);
  return (a: CikanKonu, b: CikanKonu): number => yer(a.ders) - yer(b.ders) || a.sira - b.sira;
}

/** Yazılan kaçan sorular denemenin yanlış ve boşlarını tutmuyorsa uyarı. Kaydetmeyi engellemez. */
export function kacanUyarisi(
  kacanlar: Pick<KacanSoru, 'sonuc'>[],
  sonuclar: Sonuclar,
  sinav: Sinav,
  alan: Alan,
): string | null {
  const t = toplamSonuc(sonuclar, sinavDersleri(sinav, alan));
  if (!t || kacanlar.length === 0) return null;
  const yanlis = kacanlar.filter((k) => k.sonuc === 'yanlis').length;
  const bos = kacanlar.length - yanlis;
  if (yanlis === t.y && bos === t.b) return null;
  return `Denemede ${t.y} yanlış, ${t.b} boş var; kaçan sorularda ${yanlis} yanlış, ${bos} boş yazıyor.`;
}

// ---- Yalnızca dokunulan satırlar ----

const sirali = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(sirali)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sirali(x)]))
      : v;
/** Alanların sırası fark etmez: sunucudan gelen kayıtta başkadır. */
export const ayniMi = (a: unknown, b: unknown): boolean => JSON.stringify(sirali(a)) === JSON.stringify(sirali(b));

export interface SatirFarki<T> {
  konan: Record<string, T>;
  kalkan: string[];
}

export function satirFarki<T>(yeni: Record<string, T>, eski: Record<string, T>): SatirFarki<T> {
  return {
    konan: Object.fromEntries(Object.entries(yeni).filter(([id, v]) => !(id in eski) || !ayniMi(v, eski[id]))),
    kalkan: Object.keys(eski).filter((id) => !(id in yeni)),
  };
}

/** Başka cihazda değişen öbür satırlar olduğu gibi kalır. */
export function farkiUygula<T>(simdiki: Record<string, T>, fark: SatirFarki<T>): Record<string, T> {
  const kalan = Object.entries(simdiki).filter(([id]) => !fark.kalkan.includes(id));
  return { ...Object.fromEntries(kalan), ...fark.konan };
}
