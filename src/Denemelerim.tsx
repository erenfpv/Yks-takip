import { Fragment, useMemo, useState } from 'react';
import { Aktar } from './Aktar';
import type { AnalizListeleri } from './aktarma';
import type { Analiz, AnalizVerisi } from './analiz';
import {
  SOSYAL,
  bransDersleri,
  adAnahtari,
  bransMi,
  bugunTarihi,
  denemeAnahtari,
  dersSonucu,
  gunAyYaz,
  hepsiSirayla,
  net,
  netYaz,
  sinavAdi,
  sinavDersleri,
  sinavi,
  tamMi,
  tarihYaz,
  toplamNet,
  turAdi,
  yuzde,
  yuzdeYaz,
  type Deneme,
  type Sinav,
} from './deneme';
import { DenemeFormu } from './DenemeFormu';
import { denemeEkle, denemeGuncelle, denemeSil } from './denemeler';
import { DenemeSayfasi } from './DenemeSayfasi';
import { DenemeSilme } from './DenemeSilme';
import type { Alan } from './dersler';
import { AnalizReddi, KarneReddi } from './DonguRetleri';
import type { useGezinme } from './gezinme';
import { CizgiGrafik, MiniCizgi, type Nokta } from './Grafik';
import { analizMi, denemeMi, karneMi, reddiKapat, type DenemeGirdisi, type Girdi } from './gunluk';
import type { DenemeDurumu, DonguDurumu, ProgramDurumu } from './kancalar';
import { Karne } from './Karne';
import type { KarneKonusu } from './karne';
import { analizYaz } from './kayitlar';
import { dersRengi } from './ortakDers';
import type { Gorev, Hafta } from './program';
import type { KonuDurumu } from './tekrar';
import { yeniKimlik } from './yazma';

interface Ozellik {
  uid: string;
  alan: Alan;
  denemeler: DenemeDurumu;
  dongu: DonguDurumu;
  konular: Map<string, KarneKonusu>;
  durumlar: Map<string, KonuDurumu>;
  program: ProgramDurumu;
  bugun: string;
  buHafta: Hafta | null;
  bugunku: Gorev[];
  /** Bu sekmede gösterilecek bütün retler. */
  retler: Girdi[];
  cevrimici: boolean;
  gezinme: ReturnType<typeof useGezinme>;
}

const BOS: Deneme[] = [];

