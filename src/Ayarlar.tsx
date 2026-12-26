import { useState } from 'react';
import { Cikis } from './Cikis';
import { ALANLAR, type Alan } from './dersler';
import type { Sekme } from './gezinme';
import { Pencere } from './Pencere';

interface Ozellik {
  eposta: string;
  alan: Alan;
  yarimlar: Sekme[];
  kapat: () => void;
}

export function Ayarlar({ eposta, alan, yarimlar, kapat }: Ozellik) {
  const [cikis, setCikis] = useState(false);
  if (cikis) return <Cikis eposta={eposta} yarimlar={yarimlar} kapat={kapat} />;
  return (
    <Pencere baslik="Ayarlar" kapat={kapat}>
      <p>
        <span className="soluk">E-posta</span>
        <br />
        {eposta}
      </p>
      <p>
        <span className="soluk">Alan</span>
        <br />
        {ALANLAR.find((a) => a.id === alan)?.ad ?? alan}
      </p>
      <div className="yanyana">
        <button className="tehlike" onClick={() => setCikis(true)}>
          Hesaptan çık
        </button>
        <button onClick={kapat}>Kapat</button>
      </div>
    </Pencere>
  );
}
