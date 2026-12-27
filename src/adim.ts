import { adAnahtari } from './deneme';

/** Yol haritasındaki adımın kullanıcının yazdığı kısmı. */
export interface AdimVerisi {
  ad: string;
  grup: string;
  /** YYYY-AA-GG; boş olabilir. */
  bitis: string;
  bitti: boolean;
  not: string;
}

export interface Adim extends AdimVerisi {
  id: string;
  /** Ekleniş sırası. */
  sira: number;
  durum: 'tamam' | 'siliniyor';
  surum: string;
  onceki: string;
}

export const ADIM_ADI_SINIRI = 200;
export const GRUP_SINIRI = 60;
export const ADIM_NOTU_SINIRI = 500;
/** Bir seferde eklenebilecek adım. */
export const ADIM_SINIRI = 100;

export const adimVerisi = ({ ad, grup, bitis, bitti, not }: AdimVerisi): AdimVerisi => ({ ad, grup, bitis, bitti, not });

/** Yalnızca kullanıcının dokunduğu alanlar; öbürleri başka cihazda değiştiyse geri alınmaz. */
export function degisenler(yeni: AdimVerisi, eski: AdimVerisi | null): Partial<AdimVerisi> {
  const hepsi = Object.entries(adimVerisi(yeni)) as [keyof AdimVerisi, unknown][];
  return Object.fromEntries(hepsi.filter(([alan, deger]) => !eski || eski[alan] !== deger));
}

/** Kutudaki her dolu satır bir adımdır; baştaki madde işareti atılır. */
export const adimSatirlari = (metin: string): string[] =>
  metin
    .split(/\r\n|\r|\n/)
    .map((s) => s.replace(/^\s*[-–—•*]\s+/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

/** Tarihi olanlar tarihe göre, sonra ekleniş sırasıyla. */
const siraKarsilastir = (a: Adim, b: Adim): number =>
  (a.bitis || '9999').localeCompare(b.bitis || '9999') || a.sira - b.sira || a.id.localeCompare(b.id);

export interface AdimGrubu {
  ad: string;
  adimlar: Adim[];
}

/** Grupların sırasını ilk adımları belirler. Adda büyük/küçük harf ve fazla boşluk fark etmez. */
export function adimGruplari(adimlar: Adim[]): AdimGrubu[] {
  const gruplar = new Map<string, AdimGrubu>();
  for (const a of [...adimlar].sort(siraKarsilastir)) {
    const anahtar = adAnahtari(a.grup);
    const g = gruplar.get(anahtar) ?? { ad: a.grup, adimlar: [] };
    g.adimlar.push(a);
    gruplar.set(anahtar, g);
  }
  return [...gruplar.values()];
}

export function bitenler(adimlar: Adim[]): { biten: number; hepsi: number; yuzde: number } {
  const biten = adimlar.filter((a) => a.bitti).length;
  const hepsi = adimlar.length;
  return { biten, hepsi, yuzde: hepsi === 0 ? 0 : (biten / hepsi) * 100 };
}
