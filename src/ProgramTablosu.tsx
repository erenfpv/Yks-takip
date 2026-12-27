import type { CSSProperties } from 'react';
import { gunNo, kisaGun } from './GunIsleri';
import { gunYaz } from './program';
import { Tik } from './Simge';
import { dersOzetleri, type DersOzeti, type KutuHali, type Tablo } from './tablo';

const HAL: Record<KutuHali, string> = {
  bitti: 'bitti',
  bitmedi: 'bitmedi',
  bekliyor: 'bekliyor',
  yok: 'programda yok',
};

/** Satırlar ders, sütunlar gün. Kutular görevlerin işaretinden dolar, dokunulmaz. */
export function DersTablosu({
  ad,
  tablo,
  bugun,
  ay = false,
  ozetli = false,
}: {
  ad: string;
  tablo: Tablo;
  bugun: string;
  /** Ayın bütün günleri; sütunlar dar, başlıkta günün sayısı da yazar. */
  ay?: boolean;
  /** Sağda Biten, Yüzde, Üst üste. */
  ozetli?: boolean;
}) {
  const { sutunlar, satirlar } = tablo;
  const ozetler = new Map(dersOzetleri(tablo, bugun).map((o) => [o.anahtar, o]));
  const sinif = (gun: string) => (gun === bugun ? 'bugun' : undefined);
  return (
    <div className="tablo-kutusu">
      <table
        className={ay ? 'ders-tablosu ay' : 'ders-tablosu'}
        style={{ '--gun-sayisi': sutunlar.length } as CSSProperties}
        aria-label={ad}
      >
        <thead>
          <tr>
            <th scope="col">Ders</th>
            {sutunlar.map(({ gun }) => (
              <th key={gun} scope="col" className={sinif(gun)} aria-label={gunYaz(gun)}>
                {kisaGun(gun)}
                {ay && <b>{gunNo(gun)}</b>}
              </th>
            ))}
            {ozetli && (
              <>
                <th scope="col" className="ozet-basligi">
                  Biten
                </th>
                <th scope="col" className="ozet-basligi">
                  Yüzde
                </th>
                <th scope="col" className="ozet-basligi">
                  Üst üste
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {satirlar.map((s) => (
            <tr key={s.anahtar}>
              <th scope="row">{s.ad}</th>
              {s.kutular.map((hal, i) => (
                <td key={i} className={sinif(sutunlar[i]!.gun)}>
                  <span className={`kutucuk ${hal}`}>{hal === 'bitti' && <Tik boy={ay ? 11 : 13} kalinlik={ay ? 2.6 : 2.5} />}</span>
                  <span className="gizli-yazi">{HAL[hal]}</span>
                </td>
              ))}
              {ozetli && <OzetHucreleri ozet={ozetler.get(s.anahtar)} />}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Yüzde</th>
            {sutunlar.map(({ gun, yuzde }) => (
              <td key={gun} className={sinif(gun)}>
                {yuzde === null ? '–' : Math.round(yuzde)}
              </td>
            ))}
            {ozetli && <td colSpan={3} />}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function OzetHucreleri({ ozet: o }: { ozet: DersOzeti | undefined }) {
  // Dersin bütün günleri ileride: sayılacak bir şey yok.
  if (!o) return <td colSpan={3} />;
  return (
    <>
      <td className="biten">
        {o.biten} / {o.kutu}
      </td>
      <td>
        <span className="ders-yuzdesi">
          <b>%{Math.round(o.yuzde)}</b>
          <span className="cubuk" aria-hidden="true">
            <i style={{ width: `${o.yuzde}%` }} />
          </span>
        </span>
      </td>
      <td className="ust-uste">{o.ustUste} kez</td>
    </>
  );
}

export function DersOzetTablosu({ ad, ozetler }: { ad: string; ozetler: DersOzeti[] }) {
  return (
    <table className="ozet-tablosu" aria-label={ad}>
      <thead>
        <tr>
          <th scope="col">Ders</th>
          <th scope="col">Biten</th>
          <th scope="col">Yüzde</th>
          <th scope="col">Üst üste</th>
        </tr>
      </thead>
      <tbody>
        {ozetler.map((o) => (
          <tr key={o.anahtar}>
            <th scope="row">{o.ad}</th>
            <OzetHucreleri ozet={o} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}
