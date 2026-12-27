import { useMemo, useState } from 'react';
import { dersAdi, type Alan } from './dersler';
import { Duzenle } from './Duzenle';
import { dersRengi } from './ortakDers';
import type { Birlikte } from './oturumlar';
import { dakikaYaz, gunAdi, gunlereAyir, saatYaz, sureYaz, type Oturum } from './sure';

interface Ozellik {
  uid: string;
  alan: Alan;
  simdi: number;
  /** null: henüz okunmadı. En fazla adet + 1 kayıt gelir. */
  oturumlar: Oturum[] | null;
  adet: number;
  /** Cihazdaki kopyadan geldi; daha eskileri sunucuda olabilir. */
  eksikOlabilir: boolean;
  dahaFazla: () => void;
  birlikte: Birlikte;
}

export function Liste({ uid, alan, simdi, oturumlar, adet, eksikOlabilir, dahaFazla, birlikte }: Ozellik) {
  const [secili, setSecili] = useState<Oturum | null>(null);
  const dahaVar = (oturumlar?.length ?? 0) > adet;
  const gunler = useMemo(() => gunlereAyir((oturumlar ?? []).slice(0, adet)), [oturumlar, adet]);

  return (
    <div className="liste">
      <h2 className="gizli-yazi">Kayıtlar</h2>
      {oturumlar !== null && gunler.length === 0 && !dahaVar && (
        <p className="kutu soluk">Henüz kayıt yok. Dersini seçip başlat; durdurunca burada görünür.</p>
      )}
      {gunler.map((g, i) => (
        <section key={g.no} className="kutu gun-karti">
          <h3>
            <span>{gunAdi(g.kayitlar[0]!.baslangic, simdi)}</span>
            {/* Günün kalanı henüz gelmemiş olabilir; eksik toplam yazma. */}
            {!((dahaVar || eksikOlabilir) && i === gunler.length - 1) && <span>{dakikaYaz(g.toplamDk)}</span>}
          </h3>
          <ul>
            {g.kayitlar.map((o) => (
              <li key={o.id}>
                <button onClick={() => setSecili(o)} aria-label={`${dersAdi(o.dersId)}, ${sureYaz(o.bitis! - o.baslangic)}, düzelt`}>
                  <span className={`nokta-isareti ${dersRengi(dersAdi(o.dersId))}`} />
                  <span className="kayit-ders">
                    {dersAdi(o.dersId)}{' '}
                    <span className="soluk">
                      {saatYaz(o.baslangic)} – {saatYaz(o.bitis!)}
                    </span>
                  </span>
                  <span className="kayit-sure">{sureYaz(o.bitis! - o.baslangic)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {dahaVar && <button onClick={dahaFazla}>Daha eskileri göster</button>}
      {!dahaVar && eksikOlabilir && <p className="soluk">Daha eski kayıtlar internet gelince görünür.</p>}
      {secili && (
        <Duzenle
          key={secili.surum}
          uid={uid}
          alan={alan}
          oturum={secili}
          birlikte={birlikte}
          kapat={() => setSecili(null)}
        />
      )}
    </div>
  );
}
