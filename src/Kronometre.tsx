import { useState, type CSSProperties } from 'react';
import { dersAdi, kronometreBolumleri, type Alan } from './dersler';
import { Duzenle } from './Duzenle';
import { useSimdi } from './kancalar';
import { saatte } from './ek';
import { baslat, durdur, onayla } from './oturumlar';
import { dersRengi } from './ortakDers';
import { Oynat, Tik } from './Simge';
import {
  ONAY_SINIRI,
  gunAdi,
  oldugugibiOnaylanir,
  saatYaz,
  sayacYaz,
  sureYaz,
  type Oturum,
} from './sure';

export function Secici({ uid, alan }: { uid: string; alan: Alan }) {
  const liste = kronometreBolumleri(alan);
  const [bolumNo, setBolumNo] = useState(0);
  const [dersId, setDersId] = useState<string | null>(null);
  // Çift dokunuş iki kronometre başlatmasın. Kronometre görününce bu parça ekrandan kalkar.
  const [basladi, setBasladi] = useState(false);
  const bolum = liste[bolumNo]!;
  /** Bölüm değişince kartın boyu oynamasın: en uzun listenin satırı kadar yer durur. */
  const satir = Math.ceil(Math.max(...liste.map((b) => b.dersler.length)) / 3);

  return (
    <div className="kutu secici">
      <div className="kart-basi">
        <h2>Ne çalışacaksın?</h2>
        <div className="sekmeler">
          {liste.map((b, i) => (
            <button key={b.ad} aria-pressed={i === bolumNo} onClick={() => setBolumNo(i)}>
              {b.ad}
            </button>
          ))}
        </div>
      </div>
      <div className="secenekler" style={{ '--satir': satir } as CSSProperties}>
        {bolum.dersler.map((d) => (
          <button key={d.id} className={dersRengi(d.ad)} aria-pressed={d.id === dersId} onClick={() => setDersId(d.id)}>
            {d.ad}
            <Tik />
          </button>
        ))}
      </div>
      <button
        className="ana-dugme baslat-buyuk"
        disabled={!dersId || basladi}
        onClick={() => {
          if (!dersId) return;
          setBasladi(true);
          void baslat(uid, dersId).then((oldu) => oldu || setBasladi(false));
        }}
      >
        {dersId ? (
          <>
            <Oynat /> Başlat <span>{dersAdi(dersId)}</span>
          </>
        ) : (
          'Önce ders seç'
        )}
      </button>
    </div>
  );
}

/** Göreve bağlı kayıt kesinleşince çözülen soru sorulsun diye bildirilir. */
type Tamamlandi = (o: Oturum) => void;

export function DurdurDugmesi({ uid, oturum, tamamlandi }: { uid: string; oturum: Oturum; tamamlandi: Tamamlandi }) {
  const [durduruldu, setDurduruldu] = useState(false);
  return (
    <button
      className="ana-dugme"
      disabled={durduruldu}
      onClick={() => {
        setDurduruldu(true);
        const { yeni, sonuc } = durdur(uid, oturum);
        if (yeni.durum === 'tamam') tamamlandi(yeni);
        void sonuc.then((oldu) => oldu || setDurduruldu(false));
      }}
    >
      Durdur
    </button>
  );
}

export function Calisan({
  uid,
  oturum,
  gorevAdi,
  tamamlandi,
}: {
  uid: string;
  oturum: Oturum;
  gorevAdi: string | null;
  tamamlandi: Tamamlandi;
}) {
  const simdi = useSimdi(1000);
  const gecen = simdi - oturum.baslangic;
  const sayac = sayacYaz(gecen);
  const gun = gunAdi(oturum.baslangic, simdi);

  return (
    <div className="calisan">
      <h2>{dersAdi(oturum.dersId)}</h2>
      {gorevAdi && <p className="soluk calisan-gorevi">{gorevAdi}</p>}
      <div className="sayac-alani">
        <div className={sayac.length > 7 ? 'sayac uzun' : 'sayac'} role="timer">
          <span className="dev">{sayac.slice(0, -3)}</span>
          <span className="gizli-yazi">:</span>
          <span className="dev saniye">{sayac.slice(-2)}</span>
        </div>
        <p className="basladi">
          {gun !== 'Bugün' && (
            <>
              {gun}
              <br />
            </>
          )}
          {saatte(saatYaz(oturum.baslangic))}
          <br />
          başladın
        </p>
      </div>
      {gecen > ONAY_SINIRI && <p className="soluk">3 saati geçti; durdurunca süreyi sana soracağım.</p>}
      <DurdurDugmesi uid={uid} oturum={oturum} tamamlandi={tamamlandi} />
    </div>
  );
}

export function OnayKarti({
  uid,
  alan,
  oturum: o,
  simdi,
  tamamlandi,
}: {
  uid: string;
  alan: Alan;
  oturum: Oturum;
  simdi: number;
  tamamlandi: Tamamlandi;
}) {
  const [duzenle, setDuzenle] = useState(false);
  const [onaylandi, setOnaylandi] = useState(false);
  const bitis = o.bitis!;
  const uygun = oldugugibiOnaylanir(o.baslangic, bitis);

  return (
    <div className="kutu uyari">
      <h2>Bu süre doğru mu?</h2>
      <p>
        {dersAdi(o.dersId)}, {gunAdi(o.baslangic, simdi)} {saatYaz(o.baslangic)} – {saatYaz(bitis)}
      </p>
      {bitis >= o.baslangic && <p className="buyuk">{sureYaz(bitis - o.baslangic)}</p>}
      <p className="soluk">
        {uygun
          ? '3 saati geçti. Onaylayana kadar listeye eklenmez.'
          : bitis < o.baslangic
            ? 'Cihazlarının saati farklı olduğu için süre hesaplanamadı. Ne kadar çalıştığını yaz.'
            : '24 saati geçti. Ne kadar çalıştığını yaz.'}
      </p>
      <div className="yanyana">
        {uygun && (
          <button
            className="vurgulu"
            disabled={onaylandi}
            onClick={() => {
              setOnaylandi(true);
              const { yeni, sonuc } = onayla(uid, o);
              tamamlandi(yeni);
              void sonuc.then((oldu) => oldu || setOnaylandi(false));
            }}
          >
            Evet, doğru
          </button>
        )}
        <button onClick={() => setDuzenle(true)}>{uygun ? 'Düzelt ya da sil' : 'Süreyi yaz ya da sil'}</button>
      </div>
      {duzenle && (
        <Duzenle uid={uid} alan={alan} oturum={o} tamamlandi={tamamlandi} kapat={() => setDuzenle(false)} />
      )}
    </div>
  );
}
