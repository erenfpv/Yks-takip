export type Alan = 'sayisal' | 'esit-agirlik' | 'sozel' | 'dil';

export const ALANLAR: { id: Alan; ad: string }[] = [
  { id: 'sayisal', ad: 'Sayısal' },
  { id: 'esit-agirlik', ad: 'Eşit ağırlık' },
  { id: 'sozel', ad: 'Sözel' },
  { id: 'dil', ad: 'Dil' },
];

export interface Ders {
  id: string;
  ad: string;
}

export interface Bolum {
  ad: 'TYT' | 'AYT' | 'YDT';
  dersler: Ders[];
}

const TYT: Ders[] = [
  { id: 'tyt-turkce', ad: 'Türkçe' },
  { id: 'tyt-paragraf', ad: 'Paragraf' },
  { id: 'tyt-matematik', ad: 'Matematik' },
  { id: 'tyt-geometri', ad: 'Geometri' },
  { id: 'tyt-fizik', ad: 'Fizik' },
  { id: 'tyt-kimya', ad: 'Kimya' },
  { id: 'tyt-biyoloji', ad: 'Biyoloji' },
  { id: 'tyt-tarih', ad: 'Tarih' },
  { id: 'tyt-cografya', ad: 'Coğrafya' },
  { id: 'tyt-felsefe', ad: 'Felsefe' },
  { id: 'tyt-din', ad: 'Din Kültürü' },
  { id: 'tyt-deneme', ad: 'Deneme' },
];

const IKINCI: Record<Alan, Bolum> = {
  sayisal: {
    ad: 'AYT',
    dersler: [
      { id: 'ayt-matematik', ad: 'Matematik' },
      { id: 'ayt-geometri', ad: 'Geometri' },
      { id: 'ayt-fizik', ad: 'Fizik' },
      { id: 'ayt-kimya', ad: 'Kimya' },
      { id: 'ayt-biyoloji', ad: 'Biyoloji' },
      { id: 'ayt-deneme', ad: 'Deneme' },
    ],
  },
  'esit-agirlik': {
    ad: 'AYT',
    dersler: [
      { id: 'ayt-matematik', ad: 'Matematik' },
      { id: 'ayt-geometri', ad: 'Geometri' },
      { id: 'ayt-edebiyat', ad: 'Edebiyat' },
      { id: 'ayt-tarih', ad: 'Tarih' },
      { id: 'ayt-cografya', ad: 'Coğrafya' },
      { id: 'ayt-deneme', ad: 'Deneme' },
    ],
  },
  sozel: {
    ad: 'AYT',
    dersler: [
      { id: 'ayt-edebiyat', ad: 'Edebiyat' },
      { id: 'ayt-tarih', ad: 'Tarih' },
      { id: 'ayt-cografya', ad: 'Coğrafya' },
      { id: 'ayt-felsefe-grubu', ad: 'Felsefe Grubu' },
      { id: 'ayt-din', ad: 'Din Kültürü' },
      { id: 'ayt-deneme', ad: 'Deneme' },
    ],
  },
  dil: {
    ad: 'YDT',
    dersler: [
      { id: 'ydt-yabanci-dil', ad: 'Yabancı Dil' },
      { id: 'ydt-deneme', ad: 'Deneme' },
    ],
  },
};

export function bolumler(alan: Alan): Bolum[] {
  return [{ ad: 'TYT', dersler: TYT }, IKINCI[alan]];
}

/** Sayısalcının kronometreyle çalışmadığı dersler; eski kayıtlarda ve öbür listelerde dururlar. */
const SAYISALDA_YOK = ['tyt-tarih', 'tyt-cografya', 'tyt-felsefe', 'tyt-din'];

/** Kronometre sekmesindeki seçim. */
export const kronometreBolumleri = (alan: Alan): Bolum[] =>
  alan === 'sayisal'
    ? bolumler(alan).map((b) => ({ ...b, dersler: b.dersler.filter((d) => !SAYISALDA_YOK.includes(d.id)) }))
    : bolumler(alan);

const ADLAR = new Map<string, string>();
for (const alan of ALANLAR) {
  for (const bolum of bolumler(alan.id)) {
    for (const ders of bolum.dersler) ADLAR.set(ders.id, `${bolum.ad} ${ders.ad}`);
  }
}

/** Listede olmayan bir ders gelirse kayıt yine görünsün diye kimliği yazılır. */
export function dersAdi(dersId: string): string {
  return ADLAR.get(dersId) ?? dersId;
}
