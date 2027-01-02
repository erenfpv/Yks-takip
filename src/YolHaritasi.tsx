import { useState } from 'react';
import {
  ADIM_ADI_SINIRI,
  ADIM_NOTU_SINIRI,
  ADIM_SINIRI,
  GRUP_SINIRI,
  adimGruplari,
  adimSatirlari,
  adimVerisi,
  bitenler,
  degisenler,
  type Adim,
  type AdimGrubu,
  type AdimVerisi,
} from './adim';
import { adimDegistir, adimSil, adimlariEkle } from './adimlar';
import { adAnahtari, tarihGecerli, tarihYaz } from './deneme';
import { reddiKapat, type AdimGirdisi } from './gunluk';
import { useTekSefer, type YolDurumu } from './kancalar';
import { Pencere } from './Pencere';
import { Ok } from './Simge';

/** Uzun işlerin adımları. Haftalara bağlı değildir. */
export function YolHaritasi({ uid, yol, cevrimici }: { uid: string; yol: YolDurumu; cevrimici: boolean }) {
  // null: pencere kapalı. 'yeni': adım ekleniyor.
  const [acik, setAcik] = useState<Adim | 'yeni' | null>(null);
  const adimlar = yol.adimlar ?? [];
  const kapali = yol.hata || yol.adimlar === null;
  const t = bitenler(adimlar);
  const gruplar = adimGruplari(adimlar);

  return (
    <section className="sutun" aria-label="Yol Haritası">
      <p className="soluk">Uzun işlerin adımları. Haftalar değişse de burada durur.</p>
      {!kapali && t.hepsi === 0 && (
        <p className="soluk">
          {yol.onbellekten && !cevrimici
            ? 'Bu cihazda adım yok. Başka cihazda eklediklerin internet gelince görünür.'
            : 'Henüz adım yok. Örneğin bir kitabın testlerini adım adım yazıp bitirdikçe işaretle.'}
        </p>
      )}
      {t.hepsi > 0 && (
        <div className="yol-toplami">
          <p>
            <strong>%{Math.round(t.yuzde)}</strong> bitti, {t.biten} / {t.hepsi} adım
          </p>
          <div className="cubuklar" aria-hidden="true">
            <div className="kanal">
              <i style={{ left: 0, width: `${t.yuzde}%` }} />
            </div>
          </div>
        </div>
      )}
      <div className="adim-gruplari">
        {gruplar.map((g) => (
          <Grup key={adAnahtari(g.ad)} uid={uid} grup={g} kapali={kapali} duzelt={setAcik} />
        ))}
      </div>
      <button disabled={kapali} onClick={() => setAcik('yeni')}>
        Adım ekle
      </button>

      {acik && (
        <AdimPenceresi
          uid={uid}
          // Pencere açıkken başka cihazdan değişiklik gelirse son halin üstüne yazılır.
          adim={acik === 'yeni' ? null : (adimlar.find((a) => a.id === acik.id) ?? acik)}
          adimlar={adimlar}
          gruplar={gruplar.map((g) => g.ad).filter(Boolean)}
          kapat={() => setAcik(null)}
        />
      )}
    </section>
  );
}

/** Kapalı satırın sağında yazan: "%38" */
export function yolBilgisi(yol: YolDurumu): string | null {
  const t = bitenler(yol.adimlar ?? []);
  return t.hepsi > 0 ? `%${Math.round(t.yuzde)}` : null;
}

/** Kapalı satırda gizli kalmasın diye sayfanın üstünde durur. */
export function YolHatasi({ yol }: { yol: YolDurumu }) {
  return (
    <div className="kutu uyari" role="alert">
      <h2>Yol haritasına ulaşılamadı</h2>
      <p>
        Uygulamanın yeni kural metni Firebase'e henüz yapıştırılmamış olabilir. Yapıştırıp yayınladıktan bir dakika sonra
        yeniden dene. O zamana kadar hedef çizgisi de değiştirilemez; program, grafikler ve kronometre bundan etkilenmez.
      </p>
      <button onClick={yol.yenidenDene}>Yeniden dene</button>
    </div>
  );
}

function Grup({
  uid,
  grup,
  kapali,
  duzelt,
}: {
  uid: string;
  grup: AdimGrubu;
  kapali: boolean;
  duzelt: (a: Adim) => void;
}) {
  const { biten, hepsi, yuzde } = bitenler(grup.adimlar);
  // Biten grup kapalı gelir; son adım işaretlenince kendiliğinden kapanmaz.
  const [acik] = useState(biten < hepsi);
  return (
    <details open={acik}>
      <summary>
        <span>{grup.ad || 'Grupsuz'}</span>
        <span className="soluk">
          {biten} / {hepsi}, %{Math.round(yuzde)}
        </span>
        <Ok />
      </summary>
      <ul className="gorevler">
        {grup.adimlar.map((a) => (
          <AdimSatiri key={a.id} uid={uid} adim={a} kapali={kapali} duzelt={duzelt} />
        ))}
      </ul>
    </details>
  );
}

