import { signOut } from 'firebase/auth';
import { useState } from 'react';
import { auth } from './firebase';
import { hepsiGonderildi } from './oturumlar';
import { Pencere } from './Pencere';

export function Cikis({ eposta, kapat }: { eposta: string; kapat: () => void }) {
  const [durum, setDurum] = useState<'sor' | 'bekle' | 'uyar'>('sor');

  async function cik() {
    if (durum === 'sor') {
      setDurum('bekle');
      if (!(await hepsiGonderildi(3000))) {
        setDurum('uyar');
        return;
      }
    }
    await signOut(auth);
  }

  return (
    <Pencere baslik="Hesaptan çık" kapat={kapat}>
      <p>{eposta}</p>
      {durum === 'uyar' ? (
        <p className="hata" role="alert">
          Gönderilmemiş kayıtların var. Çıkarsan bu cihazda beklerler; aynı hesapla yeniden girince gönderilirler.
        </p>
      ) : (
        <p className="soluk">Yeniden girmek için internet gerekir.</p>
      )}
      <div className="yanyana">
        <button className="tehlike" disabled={durum === 'bekle'} onClick={() => void cik()}>
          {durum === 'uyar' ? 'Yine de çık' : 'Çık'}
        </button>
        <button onClick={kapat}>Vazgeç</button>
      </div>
    </Pencere>
  );
}
