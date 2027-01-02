import { useEffect, useRef, useState } from 'react';
import { hedefiYaz } from './adimlar';
import { AyKarti, ayYaz } from './AyKarti';
import type { BildirimDurumu } from './bildirim';
import { BildirimKarti } from './Bildirimler';
import { claudeEki } from './claudeEki';
import { bugunTarihi } from './deneme';
import type { Alan } from './dersler';
import { CihazReddi, GunReddi, SonrayaReddi } from './DonguRetleri';
import type { useGezinme } from './gezinme';
import { EkstraPenceresi, EmekPenceresi } from './GorevPencereleri';
import { GunIsleri, GunKarti, TekrarOnerileri } from './GunIsleri';
import {
  adimMi,
  cihazMi,
  gunMu,
  ilerlemeMi,
  programMi,
  reddiKapat,
  sonrayaMi,
  type Girdi,
  type IlerlemeGirdisi,
  type ProgramGirdisi,
} from './gunluk';
import { GunuKapat } from './GunuKapat';
import {
  useEkran,
  useEksikOlabilir,
  useTekSefer,
  useYaklasti,
  type DonguDurumu,
  type HaftaninHali,
  type ProgramDurumu,
  type YolDurumu,
} from './kancalar';
import { KapaliSatir } from './KapaliSatir';
import type { KarneKonusu } from './karne';
import { useKopyala } from './Kopyala';
import { OnayKarti } from './Kronometre';
import { Pencere } from './Pencere';
import {
  dkYaz,
  gorevBagi,
  gunYaz,
  gununHaftasi,
  haftaKisaYaz,
  haftaSonucu,
  haftaYaz,
  toplamlar,
  type Gorev,
  type Hafta,
  type Konu,
} from './program';
import { ProgramFormu } from './ProgramFormu';
import {
  HaftaGrafigi,
  HaftalariKarsilastir,
  SkorTablosu,
  karsilastirmaBilgisi,
} from './ProgramGrafikleri';
import {
  ekstraEkle,
  haftayiSil,
  konuIsaretle,
  programKaydet,
  tasinmisMi,
  yarinaTasi,
  yarininHaftasi,
} from './programlar';
import { DersOzetTablosu, DersTablosu } from './ProgramTablosu';
import { TARIF, programYaz } from './programYazisi';
import { Ok } from './Simge';
import type { TekrarDurumu } from './Tekrar';
import { tekrarIsiMi, type KonuDurumu } from './tekrar';
import { tempoHaftalari } from './tempo';
import { haftaSkoru } from './skor';
import { Sonraya } from './Sonraya';
import type { Oturum } from './sure';
import {
  ayTablosu,
  ayinHaftalari,
  buguneKadar,
  dersOzetleri,
  haftaCizgileri,
  haftaGunleri,
  haftaTablosu,
} from './tablo';
import { AdimReddi, YolHaritasi, YolHatasi, yolBilgisi } from './YolHaritasi';

interface Ozellik {
  uid: string;
  alan: Alan;
  simdi: number;
  program: ProgramDurumu;
  yol: YolDurumu;
  /** null: henüz okunmadı. */
  calisanlar: Oturum[] | null;
  /** null: şu an başlatılamaz. */
  gorevBaslat: ((g: Gorev) => void) | null;
  tekrar: TekrarDurumu;
  dongu: DonguDurumu;
  bildirim: BildirimDurumu;
  ayarlariAc: () => void;
  konular: Map<string, KarneKonusu>;
  durumlar: Map<string, KonuDurumu>;
  /** Göreve bağlı, süresi onay bekleyen kayıtlar. */
  onaylar: Oturum[];
  reddedilen: Girdi[];
  cevrimici: boolean;
  gezinme: ReturnType<typeof useGezinme>;
  tamamlandi: (o: Oturum) => void;
}

/** Bilgi, basılan düğmenin yanında yazar. */
type Bilgi = { yer: 'ust' | 'program' | 'dugmeler'; yazi: string };