function AdimSatiri({
  uid,
  adim: a,
  kapali,
  duzelt,
}: {
  uid: string;
  adim: Adim;
  kapali: boolean;
  duzelt: (a: Adim) => void;
}) {
  const [mesgul, calistir] = useTekSefer(a.surum);
  return (
    <li>
      <label className="isaretle">
        <input
          type="checkbox"
          aria-label={a.ad}
          checked={a.bitti}
          disabled={kapali || mesgul}
          onChange={() => calistir(() => adimDegistir(uid, a, { bitti: !a.bitti }))}
        />
      </label>
      <div className="gorev-govde">
        <p className="gorev-ad">{a.ad}</p>
        {a.bitis && <p className="gorev-bilgi">Bitiş: {tarihYaz(a.bitis)}</p>}
        {a.not && <p className="gorev-bilgi">{a.not}</p>}
      </div>
      <button className="kucuk-dugme" aria-label={`${a.ad}: Düzelt`} disabled={kapali} onClick={() => duzelt(a)}>
        Düzelt
      </button>
    </li>
  );
}

function AdimPenceresi({
  uid,
  adim,
  adimlar,
  gruplar,
  kapat,
}: {
  uid: string;
  /** null: yeni adım. */
  adim: Adim | null;
  adimlar: Adim[];
  gruplar: string[];
  kapat: () => void;
}) {
  const [acilis] = useState<AdimVerisi>(() =>
    adim ? adimVerisi(adim) : { ad: '', grup: '', bitis: '', bitti: false, not: '' },
  );
  const [form, setForm] = useState(acilis);
  const [hatalar, setHatalar] = useState<string[]>([]);
  const [soru, setSoru] = useState<'sil' | 'vazgec' | null>(null);
  const degis = (d: Partial<AdimVerisi>) => setForm((f) => ({ ...f, ...d }));
  const degisen = degisenler(form, acilis);
  const vazgec = () => (Object.keys(degisen).length > 0 ? setSoru('vazgec') : kapat());

  function kaydet() {
    const duz = (s: string) => s.replace(/\s+/g, ' ').trim();
    const adlar = adim ? [duz(form.ad)].filter(Boolean) : adimSatirlari(form.ad);
    const h: string[] = [];
    if (adlar.length === 0) h.push('Adımı yaz.');
    if (adlar.length > ADIM_SINIRI) h.push(`Bir seferde en çok ${ADIM_SINIRI} adım eklenebilir.`);
    const uzun = adlar.find((a) => a.length > ADIM_ADI_SINIRI);
    if (uzun) h.push(`Bir adım en çok ${ADIM_ADI_SINIRI} harf olabilir: "${uzun.slice(0, 40)}…"`);
    if (form.bitis && !tarihGecerli(form.bitis)) h.push('Bitiş tarihini kontrol et.');
    setHatalar(h);
    if (h.length > 0) return;
    const temiz = { ...form, grup: duz(form.grup), not: form.not.trim() };
    if (adim) {
      const d = degisenler({ ...temiz, ad: adlar[0]! }, acilis);
      if (Object.keys(d).length > 0) void adimDegistir(uid, adim, d);
    } else {
      adimlariEkle(uid, adlar, temiz, adimlar);
    }
    kapat();
  }

  if (soru) {
    return (
      <Pencere
        key={soru}
        baslik={soru === 'sil' ? 'Bu adım silinsin mi?' : 'Yazdıkların silinsin mi?'}
        kapat={() => setSoru(null)}
      >
        <p>{soru === 'sil' ? `"${adim!.ad}" bütün cihazlarından silinir.` : 'Henüz kaydetmedin. Çıkarsan yazdıkların kaybolur.'}</p>
        <div className="yanyana">
          <button
            className="tehlike"
            onClick={() => {
              if (soru === 'sil') adimSil(uid, adim!);
              kapat();
            }}
          >
            {soru === 'sil' ? 'Evet, sil' : 'Sil ve çık'}
          </button>
          <button onClick={() => setSoru(null)}>{soru === 'sil' ? 'Vazgeç' : 'Yazmaya dön'}</button>
        </div>
      </Pencere>
    );
  }
  return (
    <Pencere key="form" baslik={adim ? 'Adımı düzelt' : 'Adım ekle'} kapat={vazgec}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          kaydet();
        }}
      >
        <label>
          Adım
          {adim ? (
            <input value={form.ad} maxLength={ADIM_ADI_SINIRI} onChange={(e) => degis({ ad: e.target.value })} />
          ) : (
            <textarea rows={4} value={form.ad} onChange={(e) => degis({ ad: e.target.value })} />
          )}
        </label>
        {!adim && (
          <p className="soluk">Alt alta birden çok adım yazabilirsin; her satır ayrı bir adım olur. Aşağıdakiler hepsine yazılır.</p>
        )}
        <label>
          Grup
          <input
            value={form.grup}
            maxLength={GRUP_SINIRI}
            placeholder="boş kalabilir"
            list="yol-gruplari"
            onChange={(e) => degis({ grup: e.target.value })}
          />
        </label>
        <datalist id="yol-gruplari">
          {gruplar.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <label>
          Bitiş tarihi
          <input type="date" value={form.bitis} onChange={(e) => degis({ bitis: e.target.value })} />
        </label>
        <label>
          Not
          <input
            value={form.not}
            maxLength={ADIM_NOTU_SINIRI}
            placeholder="boş kalabilir"
            onChange={(e) => degis({ not: e.target.value })}
          />
        </label>
        {hatalar.length > 0 && (
          <div className="hata" role="alert">
            {hatalar.map((h) => (
              <p key={h}>{h}</p>
            ))}
          </div>
        )}
        <button className="ana-dugme">{adim ? 'Kaydet' : 'Ekle'}</button>
        {adim && (
          <button type="button" className="tehlike" onClick={() => setSoru('sil')}>
            Adımı sil
          </button>
        )}
        <button type="button" onClick={vazgec}>
          Vazgeç
        </button>
      </form>
    </Pencere>
  );
}