export function Denemelerim(ozellik: Ozellik) {
  const { uid, alan, denemeler, dongu, konular, retler, cevrimici, gezinme } = ozellik;
  const reddedilen = retler.filter(denemeMi);
  const { hata, onbellekten, yenidenDene } = denemeler;
  const liste = denemeler.liste ?? BOS;
  const hazir = denemeler.liste !== null;
  const { ac, geri, kapat } = gezinme;
  const g = gezinme.gorunum('denemeler');
  const [bilgi, setBilgi] = useState<string | null>(null);

  const formuAc = (eski: Deneme | null, ret: DenemeGirdisi | null = null) => {
    setBilgi(null);
    ac({ sekme: 'denemeler', tur: 'form', eski, ilk: ret?.deneme ?? null, ret: ret?.deneme.surum ?? null });
  };

  /** `analizler`: sorulduğu andaki halleri. Arada eklenen kaçan soruyu görmeden silmeyi sunucu reddeder. */
  const sil = (silinecekler: Deneme[], analizler: Analiz[]) => {
    setBilgi(null);
    for (const d of silinecekler) {
      // Daha önce silinemediyse eski uyarısı kapanır; yine silinemezse yenisi çıkar.
      for (const r of reddedilen) if (r.tur === 'sil' && r.deneme.id === d.id) reddiKapat(uid, r.deneme.surum);
      denemeSil(uid, d, analizler.find((a) => a.id === d.id) ?? null);
    }
  };

  return (
    <>
      {/* Üstüne sayfa açılınca da yerinde durur; dönünce seçimler kaybolmaz. */}
      <div className="sutun" hidden={g !== null}>
        {hata && (
          <div className="kutu uyari" role="alert">
            <h2>Denemelerine ulaşılamadı</h2>
            <p>
              Uygulamanın yeni kural metni Firebase'e henüz yapıştırılmamış olabilir. Yapıştırıp yayınladıktan bir dakika
              sonra yeniden dene. Kronometre bundan etkilenmez.
            </p>
            <button onClick={yenidenDene}>Yeniden dene</button>
          </div>
        )}

        {dongu.hata && !hata && (
          <div className="kutu uyari" role="alert">
            <h2>Kaçan sorulara ve konu karnesine ulaşılamadı</h2>
            <p>
              Uygulamanın yeni kural metni Firebase'e henüz yapıştırılmamış olabilir. Yapıştırıp yayınladıktan bir dakika
              sonra yeniden dene. Denemelerin, programın ve kronometre bundan etkilenmez.
            </p>
            <button onClick={dongu.yenidenDene}>Yeniden dene</button>
          </div>
        )}

        {reddedilen.map((r) => (
          <div key={r.deneme.surum} className="kutu uyari" role="alert">
            <h2>{r.tur === 'sil' ? 'Bu deneme silinemedi' : 'Bu deneme kaydedilemedi'}</h2>
            <p>
              {r.deneme.ad}, {turAdi(r.deneme.tur, alan)}, {tarihYaz(r.deneme.tarih)}
            </p>
            {r.tur === 'sil' ? (
              <p className="soluk">Başka bir cihazda değişmiş olabilir. Son hali listede duruyor.</p>
            ) : (
              <>
                <p className="soluk">
                  Başka bir cihazda değişmiş ya da cihazda yer kalmamış olabilir. Yazdığın sayılar duruyor; formu açıp
                  yeniden kaydedebilirsin.
                </p>
                <button
                  className="vurgulu"
                  disabled={hata || !hazir}
                  onClick={() => formuAc(liste.find((d) => d.id === r.deneme.id) ?? null, r)}
                >
                  Formu bu sayılarla aç
                </button>
              </>
            )}
            <button onClick={() => reddiKapat(uid, r.deneme.surum)}>
              {r.tur === 'sil' ? 'Tamam' : 'Bu sayıları sil'}
            </button>
          </div>
        ))}

        {retler.filter(analizMi).map((r) => (
          <AnalizReddi key={r.kayit.surum} uid={uid} r={r} denemeler={liste} dongu={dongu} />
        ))}
        {retler.filter(karneMi).map((r) => (
          <KarneReddi key={r.kayit.surum} uid={uid} r={r} dongu={dongu} konular={konular} />
        ))}

        <div className="deneme-izgarasi">
          <div className="sutun">
            <section className="ust-kart" aria-label="Son deneme">
              <SonNet
                liste={liste}
                alan={alan}
                bosken={
                  !hazir || hata
                    ? 'Denemelerim'
                    : onbellekten && !cevrimici
                      ? 'Bu cihazda deneme yok. Başka cihazda eklediklerin internet gelince görünür.'
                      : 'Henüz deneme yok. İlkini ekle; grafikler kendiliğinden oluşur.'
                }
              />
              <div className="son-net-dugmeleri">
                <button disabled={hata || !hazir} onClick={() => formuAc(null)}>
                  Deneme ekle
                </button>
                <button
                  disabled={hata || !hazir}
                  onClick={() => {
                    setBilgi(null);
                    ac({ sekme: 'denemeler', tur: 'aktar' });
                  }}
                >
                  İçe aktar
                </button>
              </div>
            </section>
            {bilgi && (
              <p className="bilgi" role="status">
                {bilgi}
              </p>
            )}
            {liste.length > 0 && <GenelNet liste={liste} alan={alan} />}
          </div>
          {liste.length > 0 && (
            <div className="sutun">
              <DersGrafikleri liste={liste} alan={alan} />
              <Karne {...ozellik} />
              <DenemeListesi
                liste={liste}
                alan={alan}
                analizler={dongu.analizler}
                kapali={hata}
                ac={(id) => ac({ sekme: 'denemeler', tur: 'deneme', id })}
                sil={sil}
              />
            </div>
          )}
        </div>
      </div>

      {g && (
        <div className="sutun">
          <button className="yazi-dugme geri" onClick={geri}>
            ‹ Geri
          </button>
          {g.tur === 'deneme' && (
            <DenemeSayfasi
              uid={uid}
              alan={alan}
              deneme={liste.find((d) => d.id === g.id) ?? null}
              kapali={hata}
              dongu={dongu}
              konular={konular}
              duzelt={formuAc}
              sil={(d, analizler) => {
                kapat();
                sil([d], analizler);
              }}
            />
          )}
          {g.tur === 'form' && (
            <DenemeFormu
              alan={alan}
              eski={g.eski}
              ilk={g.ilk}
              mevcut={liste}
              kirliBildir={gezinme.kirliBildir}
              vazgec={geri}
              kaydet={(veri) => {
                if (g.eski) denemeGuncelle(uid, g.eski, veri);
                // Kaydedilemeyen deneme kendi kimliğiyle yeniden eklenir; kaçan soruları ona bağlıdır.
                else denemeEkle(uid, veri, reddedilen.find((r) => r.deneme.surum === g.ret)?.deneme.id);
                if (g.ret) reddiKapat(uid, g.ret);
                kapat();
              }}
            />
          )}
          {g.tur === 'aktar' && (
            <Aktar
              alan={alan}
              mevcut={liste}
              internetGerek={!cevrimici || onbellekten || (dongu.acik && dongu.onbellekten)}
              dongu={dongu}
              konular={konular}
              kaydet={(yeniler, eklenenler) => {
                for (const { veri, analiz } of yeniler) {
                  const id = denemeEkle(uid, veri);
                  if (analiz.kacanlar || analiz.konular) void analizYaz(uid, id, null, listeleriKoy(null, analiz));
                }
                for (const { deneme, analiz } of eklenenler) {
                  const eski = dongu.analizler.find((a) => a.id === deneme.id) ?? null;
                  void analizYaz(uid, deneme.id, eski, listeleriKoy(eski, analiz));
                }
                setBilgi(
                  [
                    yeniler.length > 0 && `${yeniler.length} deneme eklendi.`,
                    eklenenler.length > 0 && `${eklenenler.length} denemenin kaçan soruları eklendi.`,
                  ]
                    .filter(Boolean)
                    .join(' '),
                );
                kapat();
              }}
            />
          )}
        </div>
      )}
    </>
  );
}

