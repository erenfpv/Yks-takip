import { useEffect, useState, useSyncExternalStore } from 'react';
import { dinle, oku, type Girdi } from './gunluk';
import { aciklariDinle, kalanlariDenetle, sonlariDinle, type Dinleme } from './oturumlar';

/** Şu an. Süre hep bundan hesaplanır; sayaç biriktirilmez, uygulama uyusa da doğru kalır. */
export function useSimdi(aralikMs: number): number {
  const [simdi, setSimdi] = useState(Date.now);
  useEffect(() => {
    const yenile = () => setSimdi(Date.now());
    yenile();
    const no = setInterval(yenile, aralikMs);
    document.addEventListener('visibilitychange', yenile);
    return () => {
      clearInterval(no);
      document.removeEventListener('visibilitychange', yenile);
    };
  }, [aralikMs]);
  return simdi;
}

export function useCevrimici(): boolean {
  return useSyncExternalStore(
    (degisti) => {
      window.addEventListener('online', degisti);
      window.addEventListener('offline', degisti);
      return () => {
        window.removeEventListener('online', degisti);
        window.removeEventListener('offline', degisti);
      };
    },
    () => navigator.onLine,
  );
}

export function useGunluk(kutu: 'bekleyen' | 'reddedilen', uid: string): Girdi[] {
  return useSyncExternalStore(dinle, () => oku(kutu, uid));
}

export function useKayitlar(uid: string, adet: number) {
  const [aciklar, setAciklar] = useState<Dinleme | null>(null);
  const [sonlar, setSonlar] = useState<Dinleme | null>(null);
  const [hata, setHata] = useState(false);

  useEffect(() => {
    const hatali = (e: Error) => {
      console.error(e);
      setHata(true);
    };
    return aciklariDinle(uid, setAciklar, hatali);
  }, [uid]);

  useEffect(() => {
    const hatali = (e: Error) => {
      console.error(e);
      setHata(true);
    };
    return sonlariDinle(uid, adet, setSonlar, hatali);
  }, [uid, adet]);

  // Önceki açılıştan kalan değişiklikler kabul edildi mi? Bağlantı yarıda koparsa yeniden bakılır.
  useEffect(() => {
    const bak = () => kalanlariDenetle(uid).catch((e) => console.warn(e));
    void bak();
    window.addEventListener('online', bak);
    return () => window.removeEventListener('online', bak);
  }, [uid]);

  return { aciklar, sonlar, hata };
}
