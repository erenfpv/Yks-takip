import { useState } from 'react';
import { durumlar, metniCoz, type AktarSonucu } from './aktarma';
import {
  netYaz,
  sinavDersleri,
  sinavi,
  tarihYaz,
  toplamNet,
  turAdi,
  type Deneme,
  type DenemeVerisi,
} from './deneme';
import type { Alan } from './dersler';

interface Ozellik {
  alan: Alan;
  mevcut: Deneme[];
  /** Öbür cihazlardaki denemeler bilinmiyorsa neyin zaten var olduğu da bilinmez. */
  internetGerek: boolean;
  kaydet: (liste: DenemeVerisi[]) => void;
}

const DURUM_YAZISI = { yeni: 'Kaydedilecek', var: 'Zaten var', hatali: 'Kaydedilmeyecek' };

export function Aktar({ alan, mevcut, internetGerek, kaydet }: Ozellik) {
  const [metin, setMetin] = useState('');
  const [sonuc, setSonuc] = useState<AktarSonucu | null>(null);
  const [gonderildi, setGonderildi] = useState(false);

  if (sonuc && 'satirlar' in sonuc) {
    const { satirlar } = sonuc;
    const durum = durumlar(satirlar, mevcut);
    const yeniler = satirlar.flatMap((s, i) => (durum[i] === 'yeni' && s.veri ? [s.veri] : []));
    const say = (d: string) => durum.filter((x) => x === d).length;
    return (
      <>
        <h2>Bunlar kaydedilsin mi?</h2>
        <p className="soluk" role="status">
          {[
            `${yeniler.length} deneme kaydedilecek`,
            say('var') > 0 && `${say('var')} deneme zaten var`,
            say('hatali') > 0 && `${say('hatali')} deneme hatalı`,
          ]
            .filter(Boolean)
            .join(', ')}
          .
        </p>
        <ul className="aktar-listesi">
          {satirlar.map((s, i) => (
            <li key={i} className={`kutu ${durum[i]}`}>
              <div className="aktar-basi">
                <b>{s.baslik}</b>
                <span className="durum">{DURUM_YAZISI[durum[i]!]}</span>
              </div>
              <p className="soluk">
                {[
                  s.veri && turAdi(s.veri.tur, alan),
                  s.tarih && tarihYaz(s.tarih),
                  s.veri?.sure && `${s.veri.sure} dakika`,
                  s.veri &&
                    `${netYaz(toplamNet(s.veri.sonuclar, sinavDersleri(sinavi(s.veri.tur), alan), true)!)} net`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {s.nedenler.map((n) => (
                <p key={n} className="hata">
                  {n}
                </p>
              ))}
              {s.uyarilar.map((u) => (
                <p key={u} className="ikaz">
                  Dikkat: {u}
                </p>
              ))}
            </li>
          ))}
        </ul>
        {internetGerek && <InternetGerek />}
        <button
          className="ana-dugme"
          disabled={internetGerek || gonderildi || yeniler.length === 0}
          onClick={() => {
            setGonderildi(true);
            kaydet(yeniler);
          }}
        >
          {yeniler.length === 0 ? 'Kaydedilecek deneme yok' : `${yeniler.length} denemeyi kaydet`}
        </button>
        <button onClick={() => setSonuc(null)}>Metni değiştir</button>
      </>
    );
  }

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        setSonuc(metniCoz(metin, alan));
      }}
    >
      <h2>İçe aktar</h2>
      <label>
        Deneme metni
        <textarea
          rows={10}
          value={metin}
          placeholder='{"denemeler":[ … ]}'
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => setMetin(e.target.value)}
        />
      </label>
      <p className="soluk">Metni yapıştır. Önce liste görünür, sen onaylamadan hiçbir şey kaydedilmez.</p>
      {sonuc && 'hata' in sonuc && (
        <p className="hata" role="alert">
          {sonuc.hata}
        </p>
      )}
      {internetGerek && <InternetGerek />}
      <button className="ana-dugme">Listeyi göster</button>
    </form>
  );
}

function InternetGerek() {
  return (
    <p className="ikaz" role="status">
      Kaydetmek için internet gerekiyor: öbür cihazlarında eklediğin denemeler ikinci kez eklenmesin diye önce onlara
      bakılır.
    </p>
  );
}