const ALANLAR: { alan: keyof AdimVerisi; ad: string; yaz: (a: AdimVerisi) => string }[] = [
  { alan: 'ad', ad: 'Adım', yaz: (a) => a.ad },
  { alan: 'grup', ad: 'Grup', yaz: (a) => a.grup || 'yok' },
  { alan: 'bitis', ad: 'Bitiş', yaz: (a) => (a.bitis ? tarihYaz(a.bitis) : 'yok') },
  { alan: 'bitti', ad: 'İşaret', yaz: (a) => (a.bitti ? 'bitti' : 'bitmedi') },
  { alan: 'not', ad: 'Not', yaz: (a) => a.not || 'yok' },
];

/** Kabul edilmeyen değişiklik: yalnızca kullanıcının dokunduğu alanlar yeniden uygulanabilir. */
export function AdimReddi({ uid, r, yol }: { uid: string; r: AdimGirdisi; yol: YolDurumu }) {
  const { adim: a } = r;
  // Liste okunamaz olunca kaydedilmemiş hal ekranda takılı kalabilir; o, kayıtlı olan değildir.
  const okunamadi = yol.hata || yol.adimlar === null;
  const simdiki = (!okunamadi && yol.adimlar?.find((x) => x.id === a.id)) || null;
  const degisen = degisenler(a, r.temel);
  const kapat = () => reddiKapat(uid, a.surum);

  if (r.tur === 'sil') {
    return (
      <div className="kutu uyari" role="alert">
        <h2>Bu adım silinemedi</h2>
        <p>{a.ad}</p>
        <p className="soluk">Başka bir cihazda değişmiş olabilir. Son hali yol haritasında duruyor.</p>
        <button onClick={kapat}>Tamam</button>
      </div>
    );
  }
  return (
    <div className="kutu uyari" role="alert">
      <h2>Yol haritasındaki değişiklik kaydedilemedi</h2>
      <p>{a.ad}</p>
      <ul>
        {ALANLAR.filter(({ alan }) => (simdiki ? alan in degisen : a[alan] && alan !== 'ad')).map(({ alan, ad, yaz }) => (
          <li key={alan}>
            {ad}: {yaz(a)}
            {simdiki && <span className="soluk"> (şu an kayıtlı olan: {yaz(simdiki)})</span>}
          </li>
        ))}
      </ul>
      <p className="soluk">
        {okunamadi
          ? 'Yol haritası şu an okunamıyor. Yazdıkların burada duruyor; okununca buradan yeniden kaydedebilirsin.'
          : simdiki
            ? 'Başka bir cihazda değişmiş ya da cihazda yer kalmamış olabilir.'
            : 'Bu adım kayıtlı değil: eklenememiş ya da başka bir cihazda silinmiş olabilir.'}
      </p>
      <button
        className="vurgulu"
        disabled={okunamadi}
        onClick={() => {
          if (simdiki) void adimDegistir(uid, simdiki, degisen);
          else adimlariEkle(uid, [a.ad], adimVerisi(a), yol.adimlar ?? []);
          kapat();
        }}
      >
        {simdiki ? 'Değişikliğimi yeniden uygula' : 'Yeniden ekle'}
      </button>
      <button onClick={kapat}>{simdiki ? 'Kayıtlı olan kalsın' : 'Eklenmesin'}</button>
    </div>
  );
}
