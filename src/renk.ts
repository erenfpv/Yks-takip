import { useSyncExternalStore } from 'react';

export type Renk = 'ahududu' | 'cam';

/** `zemin`: telefonun üst çubuğu için; stil.css'teki --zemin ile aynıdır. */
export const RENKLER: { id: Renk; ad: string; tur: string; zemin: string }[] = [
  { id: 'ahududu', ad: 'Ahududu', tur: 'Açık', zemin: '#FBEFEF' },
  { id: 'cam', ad: 'Çam', tur: 'Koyu', zemin: '#0E211B' },
];

/** İlk boyamadan önce index.html'deki betik de bunu okur. */
export const RENK_ANAHTARI = 'yks-takip:renk';

const dinleyenler = new Set<() => void>();

export const renkOku = (): Renk => (document.documentElement.dataset.renk === 'cam' ? 'cam' : 'ahududu');

/** Yalnızca renk değişkenleri değişir; hiçbir parça yeniden kurulmaz, kronometre ve yarım yazı yerinde kalır. */
export function renkSec(renk: Renk) {
  document.documentElement.dataset.renk = renk;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', RENKLER.find((r) => r.id === renk)!.zemin);
  try {
    localStorage.setItem(RENK_ANAHTARI, renk);
  } catch {
    // Depolama kapalıysa seçim bu açılış boyunca geçerlidir.
  }
  dinleyenler.forEach((d) => d());
}

export function useRenk(): Renk {
  return useSyncExternalStore((degisti) => {
    dinleyenler.add(degisti);
    return () => dinleyenler.delete(degisti);
  }, renkOku);
}
