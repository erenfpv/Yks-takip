import { useState } from 'react';
import { SORU_SINIRI } from './deneme';
import type { KarneKonusu } from './karne';
import { dersRengi } from './ortakDers';
import { Pencere } from './Pencere';
import { dkYaz, type Gorev } from './program';
import { KARMA, TEK, tekrarAdi, tekrarDakikasi, tekrarSorusu, type TekrarOnerisi } from './tekrar';
import type { KonuSonucu } from './tekrarlar';

/** Haftalık Programım'ın tekrarla ilgili bildikleri. */
export interface TekrarDurumu {
  /** Bugün önerilen, daha başlatılmamış tekrarlar. */
  oneriler: TekrarOnerisi[];
  /** null: şu an başlatılamaz. */
  baslat: ((t: TekrarOnerisi) => void) | null;
  /** Ortak Cumartesi'de öbür haftada başlatılıp bitmemiş tekrarlar. */
  oburHaftada: Gorev[];
  /** Bitmemiş bir tekrar işinin konuları; değilse null. */
  acikMi: (g: Gorev) => TekrarOnerisi | null;
  /** Sonucunu sorar. `is`: başlatılmış tekrarın işi. */
  bitir: (t: TekrarOnerisi, is: Gorev | null) => void;
}

/** Daha başlatılmamış tekrar. Kutusuna dokununca sonucu sorulur. */
export function TekrarSatiri({
  tekrar: t,
  baslat,
  bitir,
}: {
  tekrar: TekrarOnerisi;
  baslat: (() => void) | null;
  bitir: () => void;
}) {
  const ad = tekrarAdi(t);
  return (
    <li>
      <label className="isaretle">
        <input type="checkbox" aria-label={ad} checked={false} onChange={bitir} />
      </label>
      <div className="gorev-govde">
        <p className="gorev-ad">
          <i className={`nokta-isareti ${dersRengi(t.konular[0]!.ders)}`} />
          {ad}
        </p>
        <p className="gorev-bilgi">
          {[t.konular[0]!.ders, `${tekrarSorusu(t)} soru`, dkYaz(tekrarDakikasi(t))].join(', ')}
        </p>
      </div>
      <button className="vurgulu baslat" aria-label={`${ad}: Başlat`} disabled={!baslat} onClick={() => baslat?.()}>
        Başlat
      </button>
    </li>
  );
}

const rakam = (s: string) => s.replace(/\D/g, '').slice(0, 3);

/** "Kaç soru çözdün, kaçı doğru?" Karma sette konu konu sorulur. */
export function TekrarSonucu({
  tekrar,
  gun,
  kaydet,
  kapat,
}: {
  tekrar: TekrarOnerisi;
  /** Tekrarın günü; o gün sonucu yazılmışsa kutularda o durur. */
  gun: string;
  kaydet: (sonuclar: KonuSonucu[]) => void;
  kapat: () => void;
}) {
  const [satirlar, setSatirlar] = useState(() =>
    tekrar.konular.map((konu: KarneKonusu) => {
      const eski = konu.tekrarlar.findLast((t) => t.gun === gun);
      return {
        konu,
        soru: String(eski?.soru ?? (tekrar.karma ? KARMA.soru : TEK.soru)),
        dogru: eski ? String(eski.dogru) : '',
      };
    }),
  );
  const [hata, setHata] = useState<string | null>(null);
  const degis = (i: number, d: { soru?: string; dogru?: string }) =>
    setSatirlar((l) => l.map((s, j) => (j === i ? { ...s, ...d } : s)));
  return (
    <Pencere baslik={tekrar.karma ? 'Karma set nasıl geçti?' : 'Tekrar nasıl geçti?'} kapat={kapat}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const sonuclar = satirlar.map((s) => ({ konu: s.konu, soru: Number(s.soru), dogru: Number(s.dogru) }));
          const nerede = (k: KarneKonusu) => (tekrar.karma ? `${k.ad}: ` : '');
          for (const [i, s] of sonuclar.entries()) {
            if (s.soru < 1 || s.soru > SORU_SINIRI) return setHata(`${nerede(s.konu)}Kaç soru çözdüğünü yaz.`);
            if (satirlar[i]!.dogru === '') return setHata(`${nerede(s.konu)}Kaçının doğru olduğunu yaz.`);
            if (s.dogru > s.soru) return setHata(`${nerede(s.konu)}Doğru sayısı, çözdüğün sorudan çok olamaz.`);
          }
          kaydet(sonuclar);
          kapat();
        }}
      >
        {satirlar.map((s, i) => (
          <div key={s.konu.id} className="tekrar-sonucu" role="group" aria-label={s.konu.ad}>
            <p>{s.konu.ad}</p>
            <div className="yanyana">
              <label>
                Çözülen soru
                <input inputMode="numeric" value={s.soru} onChange={(e) => degis(i, { soru: rakam(e.target.value) })} />
              </label>
              <label>
                Doğru
                <input inputMode="numeric" value={s.dogru} onChange={(e) => degis(i, { dogru: rakam(e.target.value) })} />
              </label>
            </div>
          </div>
        ))}
        {hata && (
          <p className="hata" role="alert">
            {hata}
          </p>
        )}
        <button className="ana-dugme">Kaydet</button>
        <button type="button" onClick={kapat}>
          Daha bitmedi
        </button>
      </form>
    </Pencere>
  );
}
