import { useEffect, useState, type ReactNode } from 'react';
import { hedefiYaz } from './adimlar';
import { bugunTarihi } from './deneme';
import { dersAdi, type Alan } from './dersler';
import type { useGezinme } from './gezinme';
import { EkstraPenceresi, EmekPenceresi } from './GorevPencereleri';
import {
  adimMi,
  ilerlemeMi,
  programMi,
  reddiKapat,
  type Girdi,
  type IlerlemeGirdisi,
  type ProgramGirdisi,
} from './gunluk';
import { useSimdi, useTekSefer, type HaftaninHali, type ProgramDurumu, type YolDurumu } from './kancalar';
import { DurdurDugmesi, OnayKarti } from './Kronometre';
import { baslat } from './oturumlar';
import { Pencere } from './Pencere';
import {
  TUR_ADI,
  dkYaz,
  gorevBagi,
  gunYaz,
  gununHaftasi,
  haftaSonucu,
  haftaYaz,
  haftaninGunleri,
  kronometreDersi,
  toplamlar,
  type Gorev,
  type Hafta,
  type Konu,
} from './program';
import { ProgramFormu } from './ProgramFormu';
import { HaftaGrafikleri, HaftalariKarsilastir } from './ProgramGrafikleri';
import {
  ekstraEkle,
  gorevIsaretle,
  haftayiSil,
  konuIsaretle,
  programKaydet,
  tasinmisMi,
  yarinaTasi,
  yarininHaftasi,
} from './programlar';
import { TARIF, programYaz } from './programYazisi';
import { sayacYaz, type Oturum } from './sure';
import { AdimReddi, YolHaritasi } from './YolHaritasi';

interface Ozellik {
  uid: string;
  alan: Alan;
  simdi: number;
  program: ProgramDurumu;
  yol: YolDurumu;
  /** null: henüz okunmadı. */
  calisanlar: Oturum[] | null;
  /** Göreve bağlı, süresi onay bekleyen kayıtlar. */
  onaylar: Oturum[];
  reddedilen: Girdi[];
  cevrimici: boolean;
  gezinme: ReturnType<typeof useGezinme>;
  tamamlandi: (o: Oturum) => void;
}

