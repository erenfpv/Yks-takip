import { useEffect, useMemo, useState } from 'react';
import { Ayarlar } from './Ayarlar';
import { useBildirim } from './bildirim';
import { bugunTarihi } from './deneme';
import { Denemelerim } from './Denemelerim';
import type { Alan } from './dersler';
import { dersAdi } from './dersler';
import { useGezinme, type Sekme } from './gezinme';
import { SoruPenceresi } from './GorevPencereleri';
import {
  adimMi,
  analizMi,
  cihazMi,
  denemeMi,
  gunMu,
  ilerlemeMi,
  karneMi,
  oturumMu,
  programMi,
  reddiKapat,
  sonrayaMi,
  type Girdi,
} from './gunluk';
import {
  useCevrimici,
  useDenemeler,
  useDongu,
  useGunluk,
  useKayitlar,
  useProgram,
  useSimdi,
  useYolHaritasi,
} from './kancalar';
import { KalanGun } from './KalanGun';
import { konulariTopla } from './karne';
import { Calisan, OnayKarti, Secici } from './Kronometre';
import { Liste } from './Liste';
import { baslat, type Birlikte } from './oturumlar';
import { Pencere } from './Pencere';
import { Kisi } from './Simge';
import { SiradakiIs } from './SiradakiIs';
import { bagHaftasi, elleyiKirp, gorevBagi, gununHaftasi, kronometreDersi, type Gorev } from './program';
import { Program } from './Program';
import { birlikteDuzelt } from './programlar';
import { gunAdi, saatYaz, sureYaz, type Oturum } from './sure';
import { TekrarSonucu, type TekrarDurumu } from './Tekrar';
import { bugununTekrarlari, isinTekrari, kodlariTopla, konuDurumlari, type TekrarOnerisi } from './tekrar';
import { tekrarBitir, tekrarIsiYaz } from './tekrarlar';

const SAYFA = 50;

const SEKMELER: { id: Sekme; ad: string }[] = [
  { id: 'denemeler', ad: 'Denemelerim' },
  { id: 'kronometre', ad: 'Kronometre' },
  { id: 'program', ad: 'Haftalık Programım' },
];

