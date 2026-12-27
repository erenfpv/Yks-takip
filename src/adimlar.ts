import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { adimVerisi, type Adim, type AdimVerisi } from './adim';
import { db } from './firebase';
import { adimMi, oku } from './gunluk';
import { HEDEF_YUZDE } from './skor';
import { gonder, yeniKimlik } from './yazma';

/** Yol haritası ve grafikteki hedef çizgisi. İkisi de haftalardan bağımsızdır. */

const adimBelgesi = (uid: string, id: string) => doc(db, 'kullanicilar', uid, 'adimlar', id);
const grafikAyari = (uid: string) => doc(db, 'kullanicilar', uid, 'ayarlar', 'grafik');

const belgeye = ({ id: _, ...alanlar }: Adim) => alanlar;

export function adimlariDinle(uid: string, al: (liste: Adim[], onbellekten: boolean) => void, hata: (e: Error) => void) {
  return onSnapshot(
    collection(db, 'kullanicilar', uid, 'adimlar'),
    { includeMetadataChanges: true },
    (s) =>
      al(
        s.docs.map((d) => ({ ...(d.data() as Omit<Adim, 'id'>), id: d.id })).filter((a) => a.durum === 'tamam'),
        s.metadata.fromCache,
      ),
    hata,
  );
}

/** Her ad ayrı bir adım olur; öbür bilgileri ortaktır. */
export function adimlariEkle(uid: string, adlar: string[], ortak: Omit<AdimVerisi, 'ad'>, varOlan: Adim[]): void {
  const ilk = Math.max(0, ...varOlan.map((a) => a.sira)) + 1;
  adlar.forEach((ad, i) => {
    const a: Adim = { ...ortak, ad, id: yeniKimlik(), sira: ilk + i, durum: 'tamam', surum: yeniKimlik(), onceki: '' };
    void gonder(uid, { tur: 'yaz', adim: a, temel: null }, setDoc(adimBelgesi(uid, a.id), belgeye(a)));
  });
}

export function adimDegistir(uid: string, eski: Adim, degisen: Partial<AdimVerisi>): Promise<boolean> {
  const a: Adim = { ...eski, ...degisen, surum: yeniKimlik(), onceki: eski.surum };
  // Daha gönderilmemiş bir değişikliğin üstüne yazılıyorsa birlikte reddedilirler: karşılaştırma ilkinin
  // öncesiyle yapılır.
  const dayandigi = oku('bekleyen', uid).filter(adimMi).find((g) => g.adim.surum === eski.surum);
  const temel = dayandigi?.temel ?? adimVerisi(eski);
  return gonder(uid, { tur: 'yaz', adim: a, temel }, updateDoc(adimBelgesi(uid, a.id), belgeye(a)));
}

/** Önce işaretler, sonra siler: işaret bayat ekrandan geldiyse sunucu ikisini de reddeder. */
export function adimSil(uid: string, eski: Adim): void {
  const a: Adim = { ...eski, surum: yeniKimlik(), onceki: eski.surum };
  const belge = adimBelgesi(uid, a.id);
  const islem = Promise.all([updateDoc(belge, { ...belgeye(a), durum: 'siliniyor' }), deleteDoc(belge)]);
  void gonder(uid, { tur: 'sil', adim: a, temel: null }, islem);
}

export function hedefiDinle(uid: string, al: (yuzde: number, onbellekten: boolean) => void, hata: (e: Error) => void) {
  return onSnapshot(
    grafikAyari(uid),
    { includeMetadataChanges: true },
    (b) => al((b.data()?.hedef as number | undefined) ?? HEDEF_YUZDE, b.metadata.fromCache || b.metadata.hasPendingWrites),
    hata,
  );
}

/** Kayıt değil tercihtir: damgasızdır, son yazılan geçerlidir. */
export const hedefiYaz = (uid: string, hedef: number): Promise<void> => setDoc(grafikAyari(uid), { hedef });
