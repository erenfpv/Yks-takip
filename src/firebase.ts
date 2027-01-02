import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

const TEST = import.meta.env.MODE === 'e2e';

// Bu bilgiler gizli değildir; kayıtları firestore.rules korur.
const ayarlar = TEST
  ? { apiKey: 'test', projectId: 'demo-yks', messagingSenderId: '1', appId: '1:1:web:1' }
  : {
      apiKey: 'AIzaSyB2zHBuVPXPgEexW5HAto0gmRYDBG6Y3Ws',
      authDomain: 'yks-takip-2a39e.firebaseapp.com',
      projectId: 'yks-takip-2a39e',
      storageBucket: 'yks-takip-2a39e.firebasestorage.app',
      messagingSenderId: '129610426829',
      appId: '1:129610426829:web:5badae1a2c44008aee7c84',
    };

export const uygulama = initializeApp(ayarlar);

/**
 * Firebase, açılışta hesabı sunucudan yenilemeyi dener ve telefonda 60 saniyeye kadar bekler.
 * Ağa bağlı ama internete çıkamayan cihazda uygulama o sürede açılmaz. Yalnızca açılıştaki
 * bu istekler 5 saniyede kesilir; Firebase kesintiyi "internet yok" sayar, kişi girişte kalır.
 */
const ACILIS_ISTEGI = /accounts:lookup|securetoken\.googleapis\.com/;
const asilFetch = window.fetch;
window.fetch = (istek, secenek) => {
  const adres = istek instanceof Request ? istek.url : String(istek);
  if (!ACILIS_ISTEGI.test(adres)) return asilFetch.call(window, istek, secenek);
  const kesici = new AbortController();
  const no = setTimeout(() => kesici.abort(), 5000);
  return asilFetch
    .call(window, istek, { ...secenek, signal: kesici.signal })
    .finally(() => clearTimeout(no));
};

export const auth = initializeAuth(uygulama, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});
auth.languageCode = 'tr';
void auth.authStateReady().finally(() => {
  window.fetch = asilFetch;
});

export const db = initializeFirestore(uygulama, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (TEST) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
