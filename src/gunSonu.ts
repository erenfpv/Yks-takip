import {
  emekVar,
  gorevBagi,
  gununHaftasi,
  tarihEkle,
  type Gorev,
  type GorevTuru,
  type Hafta,
  type Yer,
} from './program';
import { haftaSkoru, type HaftaKaynagi } from './skor';
import { tekrarIsiMi } from './tekrar';

/** "Günü kapat" kartının bir günü. */
export interface GunKaydi {
  /** Gün: YYYY-AA-GG */
  id: string;
  gun: string;
  /** Kart o gün bir daha çıkmaz. */
  kapandi: boolean;
  /** "Hangi üçüyle devam ediyorsun?" o gün bir daha çıkmaz. */
  soruKapandi: boolean;
  /** Bırakılan işlerin bağları: "hafta kimliği/görev kimliği". */
  birakilan: string[];
  durum: 'tamam' | 'siliniyor';
  surum: string;
  onceki: string;
}

/** Programdan çıkıp bekleyen iş. */
export interface SonrayaIsi {
  id: string;
  /** Programda yazılı olduğu gün. */
  gun: string;
  sira: number;
  ders: string;
  ad: string;
  tur: GorevTuru;
  yer: Yer;
  tahmini: number | null;
  hedefSoru: number | null;
  not: string;
  durum: 'tamam' | 'siliniyor';
  surum: string;
  onceki: string;
}

export const KAPANIS_SAATI = 20;
const GECE_SONU = 4;
/** Hiç iş yapılmayan günler için en çok bu kadar gün geriye bakılır. */
export const GERIYE_BAKIS = 14;
const EN_AZ_BOS_GUN = 2;
export const EN_COK_SECIM = 3;

/** Kartın günü: 20.00'den sonra bugün, gece yarısından 04.00'e kadar dün. null: kartın saati değil. */
export function kapanacakGun(bugun: string, saat: number): string | null {
  return saat >= KAPANIS_SAATI ? bugun : saat < GECE_SONU ? tarihEkle(bugun, -1) : null;
}

/** O günün haftası. Ortak Cumartesi'nin akşamı yeni haftanındır. */
export const aksaminHaftasi = (haftalar: Hafta[], gun: string): Hafta | null => gununHaftasi(haftalar, gun, KAPANIS_SAATI);

export const kalanIsler = (gorevler: Gorev[], gun: string, kayit: GunKaydi | null): Gorev[] =>
  gorevler.filter((g) => g.gun === gun && !g.yapildi && !kayit?.birakilan.includes(gorevBagi(g)));

/**
 * Bugünden önce arka arkaya hiç iş yapılmamış programlı günlerin bekleyen işleri. Geriye doğru, iş
 * yapılmış ilk güne kadar bakılır. `okunacak`: karar için önce okunması gereken haftalar.
 */
export function bekleyenIsler(
  haftalar: Hafta[],
  icerik: (h: Hafta) => HaftaKaynagi | null,
  gunler: GunKaydi[],
  bugun: string,
): { isler: Gorev[]; okunacak: string[] } {
  const isler: Gorev[] = [];
  let bosGun = 0;
  for (let geri = 1; geri <= GERIYE_BAKIS; geri++) {
    const gun = tarihEkle(bugun, -geri);
    const haftalari = haftalar.filter((h) => h.baslangic <= gun && gun <= h.bitis);
    const okunmamis = haftalari.filter((h) => !icerik(h));
    if (okunmamis.length > 0) return { isler: [], okunacak: okunmamis.map((h) => h.id) };
    const kaynaklar = haftalari.map((h) => icerik(h)!);
    const calisildi = kaynaklar.some(
      (k) =>
        k.gorevler.some((g) => g.yapildi && (g.gun === gun || g.kayit?.yapildigiGun === gun)) ||
        haftaSkoru(k, bugun).gunler.some((s) => s.gun === gun && (s.calisilan > 0 || s.cozulen > 0)),
    );
    if (calisildi) break;
    // Tekrar kendiliğinden yeniden gelir; burada sorulmaz.
    const gununIsleri = kaynaklar.flatMap((k) => k.gorevler.filter((g) => g.gun === gun && !tekrarIsiMi(g)));
    if (gununIsleri.length === 0) continue;
    bosGun++;
    const birakilan = gunler.find((k) => k.gun === gun)?.birakilan ?? [];
    isler.unshift(...gununIsleri.filter((g) => !emekVar(g) && !birakilan.includes(gorevBagi(g))));
  }
  return { isler: bosGun >= EN_AZ_BOS_GUN ? isler : [], okunacak: [] };
}
