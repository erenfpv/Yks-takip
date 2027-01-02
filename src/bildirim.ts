import { doc, getDocFromServer } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { db, uygulama } from './firebase';
import type { DonguDurumu } from './kancalar';
import { kayitSil, kayitYaz } from './kayitlar';

/** Bildirimi açık bir cihaz. Kimliği, cihazın Firebase bildirim kimliğidir. */
export interface Cihaz {
  id: string;
  /** 17.30 */
  aksam: boolean;
  /** 23.00 */
  gece: boolean;
  durum: 'tamam' | 'siliniyor';
  surum: string;
  onceki: string;
}
export type Secim = Pick<Cihaz, 'aksam' | 'gece'>;

/** Bu cihazın bildirim kaydı. Cihazda durur: hesabın öbür cihazları da sunucuda aynı listededir. */
interface Yerel extends Secim {
  id: string;
  /** Aboneliğin açıldığı genel anahtar; değişirse yeniden abone olunur. */
  anahtar: string;
}

const YEREL = (uid: string) => `yks-takip:bildirim:${uid}`;
const KART = 'yks-takip:bildirim-karti';
const BEKLEME = 30_000;

function depoOku(anahtar: string): string | null {
  try {
    return localStorage.getItem(anahtar);
  } catch {
    return null;
  }
}
function depoYaz(anahtar: string, deger: string | null): void {
  try {
    if (deger === null) localStorage.removeItem(anahtar);
    else localStorage.setItem(anahtar, deger);
  } catch {
    // Depolama kapalıysa bilgi bu açılış boyunca geçerlidir.
  }
}
function yerelOku(uid: string): Yerel | null {
  try {
    return JSON.parse(depoOku(YEREL(uid)) ?? 'null') as Yerel | null;
  } catch {
    return null;
  }
}

/** iPad, kendini Mac diye tanıtabilir. */
export const appleMi = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const destekli = (): boolean => 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;

// ---- Firebase'e kayıt ----

async function calisan(): Promise<ServiceWorkerRegistration> {
  const k = await navigator.serviceWorker.getRegistration();
  if (!k) throw new Error('Service worker kurulmamış.');
  return k;
}

/** Firebase'in verdiği genel anahtar. Kullanıcı eklemediyse boştur, Firebase'in ortak anahtarı denenir. */
async function anahtariOku(): Promise<string> {
  const a: unknown = (await getDocFromServer(doc(db, 'genel', 'bildirim'))).data()?.anahtar;
  return typeof a === 'string' ? a.trim() : '';
}

/** Cihazı Firebase'e kaydeder, bildirim kimliğini verir. Kayıt sürüyorsa aynı kimlik döner. */
async function kaydol(vapidKey: string): Promise<string> {
  const { getMessaging, onRegistered, register } = await import('firebase/messaging');
  const serviceWorkerRegistration = await calisan();
  const mesajlasma = getMessaging(uygulama);
  return new Promise((al, olmadi) => {
    onRegistered(mesajlasma, al);
    register(mesajlasma, { serviceWorkerRegistration, ...(vapidKey && { vapidKey }) }).catch(olmadi);
  });
}

/** Aboneliği ve bildirim kimliğini siler: eski kimliğe artık bildirim gelmez, sonraki kayıt baştan başlar. */
async function sifirla(): Promise<void> {
  await (await (await calisan()).pushManager.getSubscription())?.unsubscribe();
  const { deleteInstallations, getInstallations } = await import('firebase/installations');
  await deleteInstallations(getInstallations(uygulama));
}

const sureyle = <T,>(is: Promise<T>, ms = BEKLEME): Promise<T> =>
  Promise.race([is, new Promise<never>((_, olmadi) => setTimeout(() => olmadi(new Error('Süre doldu.')), ms))]);

/** İzin verilince hemen gösterilir. */
async function ornekGoster(): Promise<void> {
  await (await calisan()).showNotification('Örnek bildirim', {
    body: 'Bildirimlerin böyle görünecek.',
    icon: 'icon-192.png',
    tag: 'ornek',
    lang: 'tr',
  });
}

// ---- Ekranın kullandığı ----

export interface BildirimDurumu {
  /**
   * `yok`: tarayıcı desteklemiyor. `ana-ekran`: iPhone'da önce ana ekrana eklenmeli.
   * `reddedildi`: izin telefonun ayarlarından açılmalı.
   */
  hal: 'yok' | 'ana-ekran' | 'reddedildi' | 'kapali' | 'acik';
  /** Açıkken hangi bildirimlerin geleceği. */
  secim: Secim | null;
  /** Açma ya da kapama sürüyor. */
  surer: boolean;
  hata: boolean;
  ac: () => void;
  sec: (s: Partial<Secim>) => void;
  kapat: () => Promise<void>;
  /** "Bildirimleri aç" kartı bu cihazda daha kapatılmadı. */
  kart: boolean;
  kartiKapat: () => void;
}