export function Ana({ uid, eposta, alan }: { uid: string; eposta: string; alan: Alan }) {
  const [adet, setAdet] = useState(SAYFA);
  const [ayarlar, setAyarlar] = useState(false);
  const gezinme = useGezinme();
  const { sekme } = gezinme;
  const { aciklar, sonlar, hata } = useKayitlar(uid, adet);
  const denemeler = useDenemeler(uid);
  const dongu = useDongu(uid);
  const bildirim = useBildirim(uid, dongu);
  const konular = useMemo(
    () => konulariTopla(denemeler.liste ?? [], dongu.analizler, dongu.karne),
    [denemeler.liste, dongu.analizler, dongu.karne],
  );
  const bekleyen = useGunluk('bekleyen', uid);
  const reddedilen = useGunluk('reddedilen', uid);
  const cevrimici = useCevrimici();
  const simdi = useSimdi(30_000);
  const zaman = new Date(simdi);
  const bugun = bugunTarihi(zaman);
  const program = useProgram(uid, bugun, [
    ...(aciklar?.oturumlar ?? []).flatMap((o) => (o.gorev ? [bagHaftasi(o.gorev)] : [])),
    // Kabul edilmeyen işaretin yanında görevin şimdiki hali de gösterilir.
    ...reddedilen.filter(ilerlemeMi).map((g) => g.ilerleme.hafta),
  ]);
  const yol = useYolHaritasi(uid);
  const birlikte: Birlikte = (eski, yeni) => {
    const g = program.gorevBul(eski.gorev);
    const e = g && elleyiKirp(g, eski, yeni);
    return e ? birlikteDuzelt(uid, g, e.elle, e.dk, e.soru) : null;
  };
  // Göreve bağlı kronometre durunca çözülen soru, tekrarsa sonucu sorulur.
  const [soruSor, setSoruSor] = useState<Oturum | null>(null);
  const [sonucSor, setSonucSor] = useState<{ tekrar: TekrarOnerisi; is: Gorev | null; gun: string } | null>(null);
  const tamamlandi = (o: Oturum) => {
    if (!o.gorev) return;
    const is = program.gorevBul(o.gorev);
    const t = is && tekrar.acikMi(is);
    if (t) tekrar.bitir(t, is);
    else setSoruSor(o);
  };

  // Tarayıcı yer açmak için cihazdaki kayıtları silmesin.
  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => {});
  }, []);

  // Uygulama açıkken bildirime dokunulursa: public/bildirim-sw.js
  useEffect(() => {
    const gelen = (e: MessageEvent<{ tur?: string } | null>) => {
      if (e.data?.tur !== 'programi-ac') return;
      setAyarlar(false);
      gezinme.sekmeSec('program');
      window.scrollTo(0, 0);
    };
    navigator.serviceWorker?.addEventListener('message', gelen);
    return () => navigator.serviceWorker?.removeEventListener('message', gelen);
  });

  const calisanlar = aciklar?.oturumlar.filter((o) => o.durum === 'acik') ?? [];
  const onaylar = aciklar?.oturumlar.filter((o) => o.durum === 'onay') ?? [];

  // ---- Görevden kronometre başlatma: Haftalık Programım ve "Sıradaki iş" kartı ----
  // Çift dokunuş iki kronometre başlatmasın; kronometre görününce ya da durunca açılır.
  const [basliyor, setBasliyor] = useState(false);
  const calisanSayisi = calisanlar.length;
  useEffect(() => setBasliyor(false), [calisanSayisi]);
  const programKapali = program.hata || !program.hazir || program.haftalar === null;
  const gorevBaslat =
    !programKapali && !!aciklar && calisanSayisi === 0 && !basliyor
      ? (g: Pick<Gorev, 'id' | 'hafta' | 'ders'>) => {
          setBasliyor(true);
          void baslat(uid, kronometreDersi(g.ders, alan), gorevBagi(g)).then((oldu) => oldu || setBasliyor(false));
        }
      : null;
  const buHafta = gununHaftasi(program.haftalar ?? [], bugun, zaman.getHours());
  const bugunku = (buHafta && program.icerik(buHafta)?.gorevler.filter((g) => g.gun === bugun)) ?? [];

  // ---- Tekrar ----
  const durumlar = useMemo(
    () => konuDurumlari(konular.values(), denemeler.liste ?? [], bugun),
    [konular, denemeler.liste, bugun],
  );
  const kodlar = useMemo(() => kodlariTopla(konular.values()), [konular]);
  // Bugünün işleri okunmadan öneri çıkmaz: başlatılmış tekrar ikinci kez önerilirdi. Ortak Cumartesi'de
  // tekrar öğleden önce, biten haftada başlatılmış olabilir.
  const bugununHaftalari = (program.haftalar ?? []).filter((h) => h.baslangic <= bugun && bugun <= h.bitis);
  const bugununHalleri = bugununHaftalari.flatMap((h) => program.icerik(h) ?? []);
  const tekrarAcik = dongu.acik && !programKapali && bugununHalleri.length === bugununHaftalari.length;
  const bugununIsleri = bugununHalleri.flatMap((h) => h.gorevler.filter((g) => g.gun === bugun));
  const acikMi = (g: Gorev) => (dongu.acik && !g.yapildi ? isinTekrari(g, kodlar) : null);
  const bosSira = Math.min(99, Math.max(0, ...bugunku.map((g) => g.sira)) + 1);
  const tekrar: TekrarDurumu = {
    oneriler: tekrarAcik
      ? bugununTekrarlari(konular.values(), durumlar, bugun, bugununIsleri.flatMap((g) => isinTekrari(g, kodlar) ?? []))
      : [],
    baslat:
      gorevBaslat && buHafta
        ? (t) => {
            const { id, ders } = tekrarIsiYaz(uid, t, alan, buHafta.id, bugun, bosSira);
            gorevBaslat({ id, ders, hafta: buHafta.id });
          }
        : null,
    oburHaftada: bugununIsleri.filter((g) => g.hafta !== buHafta?.id && acikMi(g)),
    acikMi,
    bitir: (t, is) => setSonucSor({ tekrar: t, is, gun: is?.gun ?? bugun }),
  };

  const esitlendi =
    bekleyen.length === 0 &&
    !!aciklar &&
    !aciklar.onbellekten &&
    !!sonlar &&
    !sonlar.onbellekten &&
    (denemeler.hata || !denemeler.onbellekten) &&
    (program.hata || !program.onbellekten) &&
    (yol.hata || !yol.onbellekten) &&
    (dongu.hata || !dongu.onbellekten);
  // Cihazdaki kopya sunucudakinden kısa olabilir: "daha eski" istendiyse ya da internetsiz silindiyse.
  const silinen = bekleyen.filter((g) => oturumMu(g) && g.tur === 'sil').length;
  const eksikOlabilir =
    !!sonlar?.onbellekten && (adet > SAYFA || sonlar.oturumlar.length + silinen > adet);
  const durum = !cevrimici ? 'yok' : esitlendi ? 'tamam' : 'suruyor';

  const denemelerde = (g: Girdi) => denemeMi(g) || analizMi(g) || karneMi(g);
  const isaretli: Record<Sekme, boolean> = {
    denemeler: reddedilen.some(denemelerde),
    kronometre: reddedilen.some(oturumMu),
    program: reddedilen.some((g) => ilerlemeMi(g) || programMi(g) || adimMi(g) || gunMu(g) || sonrayaMi(g) || cihazMi(g)),
  };

  return (
    <>
      <div className="sayfa">
        <header className="ust">
          <h1 className="gizli-yazi">YKS Takip</h1>
          <nav className="ust-sekmeler" aria-label="Sayfalar">
            {SEKMELER.map((s) => (
              <button key={s.id} aria-current={s.id === sekme ? 'page' : undefined} onClick={() => gezinme.sekmeSec(s.id)}>
                {s.ad}
                {isaretli[s.id] && <span className="isaret" role="img" aria-label="uyarı var" />}
              </button>
            ))}
          </nav>
          <button className="ayarlar-dugmesi" aria-label="Ayarlar" onClick={() => setAyarlar(true)}>
            <Kisi />
          </button>
        </header>

        <main className="sutunlar" hidden={sekme !== 'kronometre'}>
          <section className="sutun" aria-label="Kronometre">
            {/* Kronometre çalışırken yerini büyük sayaç alır. */}
            {calisanlar.length === 0 && <KalanGun alan={alan} simdi={simdi} />}
            {aciklar && calisanlar.length === 0 && !programKapali && (
              <SiradakiIs gorevler={bugunku} baslat={gorevBaslat} hepsiniAc={() => gezinme.sekmeSec('program')} />
            )}

            {hata && (
              <div className="kutu uyari" role="alert">
                <p>Kayıtlarına ulaşılamadı. İnternetini kontrol edip yeniden dene.</p>
                <button onClick={() => location.reload()}>Yeniden dene</button>
              </div>
            )}

            {reddedilen.filter(oturumMu).map(({ tur, oturum: o }) => (
              <div key={o.surum} className="kutu uyari" role="alert">
                <h2>{tur === 'sil' ? 'Bu kayıt silinemedi' : 'Bu değişiklik kaydedilemedi'}</h2>
                <p>
                  {dersAdi(o.dersId)}, {gunAdi(o.baslangic, simdi)} {saatYaz(o.baslangic)}
                  {o.bitis !== null && ` – ${saatYaz(o.bitis)} (${sureYaz(o.bitis - o.baslangic)})`}
                  {o.soru !== undefined && `, ${o.soru} soru`}
                </p>
                <p className="soluk">
                  Kayıt başka bir cihazda değişmiş ya da cihazda yer kalmamış olabilir. Geçerli olan, bu
                  ekranda gördüğün hali. Yanlışsa düzeltebilirsin.
                </p>
                <button onClick={() => reddiKapat(uid, o.surum)}>Tamam</button>
              </div>
            ))}

            {onaylar.map((o) => (
              <OnayKarti key={o.id} uid={uid} alan={alan} oturum={o} simdi={simdi} tamamlandi={tamamlandi} />
            ))}

            {aciklar === null
              ? null
              : calisanlar.length > 0
                ? calisanlar.map((o) => (
                    <Calisan
                      key={o.id}
                      uid={uid}
                      oturum={o}
                      gorevAdi={program.gorevBul(o.gorev)?.ad ?? null}
                      tamamlandi={tamamlandi}
                    />
                  ))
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
              birlikte={birlikte}
            />
          </section>
        </main>

        <main hidden={sekme !== 'denemeler'}>
          <Denemelerim
            uid={uid}
            alan={alan}
            denemeler={denemeler}
            dongu={dongu}
            konular={konular}
            durumlar={durumlar}
            program={program}
            bugun={bugun}
            buHafta={programKapali ? null : buHafta}
            bugunku={bugunku}
            retler={reddedilen.filter(denemelerde)}
            cevrimici={cevrimici}
            gezinme={gezinme}
          />
        </main>

        <main hidden={sekme !== 'program'}>
          <Program
            uid={uid}
            alan={alan}
            simdi={simdi}
            program={program}
            yol={yol}
            calisanlar={aciklar && calisanlar}
            gorevBaslat={gorevBaslat}
            tekrar={tekrar}
            dongu={dongu}
            bildirim={bildirim}
            ayarlariAc={() => setAyarlar(true)}
            konular={konular}
            durumlar={durumlar}
            onaylar={onaylar.filter((o) => o.gorev)}
            reddedilen={reddedilen}
            cevrimici={cevrimici}
            gezinme={gezinme}
            tamamlandi={tamamlandi}
          />
        </main>

        {/* Sayfanın dibindedir; internet yokken stil dosyası en üste alır. */}
        <p className={`esitleme ${durum}`} role="status">
          {durum === 'yok' ? 'İnternet yok, kayıtlar bu cihazda' : durum === 'tamam' ? 'Eşitlendi' : 'Eşitleniyor'}
        </p>

        {/* Gizli bir sekmenin içinde kalmasın diye pencereler burada durur. */}
        {ayarlar && (
          <Ayarlar
            eposta={eposta}
            alan={alan}
            yarimlar={gezinme.yarimlar()}
            bildirim={bildirim}
            dongu={dongu}
            kapat={() => setAyarlar(false)}
          />
        )}
        {soruSor && (
          <SoruPenceresi
            uid={uid}
            oturum={soruSor}
            gorevAdi={program.gorevBul(soruSor.gorev)?.ad ?? null}
            kapat={() => setSoruSor(null)}
          />
        )}
        {sonucSor && (
          <TekrarSonucu
            tekrar={sonucSor.tekrar}
            gun={sonucSor.gun}
            kaydet={(sonuclar) => {
              const { tekrar: t, is, gun } = sonucSor;
              // Pencere açıkken başka cihazdan değişiklik geldiyse son halin üstüne yazılır.
              const guncel = sonuclar.map((s) => ({ ...s, konu: konular.get(s.konu.id) ?? s.konu }));
              const guncelIs = is && (program.gorevBul(gorevBagi(is)) ?? is);
              const yer = guncelIs ? { is: guncelIs } : buHafta ? { hafta: buHafta.id, sira: bosSira } : null;
              tekrarBitir(uid, alan, t, guncel, gun, yer);
            }}
            kapat={() => setSonucSor(null)}
          />
        )}
        {gezinme.silmeSorusu && (
          <Pencere baslik="Yazdıkların silinsin mi?" kapat={gezinme.soruyuKapat}>
            <p>
              {sekme === 'program' ? 'Programdaki değişikliği' : 'Bu denemeyi'} henüz kaydetmedin. Çıkarsan yazdıkların
              kaybolur.
            </p>
            <div className="yanyana">
              <button className="tehlike" onClick={gezinme.kapat}>
                Sil ve çık
              </button>
              <button onClick={gezinme.soruyuKapat}>Yazmaya dön</button>
            </div>
          </Pencere>
        )}
      </div>
    </>
  );
}
