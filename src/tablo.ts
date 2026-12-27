import { dersSirasi, ortakDers, type OrtakDers } from './ortakDers';
import { tarihEkle, type Gorev, type Hafta } from './program';
import { haftaSkoru } from './skor';
import type { Oturum } from './sure';

/** `yok`: o gün o dersin "Hedef" görevi yazılmamış. `bekliyor`: gün henüz bitmedi. */
export type KutuHali = 'bitti' | 'bitmedi' | 'bekliyor' | 'yok';

/** Tablonun okuduğu hafta: planı, görevleri ve göreve bağlı olmayan kayıtları. */
export interface TabloHaftasi {
  hafta: Hafta;
  gorevler: Gorev[];
  bagsiz: Oturum[];
}

export interface GunSutunu {
  gun: string;
  /** Hedeflerin ve yapılan işlerin tahmini dakikası. */
  plan: number;
  yapilan: number;
  /** Görev %. null: gelecek gün ya da planı olmayan gün. */
  yuzde: number | null;
}

export interface DersSatiri extends OrtakDers {
  /** Sütunların sırasıyla. */
  kutular: KutuHali[];
}

export interface Tablo {
  sutunlar: GunSutunu[];
  satirlar: DersSatiri[];
}

export interface DersOzeti extends OrtakDers {
  biten: number;
  /** Bugüne kadarki kutular, bugün dahil. */
  kutu: number;
  yuzde: number;
  /** En uzun kesintisiz dizi. */
  ustUste: number;
}

/** Ay grafiğinde bir haftanın çizgisi: haftanın o aya düşen günleri. */
export interface HaftaCizgisi {
  hafta: string;
  /** Ayın günü. */
  ilk: number;
  son: number;
  /** Bütün haftanın yüzdesi. null: planı yok. */
  yuzde: number | null;
}

const icinde = (h: Hafta, gun: string) => h.baslangic <= gun && gun <= h.bitis;

const gunleri = (ilk: string, son: string): string[] => {
  const gunler: string[] = [];
  for (let gun = ilk; gun <= son; gun = tarihEkle(gun, 1)) gunler.push(gun);
  return gunler;
};

export const haftaGunleri = (h: { baslangic: string; bitis: string }): string[] => gunleri(h.baslangic, h.bitis);

const topla = (s: { plan: number; yapilan: number }[]) =>
  s.reduce((t, x) => ({ plan: t.plan + x.plan, yapilan: t.yapilan + x.yapilan }), { plan: 0, yapilan: 0 });
const yuzdesi = (t: { plan: number; yapilan: number }): number | null =>
  t.plan === 0 ? null : (t.yapilan / t.plan) * 100;

/** `kaynaklar`: bir günün görevlerinin okunduğu haftalar. */
function tabloKur(gunler: string[], kaynaklar: (gun: string) => TabloHaftasi[], bugun: string): Tablo {
  const skorlar = new Map<TabloHaftasi, Map<string, { plan: number; yapilan: number }>>();
  const gununSkoru = (k: TabloHaftasi, gun: string) => {
    if (!skorlar.has(k)) {
      const { gunler } = haftaSkoru(k.hafta, k.gorevler, k.bagsiz, bugun);
      skorlar.set(k, new Map(gunler.map((s) => [s.gun, s])));
    }
    return skorlar.get(k)!.get(gun) ?? { plan: 0, yapilan: 0 };
  };

  const dersler = new Map<string, DersSatiri>();
  const sutunlar = gunler.map((gun, no): GunSutunu => {
    const haftalar = kaynaklar(gun);
    for (const { hafta: h, gorevler } of haftalar) {
      for (const g of gorevler) {
        // Haftanın dışında yazılı görev, skordaki gibi en yakın güne sayılır.
        const kendiGunu = g.gun < h.baslangic ? h.baslangic : g.gun > h.bitis ? h.bitis : g.gun;
        if (g.tur !== 'hedef' || kendiGunu !== gun) continue;
        const ders = ortakDers(g.ders);
        if (!dersler.has(ders.anahtar)) {
          dersler.set(ders.anahtar, { ...ders, kutular: gunler.map((): KutuHali => 'yok') });
        }
        const { kutular } = dersler.get(ders.anahtar)!;
        const bitmemis: KutuHali = gun < bugun ? 'bitmedi' : 'bekliyor';
        if (!g.yapildi) kutular[no] = bitmemis;
        else if (kutular[no] === 'yok') kutular[no] = 'bitti';
      }
    }
    const toplam = topla(haftalar.map((k) => gununSkoru(k, gun)));
    return { gun, ...toplam, yuzde: gun > bugun ? null : yuzdesi(toplam) };
  });
  return { sutunlar, satirlar: [...dersler.values()].sort(dersSirasi) };
}