export function Program(p: Ozellik) {
  const { uid, alan, simdi, program, yol, calisanlar, onaylar, reddedilen, cevrimici, gezinme, tamamlandi } = p;
  const { izle } = program;
  const g = gezinme.gorunum('program');
  const [secili, setSecili] = useState<string | null>(null);
  const [duzeltilen, setDuzeltilen] = useState<Gorev | null>(null);
  const [ekstra, setEkstra] = useState(false);
  const [silinsin, setSilinsin] = useState(false);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [kopya, setKopya] = useState<string | null>(null);

  const zaman = new Date(simdi);
  const bugun = bugunTarihi(zaman);
  const haftalar = program.haftalar ?? [];
  const buHafta = gununHaftasi(haftalar, bugun, zaman.getHours());
  const acik =
    haftalar.find((h) => h.id === secili) ??
    buHafta ??
    haftalar.find((h) => h.baslangic > bugun) ??
    haftalar.at(-1) ??
    null;
  const acikId = acik?.id;
  useEffect(() => {
    if (acikId) izle(acikId);
  }, [acikId, izle]);

  const kapali = program.hata || !program.hazir || program.haftalar === null;
  const icerik = acik && program.icerik(acik);
  const bugunku = buHafta && program.icerik(buHafta);
  const bugununGorevleri = bugunku?.gorevler.filter((x) => x.gun === bugun) ?? [];

  const yaziyiAc = (hafta: string | null, metin: string, temel: string | null, ret: string | null) => {
    setBilgi(null);
    gezinme.ac({ sekme: 'program', tur: 'yazi', hafta, metin, temel, ret });
  };
  async function kopyala(metin: string, sonra: string) {
    try {
      await navigator.clipboard.writeText(metin);
      setBilgi(sonra);
    } catch {
      setKopya(metin);
    }
  }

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
        {onaylar.map((o) => (
          <OnayKarti key={o.id} uid={uid} alan={alan} oturum={o} simdi={simdi} tamamlandi={tamamlandi} />
        ))}

        <section className="sutun" aria-label="Günlük Hedeflerim">
          <div className="bolum-basi">
            <h2>Günlük Hedeflerim</h2>
            <p className="soluk">
              {gunYaz(bugun)}
              {!!buHafta?.gunler[bugun] && ` · en az ${dkYaz(buHafta.gunler[bugun]!)}`}
            </p>
          </div>
          {program.haftalar !== null && !buHafta && <p className="soluk">Bugün için program yok.</p>}
          {buHafta && bugunku && (
            <BugununGorevleri
              uid={uid}
              alan={alan}
              kapali={kapali}
              hafta={buHafta}
              hedef={yarininHaftasi(haftalar, buHafta, bugun)}
              bugun={bugun}
              gorevler={bugununGorevleri}
              calisanlar={calisanlar}
              tamamlandi={tamamlandi}
              duzelt={setDuzeltilen}
            />
          )}
          <button disabled={kapali || !bugunku} onClick={() => setEkstra(true)}>
            Ekstra iş ekle
          </button>
        </section>

        <section className="sutun" aria-label="Haftalık Program">
          <h2>Haftalık Program</h2>
          {haftalar.length > 1 && acik && (
            <label>
              Hafta
              <select value={acik.id} onChange={(e) => setSecili(e.target.value)}>
                {[...haftalar].reverse().map((h) => (
                  <option key={h.id} value={h.id}>
                    {haftaYaz(h)}
                    {h.id === buHafta?.id && ' (bu hafta)'}
                  </option>
                ))}
              </select>
            </label>
          )}
          {haftalar.length === 1 && acik && <p>{haftaYaz(acik)}</p>}
          {program.haftalar !== null && !acik && !kapali && (
            <p className="soluk">
              {program.onbellekten && !cevrimici
                ? 'Bu cihazda program yok. Başka cihazda eklediğin internet gelince görünür.'
                : 'Henüz program yok. "Tarifi kopyala"ya bas, programını bir Claude sohbetinde hazırlat, sonra "Programı düzenle"ye yapıştır.'}
            </p>
          )}
          <button
            className="vurgulu"
            disabled={kapali || (acik !== null && !icerik)}
            onClick={() => {
              const metin = acik && icerik ? programYaz(acik, icerik.gorevler) : '';
              yaziyiAc(acikId ?? null, metin, acik ? metin : null, null);
            }}
          >
            Programı düzenle
          </button>
          {bilgi && (
            <p className="bilgi" role="status">
              {bilgi}
            </p>
          )}

          {acik && icerik && (
            <HaftaIcerigi
              key={acik.id}
              uid={uid}
              hafta={acik}
              icerik={icerik}
              grafikler={
                <HaftaGrafikleri
                  hafta={acik}
                  icerik={icerik}
                  bugun={bugun}
                  hedef={yol.hedef}
                  hedefiDegistir={
                    yol.hata
                      ? null
                      : (yuzde) =>
                          hedefiYaz(uid, yuzde).catch((e) => {
                            console.error(e);
                            setBilgi('Hedef çizgisi kaydedilemedi; eski haline döndü.');
                          })
                  }
                />
              }
              eksik={!cevrimici && icerik.onbellekten && acik.bitis < bugun}
              bugun={bugun}
              kapali={kapali}
              duzelt={setDuzeltilen}
            />
          )}

          <div className="dugmeler">
            {acik && icerik && (
              <button
                onClick={() =>
                  void kopyala(
                    haftaSonucu(acik, icerik.gorevler, icerik.konular),
                    'Haftanın sonucu kopyalandı. Claude sohbetine yapıştır.',
                  )
                }
              >
                Haftayı Claude'a gönder
              </button>
            )}
            <button onClick={() => void kopyala(TARIF, 'Tarif kopyalandı. Claude sohbetine yapıştır.')}>Tarifi kopyala</button>
            {acik && icerik && (
              <button className="tehlike" disabled={kapali} onClick={() => setSilinsin(true)}>
                Bu haftayı sil
              </button>
            )}
          </div>
        </section>

        <YolHaritasi uid={uid} yol={yol} cevrimici={cevrimici} />
        {!program.hata && (
          <HaftalariKarsilastir program={program} buHafta={buHafta} bugun={bugun} hedef={yol.hedef} cevrimici={cevrimici} />
        )}
      </div>

      {g && (
        <div className="sutun">
          <button className="yazi-dugme geri" onClick={gezinme.geri}>
            ‹ Geri
          </button>
          <ProgramFormu
            acilis={g}
            program={program}
            kirliBildir={gezinme.kirliBildir}
            vazgec={gezinme.geri}
            kaydet={(d, metin, temel) => {
              if (d) {
                programKaydet(uid, d, metin, temel);
                setSecili(d.kimlik);
                setBilgi('Program kaydedildi.');
              }
              if (g.ret) reddiKapat(uid, g.ret);
              gezinme.kapat();
            }}
          />
        </div>
      )}

      {duzeltilen && (
        <EmekPenceresi
          uid={uid}
          // Pencere açıkken başka cihazdan değişiklik gelirse son halin üstüne yazılır.
          gorev={program.gorevBul(gorevBagi(duzeltilen)) ?? duzeltilen}
          kapat={() => setDuzeltilen(null)}
        />
      )}
      {ekstra && buHafta && (
        <EkstraPenceresi
          uid={uid}
          alan={alan}
          hafta={buHafta}
          gun={bugun}
          sira={Math.min(99, Math.max(0, ...bugununGorevleri.map((x) => x.sira)) + 1)}
          kapat={() => setEkstra(false)}
        />
      )}
      {silinsin && acik && icerik && (
        <HaftaSil
          uid={uid}
          hafta={acik}
          icerik={icerik}
          calisiyor={!!calisanlar?.some((o) => o.gorev?.startsWith(`${acik.id}/`)) || onaylar.some((o) => o.gorev?.startsWith(`${acik.id}/`))}
          kapat={() => setSilinsin(false)}
        />
      )}
      {kopya !== null && (
        <Pencere baslik="Yazıyı buradan kopyala" kapat={() => setKopya(null)}>
          <p className="soluk">Tarayıcı kendiliğinden kopyalamaya izin vermedi. Kutudaki yazının tamamını seçip kopyala.</p>
          <textarea aria-label="Kopyalanacak yazı" rows={10} readOnly value={kopya} onFocus={(e) => e.target.select()} />
          <button onClick={() => setKopya(null)}>Kapat</button>
        </Pencere>
      )}
    </>
  );
}

