import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  waitForPendingWrites,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  adresi,
  bekleyendenCikar,
  bekleyeneEkle,
  denemeMi,
  gosterilecekRetler,
  kabulEdildi,
  kabulEdilmeyenler,
  kabulYaz,
  kayitOf,
  oku,
  oturumMu,
  programMi,
  reddet,
  yeri,
  type Girdi,
} from './gunluk';

/** Rastgele, benzersiz kimlik. */
export const yeniKimlik = () => doc(collection(db, '_')).id;

const hataKodu = (hata: unknown) => (hata as { code?: unknown } | null)?.code;

const belgesi = (uid: string, g: Girdi) => doc(db, 'kullanicilar', uid, yeri(g), kayitOf(g).id);

/** Günlük girdisiyle birlikte bir yazma. */
export interface Yazim {
  girdi: Girdi;
  ekle: (yazim: WriteBatch) => void;
}

/** Hepsi tek seferde gider: biri reddedilirse hiçbiri olmaz. */
export async function birlikteGonder(uid: string, yazimlar: Yazim[]): Promise<boolean> {
  const b = writeBatch(db);
  for (const y of yazimlar) y.ekle(b);
  const islem = b.commit();
  const sonuclar = await Promise.all(yazimlar.map((y) => gonder(uid, y.girdi, islem)));
  return sonuclar.every(Boolean);
}

/**
 * Yazma hemen cihaza işlenir; dönen söz ancak sunucu yanıt verince tamamlanır.
 * Bu yüzden ekran bunu beklemez. Sonuç false ise yazma kabul edilmemiştir.
 */
export async function gonder(uid: string, girdi: Girdi, islem: Promise<unknown>): Promise<boolean> {
  bekleyeneEkle(uid, girdi);
  try {
    await islem;
    kabulYaz(uid, kayitOf(girdi).surum);
    return true;
  } catch (hata) {
    console.error(hata);
    const kod = hataKodu(hata);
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

/**
 * Sonucu bilinmeyen değişiklikleri (önceki açılıştan kalan ya da reddedilmiş görünen)
 * sunucudaki kayıtla karşılaştırır. İnternet yoksa waitForPendingWrites bekler; bağlantı gelince devam eder.
 */
export async function kalanlariDenetle(uid: string): Promise<void> {
  const kalan = oku('bekleyen', uid);
  if (kalan.length === 0) return;
  await waitForPendingWrites(db);

  const sonGirdi = new Map<string, Girdi>();
  for (const g of kalan) sonGirdi.set(adresi(g), g);

  for (const [adres, girdi] of sonGirdi) {
    try {
      await birKaydiDenetle(uid, adres, girdi, kalan);
    } catch (e) {
      // Bir kaydın denetlenememesi ötekileri durdurmaz; günlükte kalır, sonra yeniden bakılır.
      console.warn(e);
    }
  }
}

async function birKaydiDenetle(uid: string, adres: string, girdi: Girdi, kalan: Girdi[]): Promise<void> {
  const surumler = kalan.filter((g) => adresi(g) === adres).map((g) => kayitOf(g).surum);
  const bekleyenler = () => oku('bekleyen', uid).filter((g) => adresi(g) === adres);

  if (programMi(girdi)) {
    if (!bekleyenler().some((g) => surumler.includes(kayitOf(g).surum))) return;
    const kabulMu = await sunucuyaSor(uid, girdi);
    for (const g of kabulEdilmeyenler(bekleyenler().filter(programMi), kabulMu)) {
      // Denetim başladıktan sonra eklenenin sonucu daha belli değildir.
      if (surumler.includes(g.program.surum)) reddet(uid, g);
    }
  } else {
    const retler = (kabulMu: (g: Girdi) => boolean) => gosterilecekRetler(bekleyenler(), surumler, kabulMu);
    // Günlükten çıktıysa sonucu zaten belli; sunucuya sormaya gerek yok.
    if (retler(() => false).length > 0) {
      const kabulMu = await sunucuyaSor(uid, girdi);
      for (const g of retler(kabulMu)) reddet(uid, g);
    }
  }
  for (const s of surumler) bekleyendenCikar(uid, s);
}

/** Sunucudaki kayda bakar; dönen işlev bir değişikliğin kabul edilip edilmediğini söyler. */
async function sunucuyaSor(uid: string, girdi: Girdi): Promise<(g: Girdi) => boolean> {
  try {
    const belge = belgesi(uid, girdi);
    let v = (await getDocFromServer(belge)).data();
    // Silme iki yazmadır (işaretle, sil). Uygulama tam arada kapandıysa yalnız işaret gitmiştir: silme tamamlanır.
    if (girdi.tur === 'sil' && v?.durum === 'siliniyor' && v.surum === kayitOf(girdi).surum) {
      await deleteDoc(belge).catch((e) => console.warn(e));
      // Denemeyle birlikte işaretlenen analizi de gider; öbür kayıtta karşılığı yoktur.
      if (denemeMi(girdi)) {
        await deleteDoc(doc(db, 'kullanicilar', uid, 'analizler', girdi.deneme.id)).catch((e) => console.warn(e));
      }
      v = (await getDocFromServer(belge)).data();
    }
    return (g) => kabulEdildi(g, v ? { surum: v.surum, onceki: v.onceki } : null);
  } catch (e) {
    // Kronometre dışındaki kayıt okunamıyorsa kural metni eskidir: yazma da kabul edilmemiştir.
    // O sırada hesaptan çıkıldıysa okuma bu yüzden reddedilir; sonuç bilinmez.
    const girisli = auth.currentUser?.uid === uid;
    if (oturumMu(girdi) || !girisli || hataKodu(e) !== 'permission-denied') throw e;
    return () => false;
  }
}