/** Metinde olmayan liste olduğu gibi kalır. */
function listeleriKoy(eski: AnalizVerisi | null, { kacanlar, konular }: AnalizListeleri): AnalizVerisi {
  const kimlikle = <T,>(liste: T[]): Record<string, T> => Object.fromEntries(liste.map((x) => [yeniKimlik(), x]));
  return {
    kacanlar: kacanlar ? kimlikle(kacanlar) : (eski?.kacanlar ?? {}),
    konular: konular ? kimlikle(konular) : (eski?.konular ?? {}),
  };
}

const nokta = (d: Deneme, deger: number): Nokta => ({
  id: d.id,
  tarih: d.tarih,
  ad: d.ad,
  deger,
  brans: bransMi(d.tur),
});

/** Bütün dersleri girilmiş denemeler, eskiden yeniye. */
function tamDenemeler(liste: Deneme[], sinav: Sinav, alan: Alan) {
  const dersler = sinavDersleri(sinav, alan);
  return liste
    .filter((d) => d.tur === sinav && tamMi(d.sonuclar, dersler))
    .map((deneme) => ({ deneme, toplam: toplamNet(deneme.sonuclar, dersler)! }));
}

/** Son denemenin toplam neti ve bir öncekinden farkı. TYT yoksa ikinci sınav. */
function SonNet({ liste, alan, bosken }: { liste: Deneme[]; alan: Alan; bosken: string }) {
  const sinav = (['tyt', 'ayt'] as const).find((s) => tamDenemeler(liste, s, alan).length > 0);
  if (!sinav) {
    return (
      <div className="son-net">
        <p>{liste.length === 0 ? bosken : 'Bütün dersleri girilmiş TYT ya da AYT denemen olunca toplam netin burada yazar.'}</p>
      </div>
    );
  }
  const [son, onceki] = tamDenemeler(liste, sinav, alan).reverse();
  const fark = onceki ? son!.toplam - onceki.toplam : 0;
  const yazi = netYaz(son!.toplam);
  return (
    <div className="son-net">
      <span className={yazi.length > 5 ? 'dev uzun' : 'dev'}>{yazi}</span>
      <p>
        {sinavAdi(sinav, alan)} toplam net
        <span className="soluk">
          {gunAyYaz(son!.deneme.tarih, bugunTarihi())}
          {onceki && (fark === 0 ? ', öncekiyle' : ', öncekinden')}
          {onceki && (
            <>
              <br />
              {fark === 0 ? 'aynı' : `${netYaz(Math.abs(fark))} net ${fark > 0 ? 'fazla' : 'az'}`}
            </>
          )}
        </span>
      </p>
    </div>
  );
}

