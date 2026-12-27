import { useState } from 'react';
import { Cikis } from './Cikis';
import { ALANLAR, type Alan } from './dersler';
import type { Sekme } from './gezinme';
import { Pencere } from './Pencere';
import { RENKLER, renkSec, useRenk, type Renk } from './renk';
import { Tik } from './Simge';

interface Ozellik {
  eposta: string;
  alan: Alan;
  yarimlar: Sekme[];
  kapat: () => void;
}

export function Ayarlar({ eposta, alan, yarimlar, kapat }: Ozellik) {
  const [cikis, setCikis] = useState(false);
  const renk = useRenk();
  if (cikis) return <Cikis eposta={eposta} yarimlar={yarimlar} kapat={kapat} />;
  return (
    <Pencere baslik="Ayarlar" tam kapat={kapat}>
      <section className="kutu renk-karti" aria-label="Renk">
        <h3>Renk</h3>
        <div className="renkler">
          {RENKLER.map((r) => (
            <button
              key={r.id}
              className="renk-secenegi"
              aria-label={`${r.ad}, ${r.tur.toLocaleLowerCase('tr')}`}
              aria-pressed={r.id === renk}
              onClick={() => renkSec(r.id)}
            >
              <Ornek renk={r.id} />
              <span className="renk-adi">
                <span>
                  <b>{r.ad}</b>
                  <span className="soluk">{r.tur}</span>
                </span>
                <span className="renk-tiki">
                  <Tik />
                </span>
              </span>
            </button>
          ))}
        </div>
        <p className="soluk">Dokununca hemen değişir. Yalnızca bu cihazda geçerlidir.</p>
      </section>
      <section className="kutu bilgi-satirlari" aria-label="Hesap">
        <p>
          <span>E-posta</span>
          <span>{eposta}</span>
        </p>
        <p>
          <span>Alan</span>
          <span>{ALANLAR.find((a) => a.id === alan)?.ad ?? alan}</span>
        </p>
      </section>
      <button className="tehlike" onClick={() => setCikis(true)}>
        Hesaptan çık
      </button>
    </Pencere>
  );
}

const ORNEK_DERSLER = ['turkce', 'matematik', 'fizik', 'biyoloji', 'sosyal', 'kimya'];

/** Uygulamanın o renkteki küçük resmi. */
function Ornek({ renk }: { renk: Renk }) {
  return (
    <span className={`ornek ornek-${renk}`} aria-hidden="true">
      <i className="ornek-sekme" />
      <i className="ornek-ust">170</i>
      <i className="ornek-kart">
        <i className="ornek-dersler">
          {ORNEK_DERSLER.map((d) => (
            <i key={d} className={`ders-${d}`} />
          ))}
        </i>
        <i className="ornek-dugme" />
      </i>
    </span>
  );
}
