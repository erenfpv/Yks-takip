import { onAuthStateChanged, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { Ana } from './Ana';
import { auth } from './firebase';
import { Giris } from './Giris';
import { profiliDinle, type ProfilDurumu } from './oturumlar';
import { Profil } from './Profil';

export function App() {
  // undefined: giriş durumu henüz okunmadı.
  const [kisi, setKisi] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, setKisi), []);

  if (kisi === undefined) return <Bekleme />;
  if (kisi === null) return <Giris />;
  return <Uye key={kisi.uid} uid={kisi.uid} eposta={kisi.email ?? ''} />;
}

function Uye({ uid, eposta }: { uid: string; eposta: string }) {
  const [profil, setProfil] = useState<ProfilDurumu>({ tur: 'bekliyor', cevrimdisi: false });
  useEffect(() => profiliDinle(uid, setProfil), [uid]);

  switch (profil.tur) {
    case 'var':
      return <Ana uid={uid} eposta={eposta} alan={profil.alan} />;
    case 'yok':
      return <Profil uid={uid} eposta={eposta} />;
    case 'hata':
      return <Bekleme yazi="Kayıtlarına ulaşılamadı. Uygulamayı kapatıp yeniden aç." />;
    case 'bekliyor':
      return (
        <Bekleme
          yazi={profil.cevrimdisi ? 'Bu cihazda ilk açılış için internet gerekiyor. Bağlanınca devam edecek.' : undefined}
        />
      );
  }
}

function Bekleme({ yazi }: { yazi?: string }) {
  return (
    <main className="orta">
      <p className="soluk" role="status">
        {yazi ?? 'Açılıyor…'}
      </p>
    </main>
  );
}
