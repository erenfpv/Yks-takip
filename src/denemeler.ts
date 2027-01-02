import type { Analiz } from './analiz';
import { collection, doc, onSnapshot, setDoc, updateDoc, writeBatch, type DocumentData } from 'firebase/firestore';
import { tariheGore, type Deneme, type DenemeVerisi } from './deneme';
import { db } from './firebase';
import type { DenemeGirdisi } from './gunluk';
import { birlikteSilme } from './kayitlar';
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

/** Reddedilmiş deneme yeniden ekleniyorsa kimliği değişmez: kaçan soruları ona bağlıdır. */
export function denemeEkle(uid: string, { tur, tarih, ad, sure, not, sonuclar }: DenemeVerisi, id = yeniKimlik()): string {
  const d: Deneme = { ...{ tur, tarih, ad, sure, not, sonuclar }, id, durum: 'tamam', surum: yeniKimlik(), onceki: '' };
  void gonder(uid, { tur: 'yaz', deneme: d }, setDoc(denemeBelgesi(uid, d.id), belgeye(d)));
  return d.id;
}

/** `eski`, formun açıldığı andaki hal: arada başka cihaz değiştirdiyse sunucu bunu reddeder. */
export function denemeGuncelle(uid: string, eski: Deneme, veri: DenemeVerisi): void {
  const d: Deneme = { ...eski, ...veri, surum: yeniKimlik(), onceki: eski.surum };
  void gonder(uid, { tur: 'yaz', deneme: d }, updateDoc(denemeBelgesi(uid, d.id), belgeye(d)));
}

/**
 * Önce işaretler, sonra siler: işaret bayat ekrandan geldiyse sunucu ikisini de reddeder. Kaçan soruları
 * denemeyle aynı anda gider; biri reddedilirse ikisi de kalır.
 */
export function denemeSil(uid: string, eski: Deneme, analiz: Analiz | null): void {
  const girdi: DenemeGirdisi = { tur: 'sil', deneme: { ...eski, surum: yeniKimlik(), onceki: eski.surum } };
  const belge = denemeBelgesi(uid, eski.id);
  const analizi = analiz && birlikteSilme(uid, 'analizler', analiz);
  const isaret = writeBatch(db).update(belge, belgeye({ ...girdi.deneme, durum: 'siliniyor' }));
  analizi?.isaret.ekle(isaret);
  const silme = writeBatch(db).delete(belge);
  analizi?.silme(silme);
  const islem = Promise.all([isaret.commit(), silme.commit()]);
  if (analizi) void gonder(uid, analizi.isaret.girdi, islem);
  void gonder(uid, girdi, islem);
}
