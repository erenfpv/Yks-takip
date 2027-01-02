import { useEffect, useMemo, useRef, useState } from 'react';
import { SONUC_ADI, KONU_ADI_SINIRI, sebepAdi } from './analiz';
import { adAnahtari, gunAyYaz, sinavAdi, type Sinav } from './deneme';
import type { Alan } from './dersler';
import { iyelikli } from './ek';
import { useYaklasti, type DonguDurumu, type ProgramDurumu } from './kancalar';
import {
  ILK_GORUNEN,
  adDegisikligi,
  dikkatListesi,
  karneSatirlari,
  konuVerisi,
  okunacakHaftalar,
  sonCalisma,
  type KarneKonusu,
  type KarneSatiri,
} from './karne';
import { kayitYaz } from './kayitlar';
import { dersRengi } from './ortakDers';
import { Pencere } from './Pencere';
import { gorevAdi, type Gorev, type Hafta } from './program';
import { ekstraEkle } from './programlar';
import { UcNokta } from './Simge';
import { konununDersi, type KonuDurumu } from './tekrar';
import { calistimYaz } from './tekrarlar';

interface Ozellik {
  uid: string;
  alan: Alan;
  dongu: DonguDurumu;
  konular: Map<string, KarneKonusu>;
  durumlar: Map<string, KonuDurumu>;
  program: ProgramDurumu;
  bugun: string;
  /** Bugünün haftası; program okunamadıysa ya da bugün hiçbir haftada değilse null. */
  buHafta: Hafta | null;
  bugunku: Gorev[];
}

/** Konu karnesi ve "Denemeden önce oku". */
export function Karne({ uid, alan, dongu, konular, durumlar, program, bugun, buHafta, bugunku }: Ozellik) {
  const parca = useRef<HTMLElement>(null);
  const yaklasti = useYaklasti(parca);
  const [secili, setSecili] = useState<Sinav>('tyt');
  const [hepsi, setHepsi] = useState(false);
  const [duzelt, setDuzelt] = useState<string | null>(null);

  const satirlar = useMemo(
    () => ({ tyt: karneSatirlari(konular.values(), 'tyt'), ayt: karneSatirlari(konular.values(), 'ayt') }),
    [konular],
  );
  const sinavlar = (['tyt', 'ayt'] as const).filter((s) => satirlar[s].length > 0);
  const sinav = sinavlar.includes(secili) ? secili : (sinavlar[0] ?? 'tyt');
  const gorunen = hepsi ? satirlar[sinav] : satirlar[sinav].slice(0, ILK_GORUNEN);

  // "En son çalışma" için eski haftalar, karneye yaklaşılınca ve gerektiği kadar okunur.
  const haftalar = program.hata ? [] : (program.haftalar ?? []);
  const gorevleri = (h: Hafta) => program.icerik(h)?.gorevler ?? null;
  const okunacak = yaklasti
    ? okunacakHaftalar(gorunen.map((s) => s.konu), haftalar, gorevleri, bugun).join(' ')
    : '';
  const { izle } = program;
  useEffect(() => {
    for (const id of okunacak.split(' ').filter(Boolean)) izle(id);
  }, [okunacak, izle]);
  const gorevler = haftalar.flatMap((h) => gorevleri(h) ?? []);

  const bugunEkle = (k: KarneKonusu) =>
    ekstraEkle(uid, {
      hafta: buHafta!.id,
      gun: bugun,
      sira: Math.min(99, Math.max(0, ...bugunku.map((g) => g.sira)) + 1),
      ders: konununDersi(k, alan),
      ad: gorevAdi(k.ad),
      tahmini: null,
    });
  const duzeltilen = duzelt && konular.get(duzelt);

  return (
    <>
      <section className="kutu konu-karnesi" aria-label="Konu karnesi" ref={parca}>
        <div className="kart-basi">
          <h2>Konu karnesi</h2>
          {sinavlar.length > 1 && (
            <div className="sekmeler">
              {sinavlar.map((s) => (
                <button key={s} aria-pressed={s === sinav} onClick={() => setSecili(s)}>
                  {sinavAdi(s, alan)}
                </button>
              ))}
            </div>
          )}
        </div>
        {dongu.neden && <p className="ikaz">Karne kapalı. {dongu.neden}</p>}
        {sinavlar.length === 0 && !dongu.neden && (
          <p className="soluk">
            Bir denemeyi açıp kaçan sorularını ekle ya da "İçe aktar"la getir. En çok soru kaybettiren konuların burada
            sıralanır.
          </p>
        )}
        {gorunen.length > 0 && (
          <>
            <p className="soluk">Kaçan sorusu yazılmış son beş denemeye göre.</p>
            <ul>
              {gorunen.map((s) => (
                <KonuSatiri
                  key={s.konu.id}
                  satir={s}
                  bugun={bugun}
                  durum={durumlar.get(s.konu.id)}
                  calistim={dongu.acik ? () => calistimYaz(uid, s.konu) : null}
                  sonGun={sonCalisma(s.konu, gorevler)}
                  eklendi={bugunku.some(
                    (g) => g.ders === konununDersi(s.konu, alan) && adAnahtari(g.ad) === adAnahtari(gorevAdi(s.konu.ad)),
                  )}
                  ekle={buHafta ? () => bugunEkle(s.konu) : null}
                  duzelt={dongu.acik ? () => setDuzelt(s.konu.id) : null}
                />
              ))}
            </ul>
            {!buHafta && (
              <p className="soluk">Bugünün programı olmadığı için konu bugüne eklenemez. Önce Haftalık Programım’a bu haftayı ekle.</p>
            )}
            {satirlar[sinav].length > ILK_GORUNEN && (
              <button onClick={() => setHepsi(!hepsi)}>
                {hepsi ? 'İlk on konuyu göster' : `Bütün konuları göster (${satirlar[sinav].length})`}
              </button>
            )}
          </>
        )}
      </section>
      <DikkatListesi konular={konular} sinav={sinav} bugun={bugun} />
      {duzeltilen && (
        <AdPenceresi uid={uid} konu={duzeltilen} konular={konular} dongu={dongu} kapat={() => setDuzelt(null)} />
      )}
    </>
  );
}

