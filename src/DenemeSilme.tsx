import { useEffect, useState } from 'react';
import { netYaz, sinavDersleri, sinavi, tarihYaz, toplamNet, turAdi, type Deneme } from './deneme';
import type { Alan } from './dersler';
import { Pencere } from './Pencere';

interface Ozellik {
  alan: Alan;
  /** Sorulduğu andaki halleri: arada başka cihazda değişen deneme silinmez, kullanıcıya bildirilir. */
  denemeler: Deneme[];
  sil: () => void;
  vazgec: () => void;
}

/** "Sil"e çift dokunan parmak, altında açılan "Evet, sil"e soruyu okumadan basmasın. */
const BEKLEME_MS = 500;

export function DenemeSilme({ alan, denemeler, sil, vazgec }: Ozellik) {
  const [hazir, setHazir] = useState(false);
  useEffect(() => {
    const no = setTimeout(() => setHazir(true), BEKLEME_MS);
    return () => clearTimeout(no);
  }, []);
  return (
    <Pencere baslik={`${denemeler.length} deneme silinsin mi?`} kapat={vazgec}>
      <ul className="silinecekler">
        {denemeler.map((d) => {
          const toplam = toplamNet(d.sonuclar, sinavDersleri(sinavi(d.tur), alan), true);
          return (
            <li key={d.id}>
              {d.ad}
              {/* Adı, tarihi ve türü aynı olan iki deneme netinden ayırt edilir. */}
              <span className="soluk">
                {tarihYaz(d.tarih)} · {turAdi(d.tur, alan)} · {toplam === null ? '–' : netYaz(toplam)} net
              </span>
            </li>
          );
        })}
      </ul>
      <p>Bütün cihazlarından silinir. Geri alınamaz.</p>
      <div className="yanyana">
        <button className="tehlike" disabled={!hazir} onClick={sil}>
          Evet, sil
        </button>
        <button onClick={vazgec}>Vazgeç</button>
      </div>
    </Pencere>
  );
}
