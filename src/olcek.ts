export interface Olcek {
  alt: number;
  ust: number;
  cizgiler: number[];
}

const ADIMLAR = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];

/** Bütün değerleri içine alan, yuvarlak sayılardan oluşan eksen. */
export function olcek(degerler: number[], enCokAralik: number): Olcek {
  const min = Math.min(...degerler);
  const max = Math.max(...degerler);
  const adim =
    ADIMLAR.find((a) => Math.ceil(max / a) - Math.floor(min / a) <= enCokAralik) ?? Math.ceil((max - min) / enCokAralik);
  const alt = Math.floor(min / adim) * adim;
  let ust = Math.ceil(max / adim) * adim;
  if (ust === alt) ust += adim;
  const cizgiler: number[] = [];
  for (let c = alt; c <= ust; c += adim) cizgiler.push(c);
  return { alt, ust, cizgiler };
}
