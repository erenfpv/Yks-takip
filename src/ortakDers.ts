import { adAnahtari } from './deneme';
import { ALANLAR, bolumler } from './dersler';

/** Seçim listesindeki dersler, bölümsüz adlarıyla ve sırasıyla. */
const BILINEN = new Map<string, string>();
for (const alan of ALANLAR) {
  for (const bolum of bolumler(alan.id)) {
    for (const { ad } of bolum.dersler) if (!BILINEN.has(adAnahtari(ad))) BILINEN.set(adAnahtari(ad), ad);
  }
}
/** Tabloda en üstte duranlar; kalanlar seçim listesindeki sırayla. */
const SIRA = [
  ...new Set(['paragraf', 'matematik', 'geometri', 'fizik', 'kimya', 'biyoloji', 'türkçe', ...BILINEN.keys()]),
];

export interface OrtakDers {
  anahtar: string;
  ad: string;
}

/** "TYT Matematik", "ayt matematik" ve "Matematik" aynı derstir. */
export function ortakDers(ders: string): OrtakDers {
  const yalin = ders.trim().replace(/^(tyt|ayt|ydt)[\s:–-]+(?=\S)/i, '');
  const anahtar = adAnahtari(yalin);
  return { anahtar, ad: BILINEN.get(anahtar) ?? yalin };
}

/** `SIRA` ile; listede olmayanlar sonda, ada göre. */
export function dersSirasi(a: OrtakDers, b: OrtakDers): number {
  const yer = (d: OrtakDers) => (BILINEN.has(d.anahtar) ? SIRA.indexOf(d.anahtar) : SIRA.length);
  return yer(a) - yer(b) || a.ad.localeCompare(b.ad, 'tr');
}

const RENK = new Map(
  Object.entries({
    türkçe: 'turkce',
    paragraf: 'turkce',
    edebiyat: 'turkce',
    matematik: 'matematik',
    geometri: 'matematik',
    fizik: 'fizik',
    kimya: 'kimya',
    biyoloji: 'biyoloji',
    fen: 'biyoloji',
    tarih: 'sosyal',
    coğrafya: 'sosyal',
    felsefe: 'sosyal',
    din: 'sosyal',
    sosyal: 'sosyal',
    dil: 'dil',
    ingilizce: 'dil',
    deneme: 'deneme',
  }),
);

/** Dersin stil dosyasındaki renk sınıfı. Program yazısındaki serbest adlarda ilk tanınan sözcüğe bakılır. */
export function dersRengi(ders: string): string {
  const sozcuk = ortakDers(ders)
    .anahtar.split(/[\s-]+/)
    .find((s) => RENK.has(s));
  return `ders-${sozcuk ? RENK.get(sozcuk) : 'baska'}`;
}