export function useBildirim(uid: string, dongu: DonguDurumu): BildirimDurumu {
  const [yerel, setYerel] = useState(() => yerelOku(uid));
  const [surer, setSurer] = useState(false);
  const [hata, setHata] = useState(false);
  const [kart, setKart] = useState(() => depoOku(KART) === null);
  const cihaz = dongu.cihazlar.find((c) => c.id === yerel?.id) ?? null;
  const izin = destekli() ? Notification.permission : null;

  const yereleYaz = (y: Yerel | null) => {
    depoYaz(YEREL(uid), y && JSON.stringify(y));
    setYerel(y);
  };
  const kartiKapat = () => {
    depoYaz(KART, 'kapandi');
    setKart(false);
  };
  // Kaydolmak saniyeler sürebilir. Bu arada "aç" ya da "kapat" denirse süren iş bırakılır, seçim değişirse
  // bittiği andaki seçim yazılır.
  const sonIs = useRef(0);
  const guncel = useRef({ yerel, cihaz });
  useEffect(() => {
    guncel.current = { yerel, cihaz };
  });
  /** Yeni kimlikle açar; önceki kaydı kaldırır. `ilk`: ilk kez açılıyorsa seçim. */
  const bastanKaydol = async (no: number, anahtar: string, ilk?: Secim) => {
    if (no !== sonIs.current) return;
    await sifirla();
    const id = await kaydol(anahtar);
    const { yerel: y, cihaz: c } = guncel.current;
    const secim = ilk ?? c ?? y;
    if (no !== sonIs.current || !secim) return;
    const { aksam, gece } = secim;
    yereleYaz({ id, anahtar, aksam, gece });
    void kayitYaz(uid, 'cihazlar', null, { id, aksam, gece });
    if (c) void kayitSil(uid, 'cihazlar', c);
  };

  // Açılışta bir kez: kimlik değiştiyse, abonelik düştüyse ya da gönderen program kaydı geçersiz bulup
  // sildiyse cihaz aynı seçimle yeniden kaydolur.
  const tazelendi = useRef(false);
  const tazelenir = !!yerel && izin === 'granted' && dongu.acik && !dongu.onbellekten;
  useEffect(() => {
    if (!tazelenir || tazelendi.current) return;
    tazelendi.current = true;
    const no = ++sonIs.current;
    const tazele = async () => {
      const anahtar = await anahtariOku();
      const abone = await (await calisan()).pushManager.getSubscription();
      if (cihaz && abone && anahtar === yerel.anahtar && (await kaydol(anahtar)) === cihaz.id) return;
      await bastanKaydol(no, anahtar);
    };
    void tazele().catch((e: unknown) => console.error(e));
  });

  return {
    hal: !destekli()
      ? appleMi()
        ? 'ana-ekran'
        : 'yok'
      : izin === 'denied'
        ? 'reddedildi'
        : izin === 'granted' && cihaz
          ? 'acik'
          : 'kapali',
    secim: cihaz,
    surer,
    hata,
    ac() {
      setHata(false);
      setSurer(true);
      const no = ++sonIs.current;
      const acilis = async () => {
        // Telefon, izni yalnızca dokunuşun hemen ardından sordurur: önünde başka bekleme olmaz.
        if ((await Notification.requestPermission()) !== 'granted') return;
        void ornekGoster().catch((e: unknown) => console.error(e));
        // Yeni kayıt zaten tazedir; aynı anda ikinci bir kayıt açılmasın.
        tazelendi.current = true;
        await sureyle(anahtariOku().then((a) => bastanKaydol(no, a, { aksam: true, gece: true })));
        kartiKapat();
      };
      void acilis()
        .catch((e: unknown) => {
          console.error(e);
          setHata(true);
        })
        .finally(() => setSurer(false));
    },
    sec(degisen) {
      if (!cihaz || !yerel) return;
      const { id, aksam, gece } = { ...cihaz, ...degisen };
      yereleYaz({ ...yerel, aksam, gece });
      void kayitYaz(uid, 'cihazlar', cihaz, { id, aksam, gece });
    },
    async kapat() {
      if (!yerel) return;
      sonIs.current++;
      setSurer(true);
      yereleYaz(null);
      if (cihaz) void kayitSil(uid, 'cihazlar', cihaz);
      // Abonelik cihazda silinir; internet yoksa Firebase'deki kaydı gönderen program temizler.
      await sureyle(sifirla(), 5000).catch((e: unknown) => console.error(e));
      setSurer(false);
    },
    kart,
    kartiKapat,
  };
}
