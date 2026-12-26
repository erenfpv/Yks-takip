import { useState, type FormEvent } from 'react';
import { bolumler, dersAdi, type Alan } from './dersler';
import { duzelt, sil } from './oturumlar';
import { Pencere } from './Pencere';
import { DAKIKA, dakika, oldugugibiOnaylanir, sureGecerli, type Oturum } from './sure';

interface Ozellik {
  uid: string;
  alan: Alan;
  oturum: Oturum;
  /** Onay bekleyen kayıt kesinleşince. */
  tamamlandi?: (o: Oturum) => void;
  /** Kayıt düzeltilince ya da silinince (`yeni` null). */
  degisti?: (eski: Oturum, yeni: Oturum | null) => void;
  kapat: () => void;
}

export function Duzenle({ uid, alan, oturum: o, tamamlandi, degisti, kapat }: Ozellik) {
  const bilinen = oldugugibiOnaylanir(o.baslangic, o.bitis!);
  const ilkDk = bilinen ? dakika(o.bitis! - o.baslangic) : null;
  const [dersId, setDersId] = useState(o.dersId);
  const [sa, setSa] = useState(ilkDk === null ? '' : String(Math.floor(ilkDk / 60)));
  const [dk, setDk] = useState(ilkDk === null ? '' : String(ilkDk % 60));
  const [hata, setHata] = useState<string | null>(null);
  const [silinsin, setSilinsin] = useState(false);

  const liste = bolumler(alan);
  const listede = liste.some((b) => b.dersler.some((d) => d.id === o.dersId));

  const uygula = (sure: number | null) => {
    const yeni = duzelt(uid, o, dersId, sure);
    if (o.durum !== 'tamam') tamamlandi?.(yeni);
    degisti?.(o, yeni);
  };

  function kaydet(e: FormEvent) {
    e.preventDefault();
    const yeniDk = Number(sa || 0) * 60 + Number(dk || 0);
    if (yeniDk === ilkDk) {
      // Süreye dokunulmadı: saniyeler ve saatler olduğu gibi kalsın.
      if (dersId !== o.dersId || o.durum !== 'tamam') uygula(null);
      kapat();
      return;
    }
    const sure = yeniDk * DAKIKA;
    if (!Number.isInteger(yeniDk) || !sureGecerli(sure)) {
      setHata('Süre 1 dakika ile 24 saat arasında olmalı.');
      return;
    }
    uygula(sure);
    kapat();
  }

  if (silinsin) {
    return (
      <Pencere baslik="Kayıt silinsin mi?" kapat={kapat}>
        <p>
          {dersAdi(o.dersId)} kaydı bütün cihazlarından silinir. Geri alınamaz.
          {o.gorev && ' Süresi ve sorusu, bağlı olduğu görevden de düşer.'}
        </p>
        <div className="yanyana">
          <button
            className="tehlike"
            onClick={() => {
              sil(uid, o);
              degisti?.(o, null);
              kapat();
            }}
          >
            Evet, sil
          </button>
          <button onClick={() => setSilinsin(false)}>Vazgeç</button>
        </div>
      </Pencere>
    );
  }

  return (
    <Pencere baslik="Kaydı düzelt" kapat={kapat}>
      <form className="form" onSubmit={kaydet} noValidate>
        <label>
          Ders
          <select value={dersId} onChange={(e) => setDersId(e.target.value)}>
            {!listede && <option value={o.dersId}>{dersAdi(o.dersId)}</option>}
            {liste.map((b) => (
              <optgroup key={b.ad} label={b.ad}>
                {b.dersler.map((d) => (
                  <option key={d.id} value={d.id}>
                    {b.ad} {d.ad}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="yanyana">
          <label>
            Saat
            <input type="number" inputMode="numeric" min={0} max={24} value={sa} onChange={(e) => setSa(e.target.value)} />
          </label>
          <label>
            Dakika
            <input type="number" inputMode="numeric" min={0} max={59} value={dk} onChange={(e) => setDk(e.target.value)} />
          </label>
        </div>
        {o.gorev && <p className="soluk">Bu kayıt programındaki bir göreve bağlı; süreyi değiştirince görevin dakikası da değişir.</p>}
        {hata && (
          <p className="hata" role="alert">
            {hata}
          </p>
        )}
        <button className="ana-dugme">Kaydet</button>
        <div className="yanyana">
          <button type="button" className="tehlike" onClick={() => setSilinsin(true)}>
            Kaydı sil
          </button>
          <button type="button" onClick={kapat}>
            Vazgeç
          </button>
        </div>
      </form>
    </Pencere>
  );
}
