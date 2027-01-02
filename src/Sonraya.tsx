import { useState } from 'react';
import type { SonrayaIsi } from './gunSonu';
import { useTekSefer } from './kancalar';
import { kayitSil } from './kayitlar';
import { dersRengi } from './ortakDers';
import { Pencere } from './Pencere';
import { dkYaz, gunYaz, type Hafta } from './program';
import { sonradanAl } from './programlar';

/** Programdan çıkıp bekleyen işler. */
export function Sonraya({
  uid,
  isler,
  buHafta,
  bugun,
}: {
  uid: string;
  isler: SonrayaIsi[];
  /** null: bugün hiçbir haftada değil ya da program okunamadı. */
  buHafta: Hafta | null;
  bugun: string;
}) {
  const [silinecek, setSilinecek] = useState<SonrayaIsi | null>(null);
  const sirali = [...isler].sort((a, b) => a.gun.localeCompare(b.gun) || a.sira - b.sira || a.id.localeCompare(b.id));
  return (
    <>
      <ul className="sonraya">
        {sirali.map((k) => (
          <Satir key={k.id} uid={uid} is={k} buHafta={buHafta} bugun={bugun} sil={() => setSilinecek(k)} />
        ))}
      </ul>
      {!buHafta && <p className="soluk">Bugünün programı olmadığı için iş bugüne alınamaz. Önce bu haftayı ekle.</p>}
      {silinecek && (
        <Pencere baslik="Bu iş silinsin mi?" kapat={() => setSilinecek(null)}>
          <p>
            {silinecek.ad}, {silinecek.ders}. Bütün cihazlarından silinir.
          </p>
          <div className="yanyana">
            <button
              className="tehlike"
              onClick={() => {
                void kayitSil(uid, 'sonraya', silinecek);
                setSilinecek(null);
              }}
            >
              Evet, sil
            </button>
            <button onClick={() => setSilinecek(null)}>Vazgeç</button>
          </div>
        </Pencere>
      )}
    </>
  );
}

function Satir({
  uid,
  is: k,
  buHafta,
  bugun,
  sil,
}: {
  uid: string;
  is: SonrayaIsi;
  buHafta: Hafta | null;
  bugun: string;
  sil: () => void;
}) {
  const [aliniyor, al] = useTekSefer(`${buHafta?.surum}|${k.surum}`);
  return (
    <li>
      <div className="gorev-govde">
        <p className="gorev-ad">
          <i className={`nokta-isareti ${dersRengi(k.ders)}`} />
          {k.ad}
        </p>
        <p className="gorev-bilgi">
          {[k.ders, k.tahmini !== null && dkYaz(k.tahmini), k.hedefSoru !== null && `${k.hedefSoru} soru`]
            .filter(Boolean)
            .join(', ')}
        </p>
        <p className="gorev-bilgi">{gunYaz(k.gun)}</p>
      </div>
      <button
        className="kucuk-dugme"
        aria-label={`${k.ad}: Bugüne al`}
        disabled={!buHafta || aliniyor}
        onClick={() => al(() => sonradanAl(uid, k, buHafta!, bugun))}
      >
        Bugüne al
      </button>
      <button className="yazi-dugme tehlike" aria-label={`${k.ad}: Sil`} disabled={aliniyor} onClick={sil}>
        Sil
      </button>
    </li>
  );
}