function BugununGorevleri({
  uid,
  alan,
  kapali,
  hafta,
  hedef,
  bugun,
  gorevler,
  calisanlar,
  tamamlandi,
  duzelt,
}: {
  uid: string;
  alan: Alan;
  kapali: boolean;
  hafta: Hafta;
  /** Yarının haftası. */
  hedef: Hafta | null;
  bugun: string;
  gorevler: Gorev[];
  calisanlar: Oturum[] | null;
  tamamlandi: (o: Oturum) => void;
  duzelt: (g: Gorev) => void;
}) {
  // Çift dokunuş iki kronometre başlatmasın; kronometre görününce ya da durunca açılır.
  const [basliyor, setBasliyor] = useState(false);
  const calisanSayisi = calisanlar?.length ?? 0;
  useEffect(() => setBasliyor(false), [calisanSayisi]);

  if (gorevler.length === 0) return <p className="soluk">Bugüne görev yazılmamış.</p>;
  const evde = gorevler.filter((g) => g.yer !== 'okul');
  const gruplar = [
    { ad: null, liste: evde.filter((g) => g.tur === 'hedef') },
    { ad: 'Okulda', liste: gorevler.filter((g) => g.yer === 'okul') },
    { ad: 'Ekstra', liste: evde.filter((g) => g.tur === 'ekstra') },
    { ad: 'Yetişirse', liste: evde.filter((g) => g.tur === 'yetisirse') },
  ];
  const baska = calisanlar?.find((o) => !gorevler.some((g) => gorevBagi(g) === o.gorev));

  return (
    <>
      {baska && (
        <p className="soluk" role="status">
          Kronometre çalışıyor: {dersAdi(baska.dersId)}. Görev başlatmak için önce onu durdur.
        </p>
      )}
      {gruplar.map(
        ({ ad, liste }) =>
          liste.length > 0 && (
            <div key={ad ?? 'hedef'} className="gorev-grubu" role="group" aria-label={ad ?? 'Hedefler'}>
              {ad && <h3>{ad}</h3>}
              <ul className="gorevler">
                {liste.map((g) => {
                  const calisan = calisanlar?.find((o) => o.gorev === gorevBagi(g));
                  return (
                    <GorevSatiri
                      key={g.id}
                      uid={uid}
                      gorev={g}
                      kapali={kapali}
                      duzelt={duzelt}
                      tasi={
                        !g.yapildi && hedef && !tasinmisMi(g, hafta, hedef, bugun)
                          ? () => yarinaTasi(uid, g, hafta, hedef, bugun)
                          : null
                      }
                      tasimaSurumu={`${hafta.surum}|${g.kayit?.surum}`}
                    >
                      {calisan ? (
                        <CalisanGorev uid={uid} oturum={calisan} tamamlandi={tamamlandi} />
                      ) : (
                        <button
                          className="baslat"
                          aria-label={`${g.ad}: Başlat`}
                          disabled={kapali || !calisanlar || calisanSayisi > 0 || basliyor}
                          onClick={() => {
                            setBasliyor(true);
                            void baslat(uid, kronometreDersi(g.ders, alan), gorevBagi(g)).then(
                              (oldu) => oldu || setBasliyor(false),
                            );
                          }}
                        >
                          Başlat
                        </button>
                      )}
                    </GorevSatiri>
                  );
                })}
              </ul>
            </div>
          ),
      )}
      {!hedef && gorevler.some((g) => !g.yapildi) && (
        <p className="soluk">Yarının programı henüz yok. Bir işi yarına taşımak için önce yeni haftayı ekle.</p>
      )}
    </>
  );
}

