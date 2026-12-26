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
  ? { apiKey: 'test', projectId: 'demo-yks' }
  : {
      apiKey: 'AIzaSyB2zHBuVPXPgEexW5HAto0gmRYDBG6Y3Ws',
      authDomain: 'yks-takip-2a39e.firebaseapp.com',
      projectId: 'yks-takip-2a39e',
      storageBucket: 'yks-takip-2a39e.firebasestorage.app',
      messagingSenderId: '129610426829',
      appId: '1:129610426829:web:5badae1a2c44008aee7c84',
    };

const uygulama = initializeApp(ayarlar);

export const auth = initializeAuth(uygulama, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});
auth.languageCode = 'tr';

export const db = initializeFirestore(uygulama, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (TEST) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
