import { useState, type ReactNode } from 'react';
import { Pencere } from './Pencere';

/** Yazıyı panoya kopyalar; tarayıcı izin vermezse elle kopyalansın diye pencerede gösterir. */
export function useKopyala(kopyalandi: (bilgi: string) => void): [(metin: string, sonra: string) => Promise<void>, ReactNode] {
  const [metin, setMetin] = useState<string | null>(null);
  return [
    async (yazi, sonra) => {
      try {
        await navigator.clipboard.writeText(yazi);
        kopyalandi(sonra);
      } catch {
        setMetin(yazi);
      }
    },
    metin !== null && (
      <Pencere baslik="Yazıyı buradan kopyala" kapat={() => setMetin(null)}>
        <p className="soluk">Tarayıcı kendiliğinden kopyalamaya izin vermedi. Kutudaki yazının tamamını seçip kopyala.</p>
        <textarea aria-label="Kopyalanacak yazı" rows={10} readOnly value={metin} onFocus={(e) => e.target.select()} />
        <button onClick={() => setMetin(null)}>Kapat</button>
      </Pencere>
    ),
  ];
}