function CalisanGorev({ uid, oturum, tamamlandi }: { uid: string; oturum: Oturum; tamamlandi: (o: Oturum) => void }) {
  const simdi = useSimdi(1000);
  return (
    <div className="calisan-gorev">
      <span className="gorev-sayaci" role="timer">
        {sayacYaz(simdi - oturum.baslangic)}
      </span>
      <DurdurDugmesi uid={uid} oturum={oturum} tamamlandi={tamamlandi} />
    </div>
  );
}

function GorevSatiri({
  uid,
  gorev: g,
  kapali,
  duzelt,
  tasi = null,
  tasimaSurumu = '',
  children,
}: {
  uid: string;
  gorev: Gorev;
  kapali: boolean;
  duzelt: (g: Gorev) => void;
  tasi?: (() => Promise<boolean>) | null;
  tasimaSurumu?: string;
  children?: ReactNode;
}) {
  const [isaretleniyor, isaretle] = useTekSefer(g.kayit?.surum ?? '');
  const [tasiniyor, tasimaBaslat] = useTekSefer(tasimaSurumu);
  const bilgiler = [
    g.ders,
    g.tahmini !== null && dkYaz(g.tahmini),
    g.hedefSoru !== null && `${g.hedefSoru} soru`,
    g.tur !== 'hedef' && TUR_ADI[g.tur],
    g.yer === 'okul' && 'Okul',
  ];
  return (
    <li className={g.yapildi ? 'yapildi' : undefined}>
      <label className="isaretle">
        <input
          type="checkbox"
          aria-label={g.ad}
          checked={g.yapildi}
          disabled={kapali || isaretleniyor}
          onChange={() => isaretle(() => gorevIsaretle(uid, g, !g.yapildi))}
        />
      </label>
      <div className="gorev-govde">
        <p className="gorev-ad">{g.ad}</p>
        <p className="soluk">{bilgiler.filter(Boolean).join(' · ')}</p>
        {g.not && <p className="soluk">{g.not}</p>}
        {(g.gercek > 0 || g.cozulen > 0) && (
          <p className="gorev-emek">
            {[g.gercek > 0 && `${dkYaz(g.gercek)} çalışıldı`, g.cozulen > 0 && `${g.cozulen} soru çözüldü`]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        <div className="gorev-dugmeleri">
          <button className="yazi-dugme" aria-label={`${g.ad}: Düzelt`} disabled={kapali} onClick={() => duzelt(g)}>
            Düzelt
          </button>
          {tasi && (
            <button
              className="yazi-dugme"
              aria-label={`${g.ad}: Yarına taşı`}
              disabled={kapali || tasiniyor}
              onClick={() => tasimaBaslat(tasi)}
            >
              Yarına taşı
            </button>
          )}
        </div>
      </div>
      {children}
    </li>
  );
}

function HaftaIcerigi({
  uid,
  hafta: h,
  icerik: { gorevler, konular },
  grafikler,
  eksik,
  bugun,
  kapali,
  duzelt,
}: {
  uid: string;
  hafta: Hafta;
  icerik: HaftaninHali;
  grafikler: ReactNode;
  /** Eski hafta internetsiz açıldı; işaretleri bu cihazda olmayabilir. */
  eksik: boolean;
  bugun: string;
  kapali: boolean;
  duzelt: (g: Gorev) => void;
}) {
  return (
    <>
      {eksik && <p className="ikaz">İnternet yok: bu haftanın işaretleri ve dakikaları eksik görünebilir.</p>}
      {grafikler}
      <div className="gunler">
        {haftaninGunleri(h, gorevler).map((gun) => {
          const liste = gorevler.filter((g) => g.gun === gun);
          return (
            <details key={gun} className="kutu" open={gun === bugun}>
              <summary>
                <span>{gunYaz(gun)}</span>
                <span className="soluk">
                  {liste.filter((g) => g.yapildi).length} / {liste.length} görev
                </span>
              </summary>
              {!!h.gunler[gun] && <p className="soluk">En az {dkYaz(h.gunler[gun]!)}</p>}
              <ul className="gorevler">
                {liste.map((g) => (
                  <GorevSatiri key={g.id} uid={uid} gorev={g} kapali={kapali} duzelt={duzelt} />
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      {konular.length > 0 && (
        <section className="kutu" aria-label="Konu hedefleri">
          <h3>Konu hedefleri</h3>
          <ul className="gorevler">
            {konular.map((k) => (
              <KonuSatiri key={k.id} uid={uid} konu={k} kapali={kapali} />
            ))}
          </ul>
        </section>
      )}
      <YaziBolumu baslik="Kurallar" yazi={h.kurallar} />
      <YaziBolumu baslik="Kaynaklar" yazi={h.kaynaklar} />
    </>
  );
}

function KonuSatiri({ uid, konu: k, kapali }: { uid: string; konu: Konu; kapali: boolean }) {
  const [mesgul, calistir] = useTekSefer(k.kayit?.surum ?? '');
  return (
    <li className={k.yapildi ? 'yapildi' : undefined}>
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
    <section className="kutu" aria-label={baslik}>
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
    [e.yapildi ? 'yapıldı' : 'yapılmadı', dkYaz(e.dk), `${e.soru} soru`].join(' · ');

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
        {i.ad} · {gunYaz(i.gun)}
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