function GenelNet({ liste, alan }: { liste: Deneme[]; alan: Alan }) {
  return (
    <section aria-label="Genel net">
      <h2 className="gizli-yazi">Genel net</h2>
      <div className="grafik-izgara">
        {(['tyt', 'ayt'] as const).map((sinav) => {
          const dersler = sinavDersleri(sinav, alan);
          const denemeler = liste.filter((d) => d.tur === sinav);
          if (denemeler.length === 0) return null;
          const sosyalsiz = denemeler.filter((d) => dersler.some((x) => x.id === SOSYAL) && !d.sonuclar[SOSYAL]);
          const kalan = denemeler.filter((d) => !sosyalsiz.includes(d));
          const tamlar = tamDenemeler(kalan, sinav, alan);
          const eksik = kalan.length - tamlar.length;
          return (
            <div key={sinav} className="kutu">
              {tamlar.length > 0 ? (
                <CizgiGrafik
                  baslik={`${sinavAdi(sinav, alan)} toplam net`}
                  noktalar={tamlar.map(({ deneme, toplam }) => nokta(deneme, toplam))}
                  yaz={netYaz}
                />
              ) : (
                <h3 className="grafik-ad">{sinavAdi(sinav, alan)} toplam net</h3>
              )}
              {sosyalsiz.length > 0 && (
                <p className="soluk">Sosyal'i girilmemiş {sosyalsiz.length} deneme bu grafikte yok.</p>
              )}
              {eksik > 0 && (
                <p className="soluk">Bütün dersleri girilmemiş {eksik} deneme bu grafikte yok; toplamı düşük görünürdü.</p>
              )}
            </div>
          );
        })}
        <BransNeti liste={liste} alan={alan} />
      </div>
    </section>
  );
}