function KonuSatiri({
  satir: { konu, kacan, bos, sebepler },
  durum,
  calistim,
  bugun,
  sonGun,
  eklendi,
  ekle,
  duzelt,
}: {
  satir: KarneSatiri;
  durum: KonuDurumu | undefined;
  /** null: şu an yazılamaz. */
  calistim: (() => void) | null;
  bugun: string;
  sonGun: string | null;
  eklendi: boolean;
  /** null: bugünün haftası yok. */
  ekle: (() => void) | null;
  duzelt: (() => void) | null;
}) {
  const sayi =
    kacan === 0 ? 'son beş denemede kaçmadı' : `${kacan} soru kaçtı, ${bos === 0 ? 'boş yok' : `${iyelikli(bos)} boş`}`;
  return (
    <li>
      <div className="gorev-govde">
        <p className="gorev-ad">
          <i className={`nokta-isareti ${dersRengi(konu.ders)}`} />
          {konu.ad}
        </p>
        {durum?.oturdu && <p className="gorev-bilgi oturdu">Oturdu</p>}
        <p className="gorev-bilgi">
          {konu.ders}, {sayi}
        </p>
        {sebepler[0] && <p className="gorev-bilgi">En sık: {sebepAdi(sebepler[0].sebep)}</p>}
        <p className="gorev-bilgi">Son çalışma: {sonGun ? gunAyYaz(sonGun, bugun) : '–'}</p>
      </div>
      <button
        className="kucuk-dugme"
        aria-label={`${konu.ad}: ${eklendi ? 'Bugünde var' : 'Bugüne ekle'}`}
        disabled={eklendi || !ekle}
        onClick={() => ekle?.()}
      >
        {eklendi ? 'Bugünde var' : 'Bugüne ekle'}
      </button>
      <button className="uc-nokta" aria-label={`${konu.ad}: Adını değiştir`} disabled={!duzelt} onClick={() => duzelt?.()}>
        <UcNokta />
      </button>
      {durum?.onceCalis && (
        <p className="once-calis">
          <span className="ikaz">Önce çalış</span>
          <button
            className="kucuk-dugme"
            aria-label={`${konu.ad}: Çalıştım`}
            disabled={!calistim}
            onClick={() => calistim?.()}
          >
            Çalıştım
          </button>
        </p>
      )}
    </li>
  );
}

