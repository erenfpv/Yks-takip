import { useEffect, useState } from 'react';
import { analizBos, type Analiz } from './analiz';
import { netYaz, sinavDersleri, sinavi, tarihYaz, toplamNet, turAdi, type Deneme } from './deneme';
import type { Alan } from './dersler';
import { Pencere } from './Pencere';

interface Ozellik {
  alan: Alan;
  /** İkisi de sorulduğu andaki halleri: arada başka cihazda değişen deneme silinmez, kullanıcıya bildirilir. */
  denemeler: Deneme[];
  analizler: Analiz[];
  sil: () => void;
  vazgec: () => void;
}

/** "Sil"e çift dokunan parmak, altında açılan "Evet, sil"e soruyu okumadan basmasın. */
const BEKLEME_MS = 500;

export function DenemeSilme({ alan, denemeler, analizler, sil, vazgec }: Ozellik) {
  const [hazir, setHazir] = useState(false);
  useEffect(() => {
    const no = setTimeout(() => setHazir(true), BEKLEME_MS);
    return () => clearTimeout(no);
  }, []);
  const analizli = analizler.some((a) => !analizBos(a) && denemeler.some((d) => d.id === a.id));
  return (
    <Pencere baslik={`${denemeler.length} deneme silinsin mi?`} kapat={vazgec}>
      <ul className="silinecekler">
        {denemeler.map((d) => {
          const toplam = toplamNet(d.sonuclar, sinavDersleri(sinavi(d.tur), alan));
          return (
            <li key={d.id}>
              {d.ad}
              {/* Adı, tarihi ve türü aynı olan iki deneme netinden ayırt edilir. */}
              <span className="soluk">
                {tarihYaz(d.tarih)}, {turAdi(d.tur, alan)}, {toplam === null ? '–' : netYaz(toplam)} net
              </span>
            </li>
          );
        })}
      </ul>
      <p>
        {analizli && 'Kaçan soruları ve çıkan konuları da silinir. '}
        Bütün cihazlarından silinir. Geri alınamaz.
      </p>
      <div className="yanyana">
        <button className="tehlike" disabled={!hazir} onClick={sil}>
          Evet, sil
        </button>
        <button onClick={vazgec}>Vazgeç</button>
      </div>
    </Pencere>
  );
}