function BransNeti({ liste, alan }: { liste: Deneme[]; alan: Alan }) {
  const [secili, setSecili] = useState<string | null>(null);
  const gruplar = useMemo(() => {
    const bulunan: { id: string; ad: string; noktalar: Nokta[] }[] = [];
    for (const sinav of ['tyt', 'ayt'] as const) {
      const dersler = sinavDersleri(sinav, alan);
      const denemeler = liste.filter((d) => bransMi(d.tur) && sinavi(d.tur) === sinav);
      for (const ders of hepsiSirayla(dersler)) {
        const noktalar = denemeler
          .filter((d) => bransDersleri(d.sonuclar, dersler).some((b) => b.id === ders.id))
          .map((d) => nokta(d, net(dersSonucu(d.sonuclar, ders)!)));
        if (noktalar.length > 0) {
          bulunan.push({ id: `${sinav}-${ders.id}`, ad: `${sinavAdi(sinav, alan)} ${ders.ad}`, noktalar });
        }
      }
    }
    return bulunan;
  }, [liste, alan]);

  const grup = gruplar.find((x) => x.id === secili) ?? gruplar[0];
  if (!grup) return null;
  return (
    <div className="kutu">
      {gruplar.length > 1 && (
        <label>
          Branş denemesi
          <select value={grup.id} onChange={(e) => setSecili(e.target.value)}>
            {gruplar.map((x) => (
              <option key={x.id} value={x.id}>
                {x.ad}
              </option>
            ))}
          </select>
        </label>
      )}
      <CizgiGrafik
        baslik={`${grup.ad} branş neti`}
        noktalar={grup.noktalar.map((n) => ({ ...n, brans: false }))}
        yaz={netYaz}
      />
    </div>
  );
}

function DersGrafikleri({ liste, alan }: { liste: Deneme[]; alan: Alan }) {
  const sinavlar = (['tyt', 'ayt'] as const).filter((s) => liste.some((d) => sinavi(d.tur) === s));
  const [secili, setSecili] = useState<Sinav>('tyt');
  const [oran, setOran] = useState(false);
  /** Grafiği açık olan ders. */
  const [acik, setAcik] = useState<string | null>(null);
  const sinav = sinavlar.includes(secili) ? secili : sinavlar[0]!;

  const grafikler = useMemo(
    () =>
      hepsiSirayla(sinavDersleri(sinav, alan)).flatMap((ders) => {
        const noktalar = liste
          .filter((d) => sinavi(d.tur) === sinav)
          .flatMap((d) => {
            const s = dersSonucu(d.sonuclar, ders);
            return s ? [nokta(d, oran ? yuzde(s) : net(s))] : [];
          });
        return noktalar.length > 0 ? [{ id: ders.id, ad: ders.ad, noktalar }] : [];
      }),
    [liste, alan, sinav, oran],
  );
  const yaz = oran ? yuzdeYaz : netYaz;

  return (
    <section className="kutu ders-karti" aria-label="Ders grafikleri">
      <div className="kart-basi">
        <h2>Ders ders</h2>
        <div className="suzgec">
          {sinavlar.length > 1 && (
            <div className="sekmeler">
              {sinavlar.map((s) => (
                <button key={s} aria-pressed={s === sinav} onClick={() => setSecili(s)}>
                  {sinavAdi(s, alan)}
                </button>
              ))}
            </div>
          )}
          <div className="sekmeler">
            <button aria-pressed={!oran} onClick={() => setOran(false)}>
              Net
            </button>
            <button aria-pressed={oran} onClick={() => setOran(true)}>
              Yüzde
            </button>
          </div>
        </div>
      </div>
      <div className="kareler">
        {grafikler.map((x) => (
          <Fragment key={x.id}>
            <button
              className={`ders-karesi ${dersRengi(x.ad)}`}
              aria-expanded={x.id === acik}
              onClick={() => setAcik(x.id === acik ? null : x.id)}
            >
              <span>
                <span>{x.ad}</span>
                <span className="kare-sayi">{yaz(x.noktalar.at(-1)!.deger)}</span>
              </span>
              <MiniCizgi degerler={x.noktalar.map((n) => n.deger)} />
            </button>
            {x.id === acik && (
              <div className="kare-grafigi">
                <CizgiGrafik baslik={x.ad} noktalar={x.noktalar} yaz={yaz} />
                {x.noktalar.some((n) => n.brans) && (
                  <p className="aciklama soluk">
                    <span className="nokta-ornek" /> Tam deneme <span className="nokta-ornek brans" /> Branş denemesi
                  </p>
                )}
              </div>
            )}
          </Fragment>
        ))}
      </div>
    </section>
  );
}

