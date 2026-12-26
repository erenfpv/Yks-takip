import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  waitForPendingWrites,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Alan } from './dersler';
import type { OturumGirdisi } from './gunluk';
import { durdurmaSonucu, sureyiUygula, type Oturum } from './sure';
import { gonder, yeniKimlik } from './yazma';

const oturumlar = (uid: string) => collection(db, 'kullanicilar', uid, 'oturumlar');
const oturumBelgesi = (uid: string, id: string) => doc(db, 'kullanicilar', uid, 'oturumlar', id);

function cevir(id: string, v: DocumentData): Oturum {
  return {
    id,
    dersId: v.dersId,
    baslangic: (v.baslangic as Timestamp).toMillis(),
    bitis: v.bitis ? (v.bitis as Timestamp).toMillis() : null,
    durum: v.durum,
    surum: v.surum,
    onceki: v.onceki,
  };
}

function belgeye(o: Oturum) {
  return {
    dersId: o.dersId,
    baslangic: Timestamp.fromMillis(o.baslangic),
    bitis: o.bitis === null ? null : Timestamp.fromMillis(o.bitis),
    durum: o.durum,
    surum: o.surum,
    onceki: o.onceki,
  };
}

export function baslat(uid: string, dersId: string): Promise<boolean> {
  const o: Oturum = {
    id: yeniKimlik(),
    dersId,
    baslangic: Date.now(),
    bitis: null,
    durum: 'acik',
    surum: yeniKimlik(),
    onceki: '',
  };
  return gonder(uid, { tur: 'yaz', oturum: o }, setDoc(oturumBelgesi(uid, o.id), belgeye(o)));
}

function guncelle(uid: string, eski: Oturum, degisen: Partial<Oturum>): Promise<boolean> {
  const o: Oturum = { ...eski, ...degisen, surum: yeniKimlik(), onceki: eski.surum };
  return gonder(uid, { tur: 'yaz', oturum: o }, updateDoc(oturumBelgesi(uid, o.id), belgeye(o)));
}

export function durdur(uid: string, o: Oturum): Promise<boolean> {
  return guncelle(uid, o, durdurmaSonucu(o.baslangic, Date.now()));
}

export function onayla(uid: string, o: Oturum): Promise<boolean> {
  return guncelle(uid, o, { durum: 'tamam' });
}

/** `sure` null ise saatlere dokunulmaz, yalnızca ders değişir. */
export function duzelt(uid: string, o: Oturum, dersId: string, sure: number | null): void {
  const saatler =
    sure === null || o.bitis === null ? {} : sureyiUygula(o.baslangic, o.bitis, sure, Date.now());
  void guncelle(uid, o, { dersId, ...saatler, durum: 'tamam' });
}

/** Önce işaretler, sonra siler: işaret bayat ekrandan geldiyse sunucu ikisini de reddeder. */
export function sil(uid: string, o: Oturum): void {
  const girdi: OturumGirdisi = { tur: 'sil', oturum: { ...o, surum: yeniKimlik(), onceki: o.surum } };
  const belge = oturumBelgesi(uid, o.id);
  const isaret = updateDoc(belge, belgeye({ ...girdi.oturum, durum: 'siliniyor' }));
  void gonder(uid, girdi, Promise.all([isaret, deleteDoc(belge)]));
}

export interface Dinleme {
  oturumlar: Oturum[];
  /** Sunucudan doğrulanmamış, cihazdaki kopyadan gelen veri. */
  onbellekten: boolean;
}

/** Çalışan ve onay bekleyen kayıtlar. */
export function aciklariDinle(uid: string, al: (d: Dinleme) => void, hata: (e: Error) => void) {
  return onSnapshot(
    query(oturumlar(uid), where('durum', 'in', ['acik', 'onay'])),
    { includeMetadataChanges: true },
    (s) =>
      al({
        oturumlar: s.docs.map((d) => cevir(d.id, d.data())).sort((a, b) => a.baslangic - b.baslangic),
        onbellekten: s.metadata.fromCache,
      }),
    hata,
  );
}

/** En yeni kayıtlar. `adet`ten fazlası varsa bir fazlası gelir; "daha var" böyle anlaşılır. */
export function sonlariDinle(
  uid: string,
  adet: number,
  al: (d: Dinleme) => void,
  hata: (e: Error) => void,
) {
  return onSnapshot(
    query(oturumlar(uid), orderBy('baslangic', 'desc'), limit(adet + 1)),
    { includeMetadataChanges: true },
    (s) =>
      al({
        oturumlar: s.docs.map((d) => cevir(d.id, d.data())),
        onbellekten: s.metadata.fromCache,
      }),
    hata,
  );
}

export type ProfilDurumu =
  | { tur: 'bekliyor'; cevrimdisi: boolean }
  | { tur: 'yok' }
  | { tur: 'var'; alan: Alan }
  | { tur: 'hata' };

export function profiliDinle(uid: string, al: (p: ProfilDurumu) => void) {
  return onSnapshot(
    doc(db, 'kullanicilar', uid),
    { includeMetadataChanges: true },
    (b) => {
      if (b.exists()) al({ tur: 'var', alan: b.data().alan });
      else if (b.metadata.fromCache) al({ tur: 'bekliyor', cevrimdisi: true });
      else al({ tur: 'yok' });
    },
    () => al({ tur: 'hata' }),
  );
}

/** İşlem (transaction) sunucuda biter: kod yanlışsa cihazda sahte bir profil oluşmaz. */
export async function profilOlustur(uid: string, alan: Alan, davetKodu: string): Promise<void> {
  const belge = doc(db, 'kullanicilar', uid);
  await runTransaction(db, async (t) => {
    if ((await t.get(belge)).exists()) return;
    t.set(belge, { alan, davetKodu, olusturma: serverTimestamp() });
  });
}

/** Bütün yazmalar verilen sürede sunucuya ulaştı mı? */
export async function hepsiGonderildi(sureMs: number): Promise<boolean> {
  return Promise.race([
    waitForPendingWrites(db).then(
      () => true,
      () => false,
    ),
    new Promise<boolean>((bitir) => setTimeout(() => bitir(false), sureMs)),
  ]);
}