export function Program(p: Ozellik) {
  const { uid, alan, simdi, program, yol, calisanlar, gorevBaslat, tekrar, dongu, bildirim, ayarlariAc, konular, durumlar, onaylar, reddedilen, cevrimici } = p;
  const { gezinme, tamamlandi } = p;
  const { izle } = program;
  const g = gezinme.gorunum('program');
  /** Kullanıcının seçtiği hafta. null: bu hafta. */
  const [secili, setSecili] = useState<string | null>(null);
  /** Şeritten seçilen gün; yalnızca seçildiği hafta açıkken geçerlidir. */
  const [seciliGun, setSeciliGun] = useState<{ hafta: string; gun: string } | null>(null);
  // Pencereler ne için açıldıysa onun kalır: gün ya da açık hafta değişince başka haftaya geçmez.
  const [duzeltilen, setDuzeltilen] = useState<Gorev | null>(null);
  const [ekstra, setEkstra] = useState<{ hafta: string; gun: string; sira: number } | null>(null);
  const [silinecek, setSilinecek] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<Bilgi | null>(null);
  const [kopyala, kopyaPenceresi] = useKopyala((yazi) => setBilgi({ yer: 'dugmeler', yazi }));
  const [ay, setAy] = useState<string | null>(null);
  const [ayGorunumu, setAyGorunumu] = useState(true);
  const tablet = useEkran('(min-width: 700px)');
  const genis = useEkran('(min-width: 1000px)');

  const zaman = new Date(simdi);
  const bugun = bugunTarihi(zaman);
  const [acilisGunu, setAcilisGunu] = useState(bugun);
  if (acilisGunu !== bugun) {
    // Gece yarısı sayfa yeni bugüne döner.
    setAcilisGunu(bugun);
    setSecili(null);
    setSeciliGun(null);
    setAy(null);
  }

  const haftalar = program.haftalar ?? [];
  const buHafta = gununHaftasi(haftalar, bugun, zaman.getHours());
  // Listeden "bu hafta" seçildiyse de öbür hafta başlayınca (ortak Cumartesi 12.00) sayfa ona geçer.
  if (secili && secili === buHafta?.id) setSecili(null);
  const secilen = haftalar.find((h) => h.id === secili) ?? null;
  const acik = secilen ?? buHafta ?? haftalar.find((h) => h.baslangic > bugun) ?? haftalar.at(-1) ?? null;
  const acikId = acik?.id;
  useEffect(() => {
    if (acikId) izle(acikId);
  }, [acikId, izle]);

  const kapali = program.hata || !program.hazir || program.haftalar === null;
  const icerik = acik && program.icerik(acik);
  const eksik = useEksikOlabilir(!!icerik?.onbellekten && !!acik && acik.bitis < bugun, cevrimici);

  const gunler = acik ? haftaGunleri(acik) : [];
  const ilkIsliGun = gunler.find((x) => icerik?.gorevler.some((y) => y.gun === x)) ?? gunler[0];
  const gun =
    seciliGun && seciliGun.hafta === acikId
      ? seciliGun.gun
      : secilen && secilen.id !== buHafta?.id
        ? ilkIsliGun!
        : bugun;
  /** Seçili gün, bu haftanın bugünü mü? */
  const bugunMu = !!buHafta && acikId === buHafta.id && gun === bugun;
  const gorevler = icerik?.gorevler.filter((x) => x.gun === gun) ?? [];
  const skor = acik && icerik && haftaSkoru(icerik, bugun);
  const gunSkoru = skor?.gunler.find((x) => x.gun === gun);
  const eksikGun = skor?.gunler.filter((x) => x.durum === 'eksik').length ?? 0;
  const enAz = acik?.gunler[gun] ?? 0;
  const calisilan = gunSkoru?.calisilan ?? 0;

  // "Program kaydedildi." başka sekmeye geçince kalkar.
  if (gezinme.sekme !== 'program' && bilgi?.yer === 'program') setBilgi(null);

  // ---- Görev düğmeleri ----
  const yarinki = buHafta && yarininHaftasi(haftalar, buHafta, bugun);
  // Pencere açıkken başka cihazdan değişiklik gelirse son halin üstüne yazılır.
  const duzeltilenHal = duzeltilen && (program.gorevBul(gorevBagi(duzeltilen)) ?? duzeltilen);
  const bugununIsi = !!duzeltilenHal && duzeltilenHal.hafta === buHafta?.id && duzeltilenHal.gun === bugun;
  const tasinir =
    bugununIsi &&
    !kapali &&
    !duzeltilenHal.yapildi &&
    // Yetişmeyen tekrar yarın kendiliğinden gelir.
    !tekrarIsiMi(duzeltilenHal) &&
    !!yarinki &&
    !tasinmisMi(duzeltilenHal, buHafta!, yarinki, bugun);
  const [tasiniyor, tasimaBaslat] = useTekSefer(`${buHafta?.surum}|${duzeltilenHal?.id}|${duzeltilenHal?.kayit?.surum}`);

  // ---- Tablo ve ay ----
  const tablo = acik && icerik && haftaTablosu(icerik, bugun);
  const haftaYuzdesi = tablo && buguneKadar(tablo, bugun).yuzde;
  const buAy = bugun.slice(0, 7);
  const ilkAy = haftalar.reduce((enEski, h) => (h.baslangic.slice(0, 7) < enEski ? h.baslangic.slice(0, 7) : enEski), buAy);
  // Bakılan ayın haftaları silinmiş olabilir.
  const acikAy = ay && ay >= ilkAy ? ay : buAy;
  const ayHaftalari = ayinHaftalari(haftalar, acikAy);
  const ayKaynaklari = ayHaftalari.flatMap((h) => program.icerik(h) ?? []);
  const ayVerisi =
    ayKaynaklari.length === ayHaftalari.length
      ? { tablo: ayTablosu(acikAy, ayKaynaklari, bugun), cizgiler: haftaCizgileri(acikAy, ayKaynaklari, bugun) }
      : null;
  // Haftası olmayan ayda, haftaların listesi eski olabilir.
  const ayOnbellekten =
    ayHaftalari.length > 0 ? ayHaftalari.some((h) => program.icerik(h)?.onbellekten) : program.onbellekten;
  const ayEksik = useEksikOlabilir(!!ayVerisi && ayOnbellekten, cevrimici);
  const ozetler = ayVerisi ? dersOzetleri(ayVerisi.tablo, bugun) : [];
  const ayAcik = tablet && ayGorunumu;

  // ---- "Haftayı Claude'a gönder" ----
  // Son haftalar, düğmeye yaklaşılınca ya da basılınca okunur. Basıldıysa okununca kopyalanır.
  const altBolum = useRef<HTMLDivElement>(null);
  const altta = useYaklasti(altBolum);
  const [gonderilecek, setGonderilecek] = useState(false);
  const tempolar = tempoHaftalari(haftalar, null, bugun);
  const tempoIdleri = altta || gonderilecek ? tempolar.map((h) => h.id).join(' ') : '';
  useEffect(() => {
    for (const id of tempoIdleri.split(' ').filter(Boolean)) izle(id);
  }, [tempoIdleri, izle]);
  const tempoKaynaklari = tempolar.flatMap((h) => program.icerik(h) ?? []);
  const tempoOkundu = tempoKaynaklari.length === tempolar.length;
  const tempoOnbellekten = tempoOkundu && tempoKaynaklari.some((h) => h.onbellekten);
  const tempoEksik = useEksikOlabilir(tempoOnbellekten, cevrimici);
  const tempoHazir = tempoOkundu && (!tempoOnbellekten || tempoEksik);
  const claudeaGonder = () => {
    if (!acik || !icerik || !skor) return;
    const sonuc = haftaSonucu(acik, icerik.gorevler, icerik.konular, skor);
    const ek = claudeEki(tempoKaynaklari, konular, durumlar, alan, bugun);
    void kopyala(
      `${sonuc}\n${ek}`.trimEnd(),
      `Haftanın sonucu kopyalandı. Claude sohbetine yapıştır.${
        tempoEksik ? ' İnternete ulaşılamadı: eski haftaların sayıları eksik olabilir.' : ''
      }`,
    );
  };
  const kopyalanir = gonderilecek && tempoHazir;
  useEffect(() => {
    if (!kopyalanir) return;
    setGonderilecek(false);
    claudeaGonder();
  });

  const silinen = haftalar.find((h) => h.id === silinecek) ?? null;
  const silinenIcerik = silinen && program.icerik(silinen);
  // Soru açıkken hafta başka cihazda silindiyse pencere kapanır.
  if (silinecek && program.haftalar && !silinen) setSilinecek(null);

  const yaziyiAc = (hafta: string | null, metin: string, temel: string | null, ret: string | null) => {
    setBilgi(null);
    gezinme.ac({ sekme: 'program', tur: 'yazi', hafta, metin, temel, ret });
  };
  const bilgiYaz = (yer: Bilgi['yer']) =>
    bilgi?.yer === yer && (
      <p className="bilgi" role="status">
        {bilgi.yazi}
      </p>
    );

  return (
    <>
      {/* Üstüne sayfa açılınca da yerinde durur; dönünce seçimler kaybolmaz. */}
      <div className="sutun" hidden={g !== null}>
        {program.hata && (
          <div className="kutu uyari" role="alert">
            <h2>Programına ulaşılamadı</h2>
            <p>
              Uygulamanın yeni kural metni Firebase'e henüz yapıştırılmamış olabilir. Yapıştırıp yayınladıktan bir dakika
              sonra yeniden dene. Kronometre bundan etkilenmez.
            </p>
            <button onClick={program.yenidenDene}>Yeniden dene</button>
          </div>
        )}
        {!program.hata && !program.hazir && (
          <p className="soluk" role="status">
            {cevrimici ? 'Program açılıyor…' : 'Programı bu cihazda ilk kez açmak için internet gerekiyor.'}
          </p>
        )}
        {yol.hata && <YolHatasi yol={yol} />}

        {reddedilen.filter(programMi).map((r) => (
          <ProgramReddi key={r.program.surum} uid={uid} r={r} kapali={kapali} yaziyiAc={yaziyiAc} />
        ))}
        {reddedilen.filter(ilerlemeMi).map((r) => (
          <GorevReddi
            key={r.ilerleme.surum}
            uid={uid}
            r={r}
            kapali={kapali}
            program={program}
            buHafta={buHafta}
            bugun={bugun}
            duzelt={setDuzeltilen}
          />
        ))}
        {reddedilen.filter(adimMi).map((r) => (
          <AdimReddi key={r.adim.surum} uid={uid} r={r} yol={yol} />
        ))}
        {reddedilen.filter(gunMu).map((r) => (
          <GunReddi key={r.kayit.surum} uid={uid} r={r} dongu={dongu} gorevBul={program.gorevBul} />
        ))}
        {reddedilen.filter(sonrayaMi).map((r) => (
          <SonrayaReddi key={r.kayit.surum} uid={uid} r={r} />
        ))}
        {reddedilen.filter(cihazMi).map((r) => (
          <CihazReddi key={r.kayit.surum} uid={uid} r={r} />
        ))}
        {onaylar.map((o) => (
          <OnayKarti key={o.id} uid={uid} alan={alan} oturum={o} simdi={simdi} tamamlandi={tamamlandi} />
        ))}
        {bilgiYaz('ust')}
        {eksik && (
          <p className="ikaz">İnternete ulaşılamıyor: bu haftanın işaretleri ve dakikaları eksik görünebilir.</p>
        )}

        <GunuKapat
          uid={uid}
          dongu={dongu}
          program={program}
          buHafta={buHafta}
          bugun={bugun}
          saat={zaman.getHours()}
          cevrimici={cevrimici}
          tekrar={tekrar}
        />
        {dongu.acik && <BildirimKarti bildirim={bildirim} ayarlariAc={ayarlariAc} />}

        <div className={ayAcik ? 'program-izgarasi ay-acik' : 'program-izgarasi'}>
          <div className="sutun gun-alani">
            <GunKarti
              gun={gun}
              gunler={gunler}
              gorevler={icerik && gunler.includes(gun) ? gorevler : null}
              bugun={bugun}
              sec={(x) => acikId && setSeciliGun({ hafta: acikId, gun: x })}
            />
            <section className="kutu gun-isleri" aria-label="Günlük Hedeflerim">
              <div className="gun-isleri-basi">
                <h2>Günlük Hedeflerim</h2>
                <p className="soluk">
                  {skor && (calisilan > 0 || (enAz > 0 && gun <= bugun)) && <b>{dkYaz(calisilan)}</b>}
                  {enAz > 0 && (
                    <>
                      {skor && (calisilan > 0 || gun <= bugun) && ', '}en az {dkYaz(enAz)}
                    </>
                  )}
                </p>
              </div>
              {program.haftalar !== null && !gunler.includes(gun) ? (
                <>
                  <p className="soluk">Bugün için program yok.</p>
                  {tekrar.oneriler.length > 0 && (
                    <div className="gorev-grubu" role="group" aria-label="Tekrar">
                      <h3>Tekrar</h3>
                      <ul className="gorevler">
                        <TekrarOnerileri tekrar={tekrar} />
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                icerik && (
                  <GunIsleri
                    uid={uid}
                    kapali={kapali}
                    bugunMu={bugunMu}
                    tasinamaz={bugunMu && !yarinki}
                    gorevler={gorevler}
                    tekrar={tekrar}
                    calisanlar={calisanlar}
                    baslat={gorevBaslat}
                    tamamlandi={tamamlandi}
                    duzelt={setDuzeltilen}
                  />
                )
              )}
              {dongu.neden && gun === bugun && <p className="ikaz">Tekrar, Günü kapat, Sonraya ve bildirimler kapalı. {dongu.neden}</p>}
              {(bugunMu || !buHafta) && (
                <button
                  disabled={kapali || !bugunMu || !icerik}
                  onClick={() =>
                    setEkstra({
                      hafta: buHafta!.id,
                      gun: bugun,
                      sira: Math.min(99, Math.max(0, ...gorevler.map((x) => x.sira)) + 1),
                    })
                  }
                >
                  Ekstra iş ekle
                </button>
              )}
            </section>
          </div>

          <section className="kutu program-karti" aria-label="Haftalık Program">
            <div className="kart-basi">
              <div>
                <h2>Haftalık Program</h2>
                {acik && (
                  <HaftaSecici
                    haftalar={haftalar}
                    acik={acik}
                    buHafta={buHafta}
                    bugun={bugun}
                    yuzde={haftaYuzdesi}
                    sec={(id) => {
                      setSecili(id);
                      setSeciliGun(null);
                    }}
                  />
                )}
              </div>
              <div className="program-dugmeleri">
                {tablet && acik && (
                  <div className="sekmeler">
                    <button aria-pressed={!ayGorunumu} onClick={() => setAyGorunumu(false)}>
                      Hafta
                    </button>
                    <button aria-pressed={ayGorunumu} onClick={() => setAyGorunumu(true)}>
                      Ay
                    </button>
                  </div>
                )}
                <button
                  className={acik ? undefined : 'vurgulu'}
                  disabled={kapali || (acik !== null && !icerik)}
                  onClick={() => {
                    const metin = acik && icerik ? programYaz(acik, icerik.gorevler) : '';
                    yaziyiAc(acikId ?? null, metin, acik ? metin : null, null);
                  }}
                >
                  Programı düzenle
                </button>
              </div>
            </div>
            {bilgiYaz('program')}
            {program.haftalar !== null && !acik && !kapali && (
              <p className="soluk">
                {program.onbellekten && !cevrimici
                  ? 'Bu cihazda program yok. Başka cihazda eklediğin internet gelince görünür.'
                  : 'Henüz program yok. "Tarifi kopyala"ya bas, programını bir Claude sohbetinde hazırlat, sonra "Programı düzenle"ye yapıştır.'}
              </p>
            )}
            {ayAcik && acik && !ayVerisi && (
              <p className="soluk" role="status">
                Ay açılıyor…
              </p>
            )}
            {ayAcik &&
              acik &&
              ayVerisi &&
              (ayVerisi.tablo.satirlar.length > 0 ? (
                <DersTablosu ay ozetli={genis} ad={`${ayYaz(acikAy, bugun)} tablosu`} tablo={ayVerisi.tablo} bugun={bugun} />
              ) : (
                <p className="soluk">Bu ayda "Hedef" işi yok.</p>
              ))}
            {!ayAcik &&
              tablo &&
              (tablo.satirlar.length > 0 ? (
                <>
                  <DersTablosu ad="Haftanın tablosu" tablo={tablo} bugun={bugun} />
                  <p className="soluk">
                    İşi bitirince kutusu kendiliğinden dolar.
                    <br />
                    Nokta: o gün o ders programda yok.
                  </p>
                </>
              ) : (
                <p className="soluk">Bu haftada "Hedef" işi yok.</p>
              ))}
          </section>

          {haftalar.length > 0 && (
            <AyKarti
              ay={acikAy}
              ilkAy={ilkAy}
              sonAy={buAy}
              aySec={(x) => setAy(x === buAy ? null : x)}
              bugun={bugun}
              haftalar={ayHaftalari.map((h) => h.id)}
              izle={izle}
              veri={ayVerisi}
              eksik={ayEksik}
            />
          )}
          {ozetler.length > 0 && !(ayAcik && genis) && (
            <section className="kutu ders-ozetleri" aria-label="Bu ay ders ders">
              <h2>{acikAy === buAy ? 'Bu ay ders ders' : `${ayYaz(acikAy, bugun)}, ders ders`}</h2>
              <DersOzetTablosu ad="Ders ders ay" ozetler={ozetler} />
            </section>
          )}

          <div className="kutu kapali-satirlar">
            {/* Haftanın kayıtları okunurken de yerlerinde durur; açık satır hafta değişince kapanmaz. */}
            {acik && (
              <>
                <KapaliSatir baslik="Görev ve saat grafiği" bilgi={`Hedef %${yol.hedef}`}>
                  {skor && (
                    <HaftaGrafigi
                      skor={skor}
                      hedef={yol.hedef}
                      hedefiDegistir={
                        yol.hata
                          ? null
                          : (yuzde) =>
                              hedefiYaz(uid, yuzde).catch((e) => {
                                console.error(e);
                                setBilgi({ yer: 'ust', yazi: 'Hedef çizgisi kaydedilemedi; eski haline döndü.' });
                              })
                      }
                    />
                  )}
                </KapaliSatir>
                <KapaliSatir baslik="Skor tablosu" bilgi={eksikGun > 0 ? `${eksikGun} gün eksik` : null} uyari>
                  {skor && <SkorTablosu skor={skor} suruyor={acik.bitis >= bugun} />}
                </KapaliSatir>
                {(icerik ? icerik.konular : Object.keys(acik.konular)).length > 0 && (
                  <KapaliSatir
                    baslik="Konu hedefleri"
                    bilgi={icerik && `${icerik.konular.filter((k) => k.yapildi).length} / ${icerik.konular.length}`}
                  >
                    <ul className="gorevler" aria-label="Konu hedefleri">
                      {icerik?.konular.map((k) => (
                        <KonuSatiri key={k.id} uid={uid} konu={k} kapali={kapali} />
                      ))}
                    </ul>
                  </KapaliSatir>
                )}
                {(acik.kurallar || acik.kaynaklar) && (
                  <KapaliSatir baslik="Kurallar ve kaynaklar">
                    <YaziBolumu baslik="Kurallar" yazi={acik.kurallar} />
                    <YaziBolumu baslik="Kaynaklar" yazi={acik.kaynaklar} />
                  </KapaliSatir>
                )}
              </>
            )}
            <KapaliSatir baslik="Yol Haritası" bilgi={yolBilgisi(yol)}>
              <YolHaritasi uid={uid} yol={yol} cevrimici={cevrimici} />
            </KapaliSatir>
            {!program.hata && (
              <KapaliSatir baslik="Haftaları karşılaştır" bilgi={karsilastirmaBilgisi(program, buHafta, bugun)}>
                <HaftalariKarsilastir
                  program={program}
                  buHafta={buHafta}
                  bugun={bugun}
                  hedef={yol.hedef}
                  cevrimici={cevrimici}
                />
              </KapaliSatir>
            )}
            {dongu.sonraya.length > 0 && (
              <KapaliSatir baslik="Sonraya" bilgi={`${dongu.sonraya.length} iş`}>
                <Sonraya uid={uid} isler={dongu.sonraya} buHafta={kapali || !dongu.acik ? null : buHafta} bugun={bugun} />
              </KapaliSatir>
            )}
          </div>

          <div className="program-alti" ref={altBolum}>
            {bilgiYaz('dugmeler')}
            <button onClick={() => void kopyala(TARIF, 'Tarif kopyalandı. Claude sohbetine yapıştır.')}>Tarifi kopyala</button>
            {acik && icerik && (
              <>
                <button
                  disabled={gonderilecek}
                  onClick={() => (tempoHazir ? claudeaGonder() : setGonderilecek(true))}
                >
                  {gonderilecek ? 'Hazırlanıyor…' : 'Haftayı Claude’a gönder'}
                </button>
                <button className="yazi-dugme tehlike" disabled={kapali} onClick={() => setSilinecek(acik.id)}>
                  Bu haftayı sil
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {g && (
        <div className="sutun dar">
          <button className="yazi-dugme geri" onClick={gezinme.geri}>
            ‹ Geri
          </button>
          <ProgramFormu
            bugun={bugun}
            acilis={g}
            program={program}
            kirliBildir={gezinme.kirliBildir}
            vazgec={gezinme.geri}
            kaydet={(d, metin, temel) => {
              if (d) {
                programKaydet(uid, d, metin, temel);
                setSecili(d.kimlik);
                setBilgi({ yer: 'program', yazi: 'Program kaydedildi.' });
              }
              if (g.ret) reddiKapat(uid, g.ret);
              gezinme.kapat();
            }}
          />
        </div>
      )}

      {duzeltilenHal && (
        <EmekPenceresi
          uid={uid}
          gorev={duzeltilenHal}
          tasi={
            tasinir && !tasiniyor
              ? () => tasimaBaslat(() => yarinaTasi(uid, duzeltilenHal, buHafta!, yarinki!, bugun))
              : null
          }
          baslat={bugununIsi && duzeltilenHal.yapildi && gorevBaslat ? () => gorevBaslat(duzeltilenHal) : null}
          kapat={() => setDuzeltilen(null)}
        />
      )}
      {ekstra && <EkstraPenceresi uid={uid} alan={alan} {...ekstra} kapat={() => setEkstra(null)} />}
      {silinen && silinenIcerik && (
        <HaftaSil
          uid={uid}
          hafta={silinen}
          icerik={silinenIcerik}
          calisiyor={[...(calisanlar ?? []), ...onaylar].some((o) => o.gorev?.startsWith(`${silinen.id}/`))}
          kapat={() => setSilinecek(null)}
        />
      )}
      {kopyaPenceresi}
    </>
  );
}

/** "26 Aralık – 2 Ocak, %82". Birden çok hafta varsa yazıya dokununca liste açılır. */
function HaftaSecici({
  haftalar,
  acik,
  buHafta,
  bugun,
  yuzde,
  sec,
}: {
  haftalar: Hafta[];
  acik: Hafta;
  buHafta: Hafta | null;
  bugun: string;
  yuzde: number | null;
  sec: (id: string) => void;
}) {
  return (
    <div className="hafta-secici">
      <p className="soluk">
        {haftaKisaYaz(acik, bugun)}
        {yuzde !== null && `, %${Math.round(yuzde)}`}
        {haftalar.length > 1 && <Ok />}
      </p>
      {haftalar.length > 1 && (
        <select aria-label="Hafta" value={acik.id} onChange={(e) => sec(e.target.value)}>
          {[...haftalar].reverse().map((h) => (
            <option key={h.id} value={h.id}>
              {haftaYaz(h)}
              {h.id === buHafta?.id && ' (bu hafta)'}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function KonuSatiri({ uid, konu: k, kapali }: { uid: string; konu: Konu; kapali: boolean }) {
  const [mesgul, calistir] = useTekSefer(k.kayit?.surum ?? '');
  return (
    <li>
      <label className="isaretle konu">
        <input
          type="checkbox"
          checked={k.yapildi}
          disabled={kapali || mesgul}
          onChange={() => calistir(() => konuIsaretle(uid, k, !k.yapildi))}
        />
        <span className="gorev-ad">{k.ad}</span>
      </label>
    </li>
  );
}

function YaziBolumu({ baslik, yazi }: { baslik: string; yazi: string }) {
  if (!yazi) return null;
  return (
    <section className="yazi-bolumu" aria-label={baslik}>
      <h3>{baslik}</h3>
      <ul className="maddeler">
        {yazi.split('\n').map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
    </section>
  );
}

function HaftaSil({
  uid,
  hafta,
  icerik,
  calisiyor,
  kapat,
}: {
  uid: string;
  hafta: Hafta;
  icerik: HaftaninHali;
  calisiyor: boolean;
  kapat: () => void;
}) {
  const t = toplamlar(icerik.gorevler);
  return (
    <Pencere baslik="Bu hafta silinsin mi?" kapat={kapat}>
      <p>
        {haftaYaz(hafta)} haftasının programı, {t.gorev} görevi ve işaretleri bütün cihazlarından silinir. Geri alınamaz.
      </p>
      <p className="soluk">Kronometre kayıtların Kronometre sekmesinde kalır.</p>
      {calisiyor ? (
        <p className="ikaz">Bu haftanın bir görevi için süren ya da onay bekleyen kronometre var. Önce onu bitir.</p>
      ) : (
        icerik.onbellekten && <p className="ikaz">Haftayı silmek için internet gerekiyor.</p>
      )}
      <div className="yanyana">
        <button
          className="tehlike"
          disabled={calisiyor || icerik.onbellekten}
          onClick={() => {
            void haftayiSil(uid, hafta, icerik.kayitlar);
            kapat();
          }}
        >
          Evet, sil
        </button>
        <button onClick={kapat}>Vazgeç</button>
      </div>
    </Pencere>
  );
}

// ---- Kabul edilmeyen değişiklikler ----

function ProgramReddi({
  uid,
  r,
  kapali,
  yaziyiAc,
}: {
  uid: string;
  r: ProgramGirdisi;
  kapali: boolean;
  yaziyiAc: (hafta: string | null, metin: string, temel: string | null, ret: string | null) => void;
}) {
  const { id, surum } = r.program;
  const { metin } = r;
  return (
    <div className="kutu uyari" role="alert">
      <h2>{r.tur === 'sil' ? 'Bu hafta silinemedi' : 'Programdaki değişiklik kaydedilemedi'}</h2>
      <p>{haftaYaz(r.program)}</p>
      {r.aciklama && <p>{r.aciklama}</p>}
      <p className="soluk">
        Program başka bir cihazda değişmiş ya da cihazda yer kalmamış olabilir.{' '}
        {metin === null
          ? 'Son hali aşağıda duruyor.'
          : 'Yazdıkların duruyor; yazıyı açıp yeniden kaydedebilirsin. Önce özet gösterilir.'}
      </p>
      {metin !== null && (
        <button className="vurgulu" disabled={kapali} onClick={() => yaziyiAc(id, metin, r.temel, surum)}>
          Yazıyı yeniden aç
        </button>
      )}
      <button onClick={() => reddiKapat(uid, surum)}>{metin === null ? 'Tamam' : 'Bu yazıyı sil'}</button>
    </div>
  );
}

function GorevReddi({
  uid,
  r,
  kapali,
  program,
  buHafta,
  bugun,
  duzelt,
}: {
  uid: string;
  r: IlerlemeGirdisi;
  kapali: boolean;
  program: ProgramDurumu;
  buHafta: Hafta | null;
  bugun: string;
  duzelt: (g: Gorev) => void;
}) {
  const i = r.ilerleme;
  const bulunan = program.gorevBul(gorevBagi(i));
  const gorev = bulunan && (bulunan.planda || bulunan.kayit) ? bulunan : null;
  const haftasi = program.haftalar?.find((h) => h.id === i.hafta) ?? null;
  const acildi = program.haftalar !== null && (!haftasi || program.icerik(haftasi) !== null);
  const bagli = program.bagliEmek(gorevBagi(i));
  const emek = (e: { yapildi: boolean; dk: number; soru: number }) =>
    [e.yapildi ? 'yapıldı' : 'yapılmadı', dkYaz(e.dk), `${e.soru} soru`].join(', ');

  if (i.tur === 'konu') {
    return (
      <div className="kutu uyari" role="alert">
        <h2>Bu konu hedefinin işareti kaydedilemedi</h2>
        <p>{i.ad}</p>
        <p className="soluk">Başka bir cihazda değişmiş olabilir. Son hali aşağıda duruyor.</p>
        <button onClick={() => reddiKapat(uid, i.surum)}>Tamam</button>
      </div>
    );
  }
  return (
    <div className="kutu uyari" role="alert">
      <h2>Bu görevdeki değişiklik kaydedilemedi</h2>
      <p>
        {i.ad}, {gunYaz(i.gun)}
      </p>
      <p>Senin yazdığın: {emek({ yapildi: i.yapildi, dk: r.dk, soru: r.soru })}</p>
      {gorev ? (
        <>
          <p>Şu an kayıtlı olan: {emek({ yapildi: gorev.yapildi, dk: gorev.gercek, soru: gorev.cozulen })}</p>
          <p className="soluk">Görev başka bir cihazda değişmiş olabilir. Kayıtlı olan yanlışsa düzelt.</p>
          <button className="vurgulu" disabled={kapali} onClick={() => duzelt(gorev)}>
            Görevi düzelt
          </button>
        </>
      ) : !acildi ? (
        <p className="soluk">Görevin haftası açılıyor…</p>
      ) : (
        <>
          <p className="soluk">
            Bu görev artık programda yok.
            {!haftasi && !!bagli?.dk && ` Kronometreyle tuttuğun ${dkYaz(bagli.dk)} kendi gününde zaten sayılıyor.`}
          </p>
          <button
            className="vurgulu"
            disabled={kapali || !(haftasi ?? buHafta) || !bagli}
            onClick={() => {
              const { sira, ders, ad, yer, tahmini, hedefSoru, not, yapildi, yapildigiGun, elle } = i;
              const ortak = { sira, ders, ad, yer, tahmini, hedefSoru, not, yapildi, yapildigiGun, elle };
              if (haftasi) ekstraEkle(uid, { ...ortak, id: i.id, hafta: haftasi.id, gun: i.gun }, r.dk, r.soru);
              else {
                // Kronometre kayıtları kendi günlerinde, göreve bağlı olmadan sayılır; bugüne kalanı yazılır.
                const dk = Math.max(0, r.dk - bagli!.dk);
                const soru = Math.max(0, r.soru - bagli!.soru);
                const emekli = dk > 0 || soru > 0 ? { [bugun]: { dk, soru } } : {};
                const yeni = { ...ortak, elle: emekli, yapildigiGun: yapildi ? bugun : '' };
                ekstraEkle(uid, { ...yeni, hafta: buHafta!.id, gun: bugun }, dk, soru);
              }
              reddiKapat(uid, i.surum);
            }}
          >
            {haftasi ? 'Ekstra olarak ekle' : 'Bugüne Ekstra olarak ekle'}
          </button>
        </>
      )}
      <button onClick={() => reddiKapat(uid, i.surum)}>Tamam</button>
    </div>
  );
}