interface ListeOzelligi {
  liste: Deneme[];
  alan: Alan;
  analizler: Analiz[];
  kapali: boolean;
  ac: (id: string) => void;
  sil: (silinecekler: Deneme[], analizler: Analiz[]) => void;
}

function DenemeListesi({ liste, alan, analizler, kapali, ac, sil }: ListeOzelligi) {
  /** İşaretlenen kimlikler. null: seçim kapalı. */
  const [secim, setSecim] = useState<string[] | null>(null);
  const [silinecekler, setSilinecekler] = useState<{ denemeler: Deneme[]; analizler: Analiz[] } | null>(null);
  const sirali = [...liste].reverse();
  // İşaretliyken başka cihazda silinen deneme artık sayılmaz.
  const secililer = sirali.filter((d) => secim?.includes(d.id));

  const bugun = bugunTarihi();
  const sayilar = new Map<string, number>();
  for (const d of liste) sayilar.set(denemeAnahtari(d), (sayilar.get(denemeAnahtari(d)) ?? 0) + 1);
  return (
    <section className="kutu liste-karti" aria-label="Deneme listesi">
      <div className="liste-basi">
        <h2>Denemeler</h2>
        {secim ? (
          <label className="tumunu-sec">
            <input
              type="checkbox"
              checked={secililer.length === liste.length}
              onChange={(e) => setSecim(e.target.checked ? liste.map((d) => d.id) : [])}
            />
            Tümünü seç
          </label>
        ) : (
          <button disabled={kapali} onClick={() => setSecim([])}>
            Seç
          </button>
        )}
      </div>
      <ul className="deneme-listesi">
        {sirali.map((d) => {
          const dersler = sinavDersleri(sinavi(d.tur), alan);
          const toplam = toplamNet(d.sonuclar, dersler);
          const tur = turAdi(d.tur, alan);
          const ayni = sayilar.get(denemeAnahtari(d))! > 1;
          // Türü adında zaten yazıyorsa yinelenmez.
          const turGerek = !adAnahtari(d.ad).includes(adAnahtari(tur));
          const satir = (
            <>
              <span className="deneme-adi">
                {d.ad}
                {(turGerek || ayni) && (
                  <span className="soluk">
                    {turGerek && tur}
                    {turGerek && ayni && ', '}
                    {ayni && <span className="ikaz">aynısı var</span>}
                  </span>
                )}
              </span>
              <span className="soluk">{gunAyYaz(d.tarih, bugun)}</span>
              <span className="deneme-neti">{toplam === null ? '–' : netYaz(toplam)} net</span>
            </>
          );
          return (
            <li key={d.id}>
              {secim ? (
                <label>
                  <input
                    type="checkbox"
                    checked={secim.includes(d.id)}
                    onChange={(e) => setSecim(e.target.checked ? [...secim, d.id] : secim.filter((id) => id !== d.id))}
                  />
                  {satir}
                </label>
              ) : (
                <button onClick={() => ac(d.id)}>{satir}</button>
              )}
            </li>
          );
        })}
      </ul>
      {secim && (
        <div className="yanyana secim-cubugu">
          <button
            className="tehlike"
            disabled={kapali || secililer.length === 0}
            onClick={() => setSilinecekler({ denemeler: secililer, analizler })}
          >
            {secililer.length === 0 ? 'Sil' : `${secililer.length} denemeyi sil`}
          </button>
          <button onClick={() => setSecim(null)}>Vazgeç</button>
        </div>
      )}
      {silinecekler && (
        <DenemeSilme
          alan={alan}
          {...silinecekler}
          sil={() => {
            setSilinecekler(null);
            setSecim(null);
            sil(silinecekler.denemeler, silinecekler.analizler);
          }}
          vazgec={() => setSilinecekler(null)}
        />
      )}
    </section>
  );
}
