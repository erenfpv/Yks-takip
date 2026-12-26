import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc, type DocumentData } from 'firebase/firestore';
import { tariheGore, type Deneme, type DenemeVerisi } from './deneme';
import { db } from './firebase';
import type { DenemeGirdisi } from './gunluk';
import { gonder, yeniKimlik } from './yazma';

const denemeler = (uid: string) => collection(db, 'kullanicilar', uid, 'denemeler');
const denemeBelgesi = (uid: string, id: string) => doc(db, 'kullanicilar', uid, 'denemeler', id);

function cevir(id: string, v: DocumentData): Deneme {
  return {
    id,
    tur: v.tur,
    tarih: v.tarih,
    ad: v.ad,
    sure: v.sure ?? null,
    not: v.not ?? '',
    sonuclar: v.sonuclar ?? {},
    durum: v.durum,
    surum: v.surum,
    onceki: v.onceki,
  };
}

function belgeye({ id: _, ...alanlar }: Deneme) {
  return alanlar;
}

export function denemeleriDinle(
  uid: string,
  al: (liste: Deneme[], onbellekten: boolean) => void,
  hata: (e: Error) => void,
) {
  return onSnapshot(
    denemeler(uid),
    { includeMetadataChanges: true },
    (s) =>
      al(
        s.docs
          .map((d) => cevir(d.id, d.data()))
          .filter((d) => d.durum === 'tamam')
          .sort(tariheGore),
        s.metadata.fromCache,
      ),
    hata,
  );
}

export function denemeEkle(uid: string, veri: DenemeVerisi): void {
  const d: Deneme = { ...veri, id: yeniKimlik(), durum: 'tamam', surum: yeniKimlik(), onceki: '' };
  void gonder(uid, { tur: 'yaz', deneme: d }, setDoc(denemeBelgesi(uid, d.id), belgeye(d)));
}

/** `eski`, formun açıldığı andaki hal: arada başka cihaz değiştirdiyse sunucu bunu reddeder. */
export function denemeGuncelle(uid: string, eski: Deneme, veri: DenemeVerisi): void {
  const d: Deneme = { ...eski, ...veri, surum: yeniKimlik(), onceki: eski.surum };
  void gonder(uid, { tur: 'yaz', deneme: d }, updateDoc(denemeBelgesi(uid, d.id), belgeye(d)));
}

/** Önce işaretler, sonra siler: işaret bayat ekrandan geldiyse sunucu ikisini de reddeder. */
export function denemeSil(uid: string, eski: Deneme): void {
  const girdi: DenemeGirdisi = { tur: 'sil', deneme: { ...eski, surum: yeniKimlik(), onceki: eski.surum } };
  const belge = denemeBelgesi(uid, eski.id);
  const isaret = updateDoc(belge, belgeye({ ...girdi.deneme, durum: 'siliniyor' }));
  void gonder(uid, girdi, Promise.all([isaret, deleteDoc(belge)]));
}
