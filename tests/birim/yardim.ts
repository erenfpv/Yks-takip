import { haftaKimligi, type Hafta, type HaftaVerisi, type Ilerleme } from '../../src/program';
import { degisiklikHesapla } from '../../src/programDegisikligi';
import { yaziyiCoz, type ProgramYazisi } from '../../src/programYazisi';
import type { Oturum } from '../../src/sure';

let sayac = 0;
export const kimlikUret = () => `g${sayac++}`;

export function coz(metin: string, acik: HaftaVerisi | null = null): ProgramYazisi {
  const s = yaziyiCoz(metin, acik);
  if ('hatalar' in s) throw new Error(JSON.stringify(s.hatalar));
  return s.yazi;
}
export const damgala = (v: HaftaVerisi): Hafta => ({ ...v, id: haftaKimligi(v), durum: 'tamam', surum: 'A', onceki: '' });
export const kur = (metin: string): Hafta =>
  damgala(
    degisiklikHesapla({ yazi: coz(metin), temel: null, hafta: null, gorevler: [], konular: [], kimlikUret }).yeni,
  );

export const ilerleme = (h: Hafta, ad: string, ek: Partial<Ilerleme>): Ilerleme => {
  const [id, p] = Object.entries(h.gorevler).find(([, g]) => g.ad === ad)!;
  const { no: _, tur: __, ...plan } = p;
  const yapildigiGun = ek.yapildi ? plan.gun : '';
  return { ...plan, id, hafta: h.id, tur: 'gorev', yapildi: false, yapildigiGun, elle: {}, durum: 'tamam', surum: 'A', onceki: '', ...ek };
};
export const oturum = (gorev: string, gun: string, dk: number, ek: Partial<Oturum> = {}): Oturum => {
  const baslangic = new Date(`${gun}T15:00:00`).getTime();
  return { id: `o${sayac++}`, dersId: 'tyt-matematik', baslangic, bitis: baslangic + dk * 60_000, durum: 'tamam', gorev, surum: 'A', onceki: '', ...ek };
};
