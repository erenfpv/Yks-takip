import { useEffect, useState } from 'react';
import { Cikis } from './Cikis';
import type { Alan } from './dersler';
import { dersAdi } from './dersler';
import { reddiKapat } from './gunluk';
import { useCevrimici, useGunluk, useKayitlar, useSimdi } from './kancalar';
import { KalanGun } from './KalanGun';
import { Calisan, OnayKarti, Secici } from './Kronometre';
import { Liste } from './Liste';
import { gunAdi, saatYaz, sureYaz } from './sure';

const SAYFA = 50;

export function Ana({ uid, eposta, alan }: { uid: string; eposta: string; alan: Alan }) {
  const [adet, setAdet] = useState(SAYFA);
  const [cikis, setCikis] = useState(false);
  const { aciklar, sonlar, hata } = useKayitlar(uid, adet);
  const bekleyen = useGunluk('bekleyen', uid);
  const reddedilen = useGunluk('reddedilen', uid);
  const cevrimici = useCevrimici();
  const simdi = useSimdi(30_000);

  // Tarayıcı yer açmak için cihazdaki kayıtları silmesin.
  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => {});
  }, []);

  const calisanlar = aciklar?.oturumlar.filter((o) => o.durum === 'acik') ?? [];
  const onaylar = aciklar?.oturumlar.filter((o) => o.durum === 'onay') ?? [];
  const esitlendi =
    bekleyen.length === 0 && !!aciklar && !aciklar.onbellekten && !!sonlar && !sonlar.onbellekten;
  // Cihazdaki kopya sunucudakinden kısa olabilir: "daha eski" istendiyse ya da internetsiz silindiyse.
  const silinen = bekleyen.filter((g) => g.tur === 'sil').length;
  const eksikOlabilir =
    !!sonlar?.onbellekten && (adet > SAYFA || sonlar.oturumlar.length + silinen > adet);
  const durum = !cevrimici ? 'yok' : esitlendi ? 'tamam' : 'suruyor';

  return (
    <div className="sayfa">
      <header>
        <h1>YKS Takip</h1>
        <span className={`esitleme ${durum}`} role="status">
          {durum === 'yok'
            ? 'İnternet yok, kayıtlar bu cihazda'
            : durum === 'tamam'
              ? 'Eşitlendi'
              : 'Eşitleniyor'}
        </span>
        <button className="yazi-dugme" onClick={() => setCikis(true)}>
          Çık
        </button>
      </header>

      <div className="sutunlar">
        <section className="sutun" aria-label="Kronometre">
          <KalanGun alan={alan} simdi={simdi} />

          {hata && (
            <div className="kutu uyari" role="alert">
              <p>Kayıtlarına ulaşılamadı. İnternetini kontrol edip yeniden dene.</p>
              <button onClick={() => location.reload()}>Yeniden dene</button>
            </div>
          )}

          {reddedilen.map(({ tur, oturum: o }) => (
            <div key={o.surum} className="kutu uyari" role="alert">
              <h2>{tur === 'sil' ? 'Bu kayıt silinemedi' : 'Bu değişiklik kaydedilemedi'}</h2>
              <p>
                {dersAdi(o.dersId)} · {gunAdi(o.baslangic, simdi)} {saatYaz(o.baslangic)}
                {o.bitis !== null && ` – ${saatYaz(o.bitis)} (${sureYaz(o.bitis - o.baslangic)})`}
              </p>
              <p className="soluk">
                Kayıt başka bir cihazda değişmiş ya da cihazda yer kalmamış olabilir. Geçerli olan, bu
                ekranda gördüğün hali. Yanlışsa düzeltebilirsin.
              </p>
              <button onClick={() => reddiKapat(uid, o.surum)}>Tamam</button>
            </div>
          ))}

          {onaylar.map((o) => (
            <OnayKarti key={o.id} uid={uid} alan={alan} oturum={o} simdi={simdi} />
          ))}

          {aciklar === null
            ? null
            : calisanlar.length > 0
              ? calisanlar.map((o) => <Calisan key={o.id} uid={uid} oturum={o} />)
              : <Secici uid={uid} alan={alan} />}
        </section>

        <section className="sutun" aria-label="Kayıtlar">
          <Liste
            uid={uid}
            alan={alan}
            simdi={simdi}
            oturumlar={sonlar?.oturumlar ?? null}
            eksikOlabilir={eksikOlabilir}
            adet={adet}
            dahaFazla={() => setAdet((a) => a + SAYFA)}
          />
        </section>
      </div>

      {cikis && <Cikis eposta={eposta} kapat={() => setCikis(false)} />}
    </div>
  );
}
