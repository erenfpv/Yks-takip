import type { Oturum } from './sure';

/**
 * Sunucunun henüz onaylamadığı değişikliklerin günlüğü.
 * Firestore bekleyen yazmaları kendisi saklar; ama uygulama kapanıp açılırsa bir ret
 * kimseye bildirilmez. Bu günlük, reddin sessizce geçmemesi içindir.
 */
export interface Girdi {
  tur: 'yaz' | 'sil';
  oturum: Oturum;
}

type Kutu = 'bekleyen' | 'reddedilen';

const bellek = new Map<string, Girdi[]>();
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
  bellek.delete(a);
  const liste = degistir(oku(kutu, uid));
  bellek.set(a, liste);
  try {
    localStorage.setItem(a, JSON.stringify(liste));
  } catch {
    // Depolama kapalıysa günlük bu oturum boyunca bellekte tutulur.
  }
  dinleyiciler.forEach((d) => d());
}

export function bekleyeneEkle(uid: string, girdi: Girdi): void {
  yaz('bekleyen', uid, (l) => [...l, girdi]);
}

export function bekleyendenCikar(uid: string, surum: string): void {
  yaz('bekleyen', uid, (l) => l.filter((g) => g.oturum.surum !== surum));
}

/** Aynı kayıt için yalnızca son ret gösterilir. */
export function reddet(uid: string, girdi: Girdi): void {
  yaz('reddedilen', uid, (l) => [...l.filter((g) => g.oturum.id !== girdi.oturum.id), girdi]);
  bekleyendenCikar(uid, girdi.oturum.surum);
}

export function reddiKapat(uid: string, surum: string): void {
  yaz('reddedilen', uid, (l) => l.filter((g) => g.oturum.surum !== surum));
}

export function dinle(geriCagir: () => void): () => void {
  const depo = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith('yks-takip:')) {
      bellek.clear();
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
export function kabulEdildi(girdi: Girdi, sunucu: Oturum | null): boolean {
  if (girdi.tur === 'sil') return sunucu === null;
  if (!sunucu) return false;
  // Kimlikler benzersizdir: kayıt sunucudaysa onu başlatan yazma kabul edilmiştir.
  if (girdi.oturum.onceki === '') return true;
  return sunucu.surum === girdi.oturum.surum || sunucu.onceki === girdi.oturum.surum;
}
