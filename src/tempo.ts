import { dkYaz, emekVar, gunFarki, gunYaz, haftaninGunu, type HaftaVerisi, type PlanGorevi } from './program';
import { haftaSkoru, type HaftaKaynagi } from './skor';

/** Son haftaların gerçek temposu: yazılan plan ve Claude'a giden metin bununla karşılaştırılır. */

/** En çok bu kadar haftaya bakılır. */
const HAFTA_SAYISI = 4;
export const EN_AZ_ORNEK = 2;
/** Ortalamanın hem bu katını hem de bu kadar dakika fazlasını aşan plan gerçekçi değildir. */
const KAT = 1.3;
const FAZLA = 30;

type Aralik = { id?: string; baslangic: string; bitis: string };

/** Başlamış son dört hafta; düzenlenen sayılmaz. Hiç kaydı olmayanın yerine daha eskisi aranmaz. */
export const tempoHaftalari = <H extends Aralik>(haftalar: H[], duzenlenen: string | null, bugun: string): H[] =>
  haftalar.filter((h) => h.id !== duzenlenen && h.baslangic <= bugun).slice(-HAFTA_SAYISI);

const kaydiVar = (k: HaftaKaynagi) => k.bagsiz.length > 0 || k.gorevler.some(emekVar);

/** Haftanın iki ucundaki Cumartesi ayrı günlerdir: ilki öğlen başlar, sonuncusu öğlen biter. */
const ikiUclu = (h: Aralik) => h.baslangic !== h.bitis && haftaninGunu(h.baslangic) === haftaninGunu(h.bitis);
const gunTuru = (h: Aralik, gun: string): string =>
  ikiUclu(h) && gun === h.bitis ? `son ${haftaninGunu(gun)}` : haftaninGunu(gun);

export interface GunTemposu {
  /** Gün adı; haftanın son Cumartesi'si için "son Cumartesi". */
  tur: string;
  /** Haftanın kaçıncı günü; sıralamak için. */
  yer: number;
  adet: number;
  /** Dakika ortalamaları. */
  plan: number;
  calisilan: number;
}

const ortalama = (sayilar: number[]) => sayilar.reduce((t, n) => t + n, 0) / sayilar.length;

/** Bitmiş günlerin ortalaması, haftanın gün sırasıyla. Programı olup hiç çalışılmayan gün sıfırdır. */
export function gunTemposu(kaynaklar: HaftaKaynagi[], bugun: string): GunTemposu[] {
  const ornekler = new Map<string, { yer: number; plan: number; calisilan: number }[]>();
  for (const k of kaynaklar.filter(kaydiVar)) {
    for (const s of haftaSkoru(k, bugun).gunler) {
      if (s.gun >= bugun) continue;
      const programli = s.gun in k.hafta.gunler || k.gorevler.some((g) => g.gun === s.gun);
      if (!programli && s.calisilan === 0) continue;
      const tur = gunTuru(k.hafta, s.gun);
      const yer = gunFarki(k.hafta.baslangic, s.gun);
      ornekler.set(tur, [...(ornekler.get(tur) ?? []), { yer, plan: s.plan, calisilan: s.calisilan }]);
    }
  }
  return [...ornekler]
    .map(([tur, l]) => ({
      tur,
      yer: Math.min(...l.map((s) => s.yer)),
      adet: l.length,
      plan: ortalama(l.map((s) => s.plan)),
      calisilan: ortalama(l.map((s) => s.calisilan)),
    }))
    .sort((a, b) => a.yer - b.yer);
}

const asiyor = (plan: number, gercek: number) => plan > gercek * KAT && plan > gercek + FAZLA;

const BULUNMA: Record<string, string> = {
  Pazartesi: 'de',
  Salı: 'da',
  Çarşamba: 'da',
  Perşembe: 'de',
  Cuma: 'da',
  Cumartesi: 'de',
  Pazar: 'da',
};

/** Hedef işlerin günlere göre tahmini dakikası. */
function gunlukPlan(gorevler: PlanGorevi[]): Map<string, number> {
  const gunler = new Map<string, number>();
  for (const g of gorevler) {
    if (g.tur === 'hedef') gunler.set(g.gun, (gunler.get(g.gun) ?? 0) + (g.tahmini ?? 0));
  }
  return gunler;
}

/** Yazılan haftanın uyarıları. `yeterli`: en az bir gün karşılaştırılabildi. null: bakılacak gün kalmamış. */
export function planUyarilari(
  h: HaftaVerisi,
  kaynaklar: HaftaKaynagi[],
  bugun: string,
): { yeterli: boolean; uyarilar: string[] } | null {
  const plan = gunlukPlan(Object.values(h.gorevler));
  const gunler = [...plan.keys()].filter((gun) => gun >= bugun && plan.get(gun)! > 0).sort();
  if (gunler.length === 0) return null;

  const tempo = gunTemposu(kaynaklar, bugun);
  const uyarilar: string[] = [];
  let yeterli = false;
  for (const gun of gunler) {
    const t = tempo.find((x) => x.tur === gunTuru(h, gun));
    if (!t || t.adet < EN_AZ_ORNEK) continue;
    yeterli = true;
    const dk = plan.get(gun)!;
    if (!asiyor(dk, t.calisilan)) continue;
    const ad = haftaninGunu(gun);
    const uc = ikiUclu(h) && (gun === h.baslangic || gun === h.bitis);
    const nerede = uc
      ? `son ${t.adet} haftanın ${gun === h.bitis ? 'son' : 'ilk'} gününde`
      : `son ${t.adet} ${ad}’${BULUNMA[ad]}`;
    uyarilar.push(
      `${uc ? gunYaz(gun) : ad} için ${dk} dk yazdın, ${nerede} ortalama ${Math.round(t.calisilan)} dk yaptın.`,
    );
  }

  const bitenler = kaynaklar.filter((k) => kaydiVar(k) && k.hafta.bitis < bugun);
  if (bitenler.length >= EN_AZ_ORNEK && h.bitis >= bugun) {
    const toplam = [...plan.values()].reduce((t, n) => t + n, 0);
    const gercek = ortalama(bitenler.map((k) => haftaSkoru(k, bugun).hafta.calisilan));
    if (asiyor(toplam, gercek)) {
      uyarilar.push(
        `Haftanın toplamı için ${dkYaz(toplam)} yazdın, son ${bitenler.length} haftada ortalama ${dkYaz(Math.round(gercek))} yaptın.`,
      );
    }
  }
  return { yeterli, uyarilar };
}
