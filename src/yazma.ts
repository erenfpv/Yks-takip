import { collection, doc, getDocFromServer, waitForPendingWrites } from 'firebase/firestore';
import { auth, db } from './firebase';
import { bekleyendenCikar, bekleyeneEkle, kabulEdildi, kayitOf, oku, reddet, type Girdi } from './gunluk';

/** Rastgele, benzersiz kimlik. */
export const yeniKimlik = () => doc(collection(db, '_')).id;

const hataKodu = (hata: unknown) => (hata as { code?: unknown } | null)?.code;

function belgesi(uid: string, g: Girdi) {
  return doc(db, 'kullanicilar', uid, 'deneme' in g ? 'denemeler' : 'oturumlar', kayitOf(g).id);
}

/**
 * Yazma hemen cihaza işlenir; dönen söz ancak sunucu yanıt verince tamamlanır.
 * Bu yüzden ekran bunu beklemez. Sonuç false ise yazma kabul edilmemiştir.
 */
export async function gonder(uid: string, girdi: Girdi, islem: Promise<unknown>): Promise<boolean> {
  bekleyeneEkle(uid, girdi);
  try {
    await islem;
    bekleyendenCikar(uid, kayitOf(girdi).surum);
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
  for (const g of kalan) sonGirdi.set(kayitOf(g).id, g);

  for (const [id, girdi] of sonGirdi) {
    try {
      await birKaydiDenetle(uid, id, girdi, kalan);
    } catch (e) {
      // Bir kaydın denetlenememesi ötekileri durdurmaz; günlükte kalır, sonra yeniden bakılır.
      console.warn(e);
    }
  }
}

async function birKaydiDenetle(uid: string, id: string, girdi: Girdi, kalan: Girdi[]): Promise<void> {
  const surumler = kalan.filter((g) => kayitOf(g).id === id).map((g) => kayitOf(g).surum);
  // Günlükten çıktıysa sonucu zaten belli; yeni bir değişiklik eklendiyse sonucu o belirler.
  const sonucuBelirsiz = () => {
    const simdiki = oku('bekleyen', uid).filter((g) => kayitOf(g).id === id);
    return simdiki.length > 0 && simdiki.every((g) => surumler.includes(kayitOf(g).surum));
  };
  if (sonucuBelirsiz()) {
    let kabul: boolean;
    try {
      const belge = await getDocFromServer(belgesi(uid, girdi));
      const v = belge.data();
      kabul = kabulEdildi(girdi, v ? { surum: v.surum, onceki: v.onceki } : null);
    } catch (e) {
      // Denemeler okunamıyorsa kural metni eskidir: yazma da kabul edilmemiştir.
      // O sırada hesaptan çıkıldıysa okuma bu yüzden reddedilir; sonuç bilinmez.
      const girisli = auth.currentUser?.uid === uid;
      if (!('deneme' in girdi) || !girisli || hataKodu(e) !== 'permission-denied') throw e;
      kabul = false;
    }
    if (sonucuBelirsiz() && !kabul) reddet(uid, girdi);
  }
  for (const s of surumler) bekleyendenCikar(uid, s);
}
