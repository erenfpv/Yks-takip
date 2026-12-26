import type { Deneme } from './deneme';
import type { Oturum } from './sure';

/**
 * Sunucunun henüz onaylamadığı değişikliklerin günlüğü.
 * Firestore bekleyen yazmaları kendisi saklar; ama uygulama kapanıp açılırsa bir ret
 * kimseye bildirilmez. Bu günlük, reddin sessizce geçmemesi içindir.
 */
export type OturumGirdisi = { tur: 'yaz' | 'sil'; oturum: Oturum };
export type DenemeGirdisi = { tur: 'yaz' | 'sil'; deneme: Deneme };
export type Girdi = OturumGirdisi | DenemeGirdisi;

export const oturumMu = (g: Girdi): g is OturumGirdisi => 'oturum' in g;
export const denemeMi = (g: Girdi): g is DenemeGirdisi => 'deneme' in g;
export const kayitOf = (g: Girdi): Oturum | Deneme => (denemeMi(g) ? g.deneme : g.oturum);

type Kutu = 'bekleyen' | 'reddedilen';

const bellek = new Map<string, Girdi[]>();
/** Diske yazılamayan günlükler; bunların geçerli hali bellektekidir. */
const yazilamayan = new Set<string>();
const dinleyiciler = new Set<() => void>();
const BOS: Girdi[] = [];

function anahtar(kutu: Kutu, uid: string): string {
  return `yks-takip:${kutu}:${uid}`;
}

function cozumle(metin: string | null): Girdi[] {
  try {
    const deger: unknown = JSON.parse(metin ?? '[]');
    return Array.isArray(deger) ? (deger as Girdi[]) : BOS;
  } catch {
    return BOS;
  }
}

export function oku(kutu: Kutu, uid: string): Girdi[] {
  const a = anahtar(kutu, uid);
  let liste = bellek.get(a);
  if (!liste) {
    try {
      liste = cozumle(localStorage.getItem(a));
    } catch {
      liste = BOS;
    }
    bellek.set(a, liste);
  }
  return liste;
}

function yaz(kutu: Kutu, uid: string, degistir: (liste: Girdi[]) => Girdi[]): void {
  const a = anahtar(kutu, uid);
  // Başka sekme de yazmış olabilir; önce diskteki son hali al.
  if (!yazilamayan.has(a)) bellek.delete(a);
  const liste = degistir(oku(kutu, uid));
  bellek.set(a, liste);
  try {
    localStorage.setItem(a, JSON.stringify(liste));
    yazilamayan.delete(a);
  } catch {
    yazilamayan.add(a);
    // Depolama kapalıysa günlük bu oturum boyunca bellekte tutulur.
  }
  dinleyiciler.forEach((d) => d());
}

export function bekleyeneEkle(uid: string, girdi: Girdi): void {
  yaz('bekleyen', uid, (l) => [...l, girdi]);
}

export function bekleyendenCikar(uid: string, surum: string): void {
  yaz('bekleyen', uid, (l) => l.filter((g) => kayitOf(g).surum !== surum));
}

/**
 * Aynı kayıt için yalnızca son ret gösterilir. Kaydedilemeyen denemeler bunun dışındadır:
 * her birinin sayıları, kullanıcı kapatana kadar durur.
 */
export function reddet(uid: string, girdi: Girdi): void {
  const { id, surum } = kayitOf(girdi);
  const kalir = (g: Girdi) =>
    kayitOf(g).surum !== surum && (kayitOf(g).id !== id || (denemeMi(g) && g.tur === 'yaz'));
  yaz('reddedilen', uid, (l) => [...l.filter(kalir), girdi]);
  bekleyendenCikar(uid, surum);
}

export function reddiKapat(uid: string, surum: string): void {
  yaz('reddedilen', uid, (l) => l.filter((g) => kayitOf(g).surum !== surum));
}

export function dinle(geriCagir: () => void): () => void {
  const depo = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith('yks-takip:')) {
      for (const a of [...bellek.keys()]) if (!yazilamayan.has(a)) bellek.delete(a);
      geriCagir();
    }
  };
  dinleyiciler.add(geriCagir);
  window.addEventListener('storage', depo);
  return () => {
    dinleyiciler.delete(geriCagir);
    window.removeEventListener('storage', depo);
  };
}

/** Sunucudaki kayıt, bu değişikliğin kabul edildiğini gösteriyor mu? */
export function kabulEdildi(girdi: Girdi, sunucu: { surum: string; onceki: string } | null): boolean {
  if (girdi.tur === 'sil') return sunucu === null;
  if (!sunucu) return false;
  // Kimlikler benzersizdir: kayıt sunucudaysa onu başlatan yazma kabul edilmiştir.
  const { surum, onceki } = kayitOf(girdi);
  if (onceki === '') return true;
  return sunucu.surum === surum || sunucu.onceki === surum;
}