function DikkatListesi({ konular, sinav, bugun }: { konular: Map<string, KarneKonusu>; sinav: Sinav; bugun: string }) {
  const [hepsi, setHepsi] = useState(false);
  const liste = useMemo(() => dikkatListesi(konular.values(), sinav), [konular, sinav]);
  if (liste.length === 0) return null;
  return (
    <section className="kutu dikkat-listesi" aria-label="Denemeden önce oku">
      <h2>Denemeden önce oku</h2>
      <p className="soluk">Bildiğin halde işlemden ya da dikkatten kaçanlar.</p>
      <ul>
        {(hepsi ? liste : liste.slice(0, ILK_GORUNEN)).map(({ deneme, soru, konu }, i) => (
          <li key={`${deneme.id}-${i}`}>
            <p className="gorev-ad">
              <i className={`nokta-isareti ${dersRengi(konu.ders)}`} />
              {konu.ad}
            </p>
            {soru.not && <p className="dikkat-notu">{soru.not}</p>}
            <p className="gorev-bilgi">
              {[konu.ders, `${deneme.ad}, ${gunAyYaz(deneme.tarih, bugun)}`, soru.no && `${soru.no}. soru`, SONUC_ADI[soru.sonuc]]
                .filter(Boolean)
                .join(', ')}
            </p>
          </li>
        ))}
      </ul>
      {liste.length > ILK_GORUNEN && (
        <button onClick={() => setHepsi(!hepsi)}>{hepsi ? 'İlk onunu göster' : `Hepsini göster (${liste.length})`}</button>
      )}
    </section>
  );
}

/** Konunun adı; var olan bir ad yazılırsa önce sorulur, sonra iki konu birleştirilir. */
function AdPenceresi({
  uid,
  konu,
  konular,
  dongu,
  kapat,
}: {
  uid: string;
  konu: KarneKonusu;
  konular: Map<string, KarneKonusu>;
  dongu: DonguDurumu;
  kapat: () => void;
}) {
  const [ad, setAd] = useState(konu.ad);
  const [hata, setHata] = useState(false);
  const [sor, setSor] = useState(false);
  const temiz = ad.replace(/\s+/g, ' ').trim();
  const { degisen, hedef } = adDegisikligi(konu, temiz, konular, dongu.karne);
  const yaz = () => {
    void kayitYaz(uid, 'karne', konu.kayit, { ...konuVerisi(konu), ...degisen });
    kapat();
  };

  if (sor && hedef) {
    return (
      <Pencere key="sor" baslik="İki konu birleştirilsin mi?" kapat={() => setSor(false)}>
        <p>
          "{hedef.ad}" adında bir konun zaten var. "{konu.ad}" ona katılır: kaçan soruları ve tekrarları birlikte sayılır.
          Sonradan ayrılamaz.
        </p>
        <div className="yanyana">
          <button className="vurgulu" onClick={yaz}>
            Birleştir
          </button>
          <button onClick={() => setSor(false)}>Vazgeç</button>
        </div>
      </Pencere>
    );
  }
  return (
    <Pencere key="ad" baslik="Konunun adını değiştir" kapat={kapat}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!temiz) setHata(true);
          else if (temiz === konu.ad) kapat();
          else if (hedef) setSor(true);
          else yaz();
        }}
      >
        <label>
          Konunun adı
          <input value={ad} maxLength={KONU_ADI_SINIRI} autoComplete="off" onChange={(e) => setAd(e.target.value)} />
        </label>
        <p className="soluk">{konu.ders}. Eski adıyla gelen sorular da bu konuya girer.</p>
        {hata && !temiz && (
          <p className="hata" role="alert">
            Konunun adını yaz.
          </p>
        )}
        <button className="ana-dugme">Kaydet</button>
        <button type="button" onClick={kapat}>
          Vazgeç
        </button>
      </form>
    </Pencere>
  );
}
