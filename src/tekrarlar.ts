import { bugunTarihi } from './deneme';
import type { Alan } from './dersler';
import { konuVerisi, type KarneKonusu } from './karne';
import { kayitYaz } from './kayitlar';
import type { Gorev } from './program';
import { ekstraEkle, gorevBitir } from './programlar';
import { tekrarIsi, type TekrarOnerisi } from './tekrar';

export interface KonuSonucu {
  konu: KarneKonusu;
  soru: number;
  dogru: number;
}

/** Konunun çalışıldığı gün; iki gün sonra tekrarı gelir. */
export function calistimYaz(uid: string, k: KarneKonusu): void {
  const v = konuVerisi(k);
  void kayitYaz(uid, 'karne', k.kayit, { ...v, calistim: [...new Set([...v.calistim, bugunTarihi()])].sort() });
}

/** Tekrarı güne Ekstra iş olarak yazar. */
export function tekrarIsiYaz(uid: string, t: TekrarOnerisi, alan: Alan, hafta: string, gun: string, sira: number) {
  const is = tekrarIsi(t, gun, alan);
  ekstraEkle(uid, { ...is, hafta, sira });
  return is;
}

/**
 * Sonuç karneye, konu konu; iş işaretlenmiş olarak güne yazılır. Ayrı ayrı gönderilir: biri reddedilirse
 * öbürleri kaybolmaz. Bir konunun bir günde tek sonucu olur; yeniden yazılırsa düzeltilmiş sayılır.
 */
export function tekrarBitir(
  uid: string,
  alan: Alan,
  t: TekrarOnerisi,
  sonuclar: KonuSonucu[],
  gun: string,
  yer: { is: Gorev } | { hafta: string; sira: number } | null,
): void {
  for (const { konu, soru, dogru } of sonuclar) {
    const v = konuVerisi(konu);
    const tekrarlar = { ...v.tekrarlar, [gun]: { gun, soru, dogru, karma: t.karma } };
    void kayitYaz(uid, 'karne', konu.kayit, { ...v, tekrarlar });
  }
  const soru = sonuclar.reduce((n, s) => n + s.soru, 0);
  if (!yer) return;
  if ('is' in yer) gorevBitir(uid, yer.is, soru);
  else {
    const bitti = { yapildi: true, yapildigiGun: bugunTarihi(), elle: { [gun]: { dk: 0, soru } } };
    ekstraEkle(uid, { ...tekrarIsi(t, gun, alan), ...yer, ...bitti }, 0, soru);
  }
}