export const haftaTablosu = (k: TabloHaftasi, bugun: string): Tablo =>
  tabloKur(haftaGunleri(k.hafta), () => [k], bugun);

/** Bugüne kadarki plan ve yapılan iş. */
export function buguneKadar({ sutunlar }: Tablo, bugun: string) {
  const toplam = topla(sutunlar.filter((s) => s.gun <= bugun));
  return { ...toplam, yuzde: yuzdesi(toplam) };
}

// ---- Ay: YYYY-AA ----

export const ayinGunleri = (ay: string): string[] => {
  const ilk = `${ay}-01`;
  return gunleri(ilk, tarihEkle(ayEkle(ay, 1) + '-01', -1));
};

export function ayEkle(ay: string, adet: number): string {
  const [yil, no] = ay.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(yil, no - 1 + adet, 1)).toISOString().slice(0, 7);
}

/**
 * Günün işlerinin okunduğu haftalar, ilki günün sahibi. Sahibi en geç başlayan, aynı gün başlayanlardan en geç
 * biten haftadır (`gununHaftasi` ile aynı sıra). İç içe girmiş haftalarda aynı plan iki kez sayılmasın diye
 * öbürü yalnızca gerçek ortak Cumartesi'de eklenir: onun son günü, sahibinin ilk günüdür.
 */
export function gununHaftalari(haftalar: Hafta[], gun: string): Hafta[] {
  const sirali = haftalar
    .filter((h) => icinde(h, gun))
    .sort((a, b) => a.baslangic.localeCompare(b.baslangic) || a.bitis.localeCompare(b.bitis));
  const sahibi = sirali.at(-1);
  if (!sahibi) return [];
  const biten = sahibi.baslangic === gun ? sirali.filter((h) => h.baslangic < gun && h.bitis === gun).at(-1) : null;
  return biten ? [sahibi, biten] : [sahibi];
}

/** Ayın sayıları için okunması gereken haftalar. */
export const ayinHaftalari = (haftalar: Hafta[], ay: string): Hafta[] => [
  ...new Set(ayinGunleri(ay).flatMap((gun) => gununHaftalari(haftalar, gun))),
];

export function ayTablosu(ay: string, haftalar: TabloHaftasi[], bugun: string): Tablo {
  const planlar = haftalar.map((k) => k.hafta);
  return tabloKur(
    ayinGunleri(ay),
    (gun) => gununHaftalari(planlar, gun).map((h) => haftalar.find((k) => k.hafta === h)!),
    bugun,
  );
}

/** Başlamış haftaların çizgileri; her gün tek haftanın çizgisindedir. */
export function haftaCizgileri(ay: string, haftalar: TabloHaftasi[], bugun: string): HaftaCizgisi[] {
  const planlar = haftalar.map((k) => k.hafta);
  const cizgiler: HaftaCizgisi[] = [];
  ayinGunleri(ay).forEach((gun, i) => {
    const sahibi = gununHaftalari(planlar, gun)[0];
    if (!sahibi || sahibi.baslangic > bugun) return;
    const onceki = cizgiler.at(-1);
    if (onceki?.hafta === sahibi.id && onceki.son === i) onceki.son = i + 1;
    else {
      const k = haftalar.find((x) => x.hafta === sahibi)!;
      cizgiler.push({ hafta: sahibi.id, ilk: i + 1, son: i + 1, yuzde: buguneKadar(haftaTablosu(k, bugun), bugun).yuzde });
    }
  });
  return cizgiler;
}

/** Bugüne kadar hiç kutusu olmayan ders listede yoktur. */
export function dersOzetleri({ sutunlar, satirlar }: Tablo, bugun: string): DersOzeti[] {
  return satirlar.flatMap(({ anahtar, ad, kutular }) => {
    let biten = 0;
    let kutu = 0;
    let dizi = 0;
    let ustUste = 0;
    sutunlar.forEach(({ gun }, i) => {
      if (gun > bugun || kutular[i] === 'yok') return;
      kutu++;
      if (kutular[i] === 'bitti') {
        biten++;
        dizi++;
        ustUste = Math.max(ustUste, dizi);
      } else if (gun < bugun) dizi = 0;
    });
    return kutu > 0 ? [{ anahtar, ad, biten, kutu, yuzde: (biten / kutu) * 100, ustUste }] : [];
  });
}
