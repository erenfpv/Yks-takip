import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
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
import { bekleyendenCikar, bekleyeneEkle, kabulEdildi, oku, reddet, type Girdi } from './gunluk';
import { durdurmaSonucu, sureyiUygula, type Oturum } from './sure';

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

/** Rastgele, benzersiz kimlik. */
const yeniKimlik = () => doc(collection(db, '_')).id;

/**
 * Yazma hemen cihaza işlenir; dönen söz ancak sunucu yanıt verince tamamlanır.
 * Bu yüzden ekran bunu beklemez. Sonuç false ise yazma kabul edilmemiştir.
 */
async function gonder(uid: string, girdi: Girdi, islem: Promise<unknown>): Promise<boolean> {
  bekleyeneEkle(uid, girdi);
  try {
    await islem;
    bekleyendenCikar(uid, girdi.oturum.surum);
    return true;
  } catch (hata) {
    console.error(hata);
    const kod = (hata as { code?: unknown } | null)?.code;
    if (kod === 'permission-denied' || kod === 'not-found') {
      // Sunucunun reddi kesin olmayabilir: yazma önceden kabul edilmiş, yanıtı yolda kaybolmuş
      // olabilir. Sunucudaki kayda bakılır.
      kalanlariDenetle(uid).catch((e) => console.warn(e));
    } else {
      // Yazma cihaza bile kaydedilemedi (depo dolu ya da hatalı): hemen bildirilir.
      reddet(uid, girdi);
    }
    return false;
  }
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
  const girdi: Girdi = { tur: 'sil', oturum: { ...o, surum: yeniKimlik(), onceki: o.surum } };
  const belge = oturumBelgesi(uid, o.id);
  const isaret = updateDoc(belge, belgeye({ ...girdi.oturum, durum: 'siliniyor' }));
  void gonder(uid, girdi, Promise.all([isaret, deleteDoc(belge)]));
}

/**
 * Sonucu bilinmeyen değişiklikleri (önceki açılıştan kalan ya da reddedilmiş görünen)
 * sunucudaki kayıtla karşılaştırır. İnternet yoksa waitForPendingWrites bekler; bağlantı gelince devam eder.
 */
export async function kalanlariDenetle(uid: string): Promise<void> {
  const kalan = oku('bekleyen', uid);
  if (kalan.length === 0) return;
  await waitForPendingWrites(db);

  const sonGirdi = new Map<string, Girdi>();
  for (const g of kalan) sonGirdi.set(g.oturum.id, g);

  for (const [id, girdi] of sonGirdi) {
    const surumler = kalan.filter((g) => g.oturum.id === id).map((g) => g.oturum.surum);
    // Günlükten çıktıysa sonucu zaten belli; yeni bir değişiklik eklendiyse sonucu o belirler.
    const sonucuBelirsiz = () => {
      const simdiki = oku('bekleyen', uid).filter((g) => g.oturum.id === id);
      return simdiki.length > 0 && simdiki.every((g) => surumler.includes(g.oturum.surum));
    };
    if (sonucuBelirsiz()) {
      const belge = await getDocFromServer(oturumBelgesi(uid, id));
      const sunucu = belge.exists() ? cevir(id, belge.data()) : null;
      if (sonucuBelirsiz() && !kabulEdildi(girdi, sunucu)) reddet(uid, girdi);
    }
    for (const s of surumler) bekleyendenCikar(uid, s);
  }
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
