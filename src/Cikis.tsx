import { signOut } from 'firebase/auth';
import { useEffect, useRef, useState } from 'react';
import { auth } from './firebase';
import type { Sekme } from './gezinme';
import { hepsiGonderildi } from './oturumlar';
import { Pencere } from './Pencere';

interface Ozellik {
  eposta: string;
  /** Kaydedilmemiş yazısı olan sekmeler. */
  yarimlar: Sekme[];
  /** Bu cihazın bildirimini kapatır; açık değilse bir şey yapmaz. */
  bildirimiKapat: () => Promise<void>;
  kapat: () => void;
}

export function Cikis({ eposta, yarimlar, bildirimiKapat, kapat }: Ozellik) {
  const [durum, setDurum] = useState<'sor' | 'bekle' | 'uyar' | 'cikiyor'>('sor');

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
    setDurum('cikiyor');
    await bildirimiKapat();
    await hepsiGonderildi(3000);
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
      {yarimlar.includes('denemeler') && (
        <p className="hata">Denemelerim'de kaydetmediğin bir form var. Çıkarsan yazdıkların kaybolur.</p>
      )}
      {yarimlar.includes('program') && (
        <p className="hata">Haftalık Programım'da kaydetmediğin bir yazı var. Çıkarsan yazdıkların kaybolur.</p>
      )}
      <div className="yanyana">
        <button className="tehlike" disabled={durum === 'bekle' || durum === 'cikiyor'} onClick={() => void cik()}>
          {durum === 'uyar' ? 'Yine de çık' : 'Çık'}
        </button>
        <button disabled={durum === 'cikiyor'} onClick={kapat}>
          Vazgeç
        </button>
      </div>
    </Pencere>
  );
}
