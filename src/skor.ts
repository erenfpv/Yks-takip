import { bugunTarihi } from './deneme';
import { bagHaftasi, gununHaftasi, kronometreEmegi, tarihEkle, type Gorev, type Hafta } from './program';
import type { Oturum } from './sure';

/** Bir günün ya da haftanın sayıları. Süreler dakikadır. */
export interface Skor {
  /** "Hedef" görevlerin tahmini dakikası. */
  plan: number;
  /** Yapılan işlerin tahmini dakikası. */
  yapilan: number;
  calisilan: number;
  /** Çalışılanın bir göreve bağlı olmayan kısmı. */
  bagsiz: number;
  hedefSoru: number;
  cozulen: number;
}

export interface GunSkoru extends Skor {
  gun: string;
  enAz: number;
  /** null: söylenecek bir şey yok (gelecek gün ya da "en az"ı olmayan geçmiş gün). */
  durum: 'tamam' | 'eksik' | 'bugun' | null;
}

export const HEDEF_YUZDE = 85;
export const EN_COK_HEDEF = 200;

const BOS: Skor = { plan: 0, yapilan: 0, calisilan: 0, bagsiz: 0, hedefSoru: 0, cozulen: 0 };

/** null: plan yok, yüzde hesaplanmaz. */
const yuzdesi = (dk: number, plan: number): number | null => (plan === 0 ? null : (dk / plan) * 100);
export const gorevYuzdesi = (s: Skor) => yuzdesi(s.yapilan, s.plan);
export const saatYuzdesi = (s: Skor) => yuzdesi(s.calisilan, s.plan);

/**
 * Bu haftada, hiçbir görevin dakikasına girmeyen kayıtlar. Bağlı olduğu hafta silinmiş kayıt da
 * bunlardandır: hafta başka tarihle yeniden açılınca emek grafikten kaybolmasın.
 */
export function bagsizKayitlar(h: Hafta, haftalar: Hafta[], oturumlar: Oturum[]): Oturum[] {
  return oturumlar.filter((o) => {
    if (o.durum !== 'tamam' || (o.gorev && haftalar.some((x) => x.id === bagHaftasi(o.gorev!)))) return false;
    const an = new Date(o.baslangic);
    return gununHaftasi(haftalar, bugunTarihi(an), an.getHours())?.id === h.id;
  });
}

/** Plan yazılı olduğu günde, emek verildiği günde sayılır. Günlerin toplamı her zaman haftanınkidir. */
export function haftaSkoru(
  h: Hafta,
  gorevler: Gorev[],
  bagsiz: Oturum[],
  bugun: string,
): { gunler: GunSkoru[]; hafta: Skor } {
  const skorlar = new Map<string, Skor>();
  const ekle = (gun: string, degisen: Partial<Skor>) => {
    const s = skorlar.get(gun) ?? { ...BOS };
    for (const [alan, n] of Object.entries(degisen) as [keyof Skor, number][]) s[alan] += n;
    skorlar.set(gun, s);
  };
  const icinde = (gun: string) => h.baslangic <= gun && gun <= h.bitis;

  for (const g of gorevler) {
    const kendiGunu = g.gun < h.baslangic ? h.baslangic : g.gun > h.bitis ? h.bitis : g.gun;
    // Biten haftanın görevi sonradan işaretlenmiş olabilir: haftanın dışındaki gün, görevin kendi günüdür.
    const gunu = (gun: string) => (icinde(gun) ? gun : kendiGunu);
    if (g.tur === 'hedef') ekle(kendiGunu, { plan: g.tahmini ?? 0, hedefSoru: g.hedefSoru ?? 0 });
    for (const [gun, e] of Object.entries(g.gunluk)) ekle(gunu(gun), { calisilan: e.dk, cozulen: e.soru });
    if (g.yapildi) {
      const calisilan = Object.keys(g.gunluk).filter((gun) => g.gunluk[gun]!.dk > 0);
      ekle(gunu(calisilan.sort().at(-1) ?? g.kayit?.yapildigiGun ?? ''), { yapilan: g.tahmini ?? g.gercek });
    }
  }
  for (const [gun, e] of Object.entries(kronometreEmegi(bagsiz))) {
    ekle(gun, { calisilan: e.dk, bagsiz: e.dk, cozulen: e.soru });
  }

  const gunler: GunSkoru[] = [];
  const hafta = { ...BOS };
  for (let gun = h.baslangic; gun <= h.bitis; gun = tarihEkle(gun, 1)) {
    // Öbür haftalarla ortak olan uç günler, içlerinde bir şey yoksa yer tutmaz.
    const uc = gun === h.baslangic || gun === h.bitis;
    if (uc && !(gun in h.gunler) && !skorlar.has(gun)) continue;
    const s = skorlar.get(gun) ?? BOS;
    const enAz = h.gunler[gun] ?? 0;
    const durum =
      enAz > 0 && s.calisilan >= enAz ? 'tamam' : gun === bugun ? 'bugun' : enAz > 0 && gun < bugun ? 'eksik' : null;
    gunler.push({ ...s, gun, enAz, durum });
    for (const alan of Object.keys(BOS) as (keyof Skor)[]) hafta[alan] += s[alan];
  }
  return { gunler, hafta };
}
