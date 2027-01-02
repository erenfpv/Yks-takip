import { appleMi, type BildirimDurumu } from './bildirim';

/** Ayarlar'daki bölüm. `neden`: kayıtlar okunamıyorsa nedeni. */
export function Bildirimler({ bildirim: b, acik, neden }: { bildirim: BildirimDurumu; acik: boolean; neden: string | null }) {
  return (
    <section className="kutu bildirimler" aria-label="Bildirimler">
      <h3>Bildirimler</h3>
      {b.hal === 'acik' && b.secim ? (
        <>
          <label className="bildirim-satiri">
            <input
              type="checkbox"
              checked={b.secim.aksam}
              disabled={!acik}
              onChange={(e) => b.sec({ aksam: e.target.checked })}
            />
            <span>
              <b>17.30</b> Bugün kalan işlerin
            </span>
          </label>
          <label className="bildirim-satiri">
            <input
              type="checkbox"
              checked={b.secim.gece}
              disabled={!acik}
              onChange={(e) => b.sec({ gece: e.target.checked })}
            />
            <span>
              <b>23.00</b> Bugün neler yaptığın
            </span>
          </label>
          <button className="yazi-dugme" disabled={b.surer} onClick={() => void b.kapat()}>
            Bu cihazda kapat
          </button>
        </>
      ) : b.hal === 'reddedildi' ? (
        <>
          <p>Bu cihazda bildirim izni kapalı. Açmak için:</p>
          {appleMi() ? (
            <p className="soluk">Cihazın Ayarlar’ı → Bildirimler → YKS Takip → Bildirimlere İzin Ver.</p>
          ) : (
            <p className="soluk">
              YKS Takip simgesine uzun bas → Uygulama bilgileri → Bildirimler’i aç. Chrome’un içinden giriyorsan: adresin
              yanındaki simge → İzinler → Bildirimler.
            </p>
          )}
          <p className="soluk">Sonra uygulamayı kapatıp yeniden aç.</p>
        </>
      ) : b.hal === 'ana-ekran' ? (
        <p>
          iPhone ve iPad’de bildirim için önce uygulamayı ana ekrana ekle: Safari’de Paylaş → Ana Ekrana Ekle. Sonra
          oradan açıp buraya dön.
        </p>
      ) : b.hal === 'yok' ? (
        <p>Bu tarayıcı bildirim göstermiyor. Telefonunda aç.</p>
      ) : (
        <>
          <p className="soluk">
            17.30’da kalan işlerin, 23.00’te günün özeti gelir. Yalnızca açtığın cihaza gelir. Yalnızca telefonda açman
            yeterli.
          </p>
          <button className="vurgulu" disabled={!acik || b.surer} onClick={b.ac}>
            {b.surer ? 'Açılıyor…' : 'Bildirimleri aç'}
          </button>
          {b.hata && (
            <p className="hata" role="alert">
              Bildirimler açılamadı. İnternetini kontrol edip yeniden dene.
            </p>
          )}
        </>
      )}
      {!acik && neden && <p className="ikaz">Bildirimler şimdi açılamaz. {neden}</p>}
    </section>
  );
}

/** Haftalık Programım'da bu cihazda bir kez çıkar. */
export function BildirimKarti({ bildirim: b, ayarlariAc }: { bildirim: BildirimDurumu; ayarlariAc: () => void }) {
  if (!b.kart || (b.hal !== 'kapali' && b.hal !== 'ana-ekran')) return null;
  return (
    <section className="kutu" aria-label="Bildirimleri aç">
      <h2>Bildirimleri aç</h2>
      <p className="soluk">
        17.30’da bugün kalan işlerin, 23.00’te günün özeti gelsin. Yalnızca telefonda açman yeterli.
      </p>
      <div className="yanyana">
        <button
          className="vurgulu"
          onClick={() => {
            b.kartiKapat();
            ayarlariAc();
          }}
        >
          Ayarlar’a git
        </button>
        <button onClick={b.kartiKapat}>Kapat</button>
      </div>
    </section>
  );
}
