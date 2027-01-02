import { collection, deleteDoc, doc, onSnapshot, updateDoc, type WriteBatch } from 'firebase/firestore';
import type { Analiz, AnalizVerisi } from './analiz';
import { db } from './firebase';
import { kayitMi, oku, type KayitGirdisi, type KayitYeri, type Kayitlar } from './gunluk';
import { birlikteGonder, gonder, yeniKimlik, type Yazim } from './yazma';

/** Öğrenme döngüsünün kayıtları. Hepsi aynı damga ve silme kuralıyla yazılır. */

type Damga = 'durum' | 'surum' | 'onceki';

const belgesi = (uid: string, yer: KayitYeri, id: string) => doc(db, 'kullanicilar', uid, yer, id);

function belgeye<T extends { id: string }>({ id: _, ...alanlar }: T) {
  return alanlar;
}

export function kayitlariDinle<Y extends KayitYeri>(
  uid: string,
  yer: Y,
  al: (liste: Kayitlar[Y][], onbellekten: boolean) => void,
  hata: (e: Error) => void,
) {
  return onSnapshot(
    collection(db, 'kullanicilar', uid, yer),
    { includeMetadataChanges: true },
    (s) =>
      al(
        s.docs.map((d) => ({ ...d.data(), id: d.id }) as Kayitlar[Y]).filter((k) => k.durum === 'tamam'),
        s.metadata.fromCache,
      ),
    hata,
  );
}

/** `eski`: değişikliğin dayandığı hal; kayıt ilk kez açılıyorsa null. */
export function kayitYazimi<Y extends KayitYeri>(
  uid: string,
  yer: Y,
  eski: Kayitlar[Y] | null,
  yeni: Omit<Kayitlar[Y], Damga>,
): Yazim {
  const kayit = { ...yeni, durum: 'tamam', surum: yeniKimlik(), onceki: eski?.surum ?? '' } as Kayitlar[Y];
  // Daha gönderilmemiş bir değişikliğin üstüne yazılıyorsa birlikte reddedilirler: karşılaştırma ilkinin
  // öncesiyle yapılır.
  const dayandigi = eski && oku('bekleyen', uid).filter(kayitMi).find((g) => g.yer === yer && g.kayit.surum === eski.surum);
  const temel = dayandigi ? dayandigi.temel : eski;
  const belge = belgesi(uid, yer, kayit.id);
  return {
    girdi: { tur: 'yaz', yer, kayit, temel } as KayitGirdisi,
    ekle: (b) => (eski ? b.update(belge, belgeye(kayit)) : b.set(belge, belgeye(kayit))),
  };
}

export const kayitYaz = <Y extends KayitYeri>(
  uid: string,
  yer: Y,
  eski: Kayitlar[Y] | null,
  yeni: Omit<Kayitlar[Y], Damga>,
): Promise<boolean> => birlikteGonder(uid, [kayitYazimi(uid, yer, eski, yeni)]);

/** Önce işaretler, sonra siler: işaret bayat ekrandan geldiyse sunucu ikisini de reddeder. */
export function kayitSil<Y extends KayitYeri>(uid: string, yer: Y, eski: Kayitlar[Y]): Promise<boolean> {
  const damga = { surum: yeniKimlik(), onceki: eski.surum };
  const belge = belgesi(uid, yer, eski.id);
  const islem = Promise.all([updateDoc(belge, { durum: 'siliniyor', ...damga }), deleteDoc(belge)]);
  return gonder(uid, { tur: 'sil', yer, kayit: { ...eski, ...damga }, temel: null } as KayitGirdisi, islem);
}

export const analizYaz = (uid: string, denemeId: string, eski: Analiz | null, veri: AnalizVerisi): Promise<boolean> =>
  kayitYaz(uid, 'analizler', eski, { id: denemeId, kacanlar: veri.kacanlar, konular: veri.konular });

/** Denemeyle birlikte giden analizin iki adımlı silmesi. Reddi, denemenin uyarısı bildirir. */
export function analizSilme(uid: string, eski: Analiz): { isaret: Yazim; silme: (b: WriteBatch) => void } {
  const damga = { surum: yeniKimlik(), onceki: eski.surum };
  const belge = belgesi(uid, 'analizler', eski.id);
  return {
    isaret: {
      girdi: { tur: 'sil', yer: 'analizler', kayit: { ...eski, ...damga }, temel: null, sessiz: true },
      ekle: (b) => b.update(belge, { durum: 'siliniyor', ...damga }),
    },
    silme: (b) => b.delete(belge),
  };
}
