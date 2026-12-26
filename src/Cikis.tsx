import { signOut } from 'firebase/auth';
import { useEffect, useRef, useState } from 'react';
import { auth } from './firebase';
import { hepsiGonderildi } from './oturumlar';
import { Pencere } from './Pencere';

interface Ozellik {
  eposta: string;
  /** Denemelerim'de kaydedilmemiş form var. */
  yarimForm: boolean;
  kapat: () => void;
}

export function Cikis({ eposta, yarimForm, kapat }: Ozellik) {
  const [durum, setDurum] = useState<'sor' | 'bekle' | 'uyar'>('sor');

  // Beklerken "Vazgeç" denirse çıkış yapılmaz.
  const acik = useRef(true);
  useEffect(() => {
    acik.current = true;
    return () => {
      acik.current = false;
    };
  }, []);

  async function cik() {
    if (durum === 'sor') {
      setDurum('bekle');
      const gonderildi = await hepsiGonderildi(3000);
      if (!acik.current) return;
      if (!gonderildi) {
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
      {yarimForm && <p className="hata">Denemelerim'de kaydetmediğin bir form var. Çıkarsan yazdıkların kaybolur.</p>}
      <div className="yanyana">
        <button className="tehlike" disabled={durum === 'bekle'} onClick={() => void cik()}>
          {durum === 'uyar' ? 'Yine de çık' : 'Çık'}
        </button>
        <button onClick={kapat}>Vazgeç</button>
      </div>
    </Pencere>
  );
}
