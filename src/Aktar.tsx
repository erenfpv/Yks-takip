import { useState } from 'react';
import {
  analizTarifi,
  durumlar,
  ekler,
  metniCoz,
  type AktarSatiri,
  type AktarSonucu,
  type AnalizListeleri,
  type Ek,
} from './aktarma';
import { kacanUyarisi } from './analiz';
import {
  netYaz,
  sinavDersleri,
  sinavi,
  tarihYaz,
  toplamNet,
  turAdi,
  type Deneme,
  type DenemeVerisi,
} from './deneme';
import type { Alan } from './dersler';
import type { DonguDurumu } from './kancalar';
import type { KarneKonusu } from './karne';
import { useKopyala } from './Kopyala';

interface Ozellik {
  alan: Alan;
  mevcut: Deneme[];
  /** Öbür cihazlardaki denemeler bilinmiyorsa neyin zaten var olduğu da bilinmez. */
  internetGerek: boolean;
  dongu: DonguDurumu;
  konular: Map<string, KarneKonusu>;
  kaydet: (yeniler: YeniDeneme[], eklenenler: Eklenen[]) => void;
}

export interface YeniDeneme {
  veri: DenemeVerisi;
  analiz: AnalizListeleri;
}
/** Var olan denemeye eklenecek listeler; null olana dokunulmaz. */
export interface Eklenen {
  deneme: Deneme;
  analiz: AnalizListeleri;
}

const DURUM_YAZISI = { yeni: 'Kaydedilecek', ek: 'Eklenecek', var: 'Zaten var', hatali: 'Kaydedilmeyecek' };
const LISTELER = [
  { alan: 'kacanlar', ad: 'kaçan soru' },
  { alan: 'konular', ad: 'çıkan konu' },
] as const;

/** "12 kaçan soru, 30 çıkan konu" */
const analizYaz = (a: AnalizListeleri): string =>
  LISTELER.flatMap(({ alan, ad }) => (a[alan] ? [`${a[alan].length} ${ad}`] : [])).join(', ');

export function Aktar({ alan, mevcut, internetGerek, dongu, konular, kaydet }: Ozellik) {
  const [metin, setMetin] = useState('');
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [kopyala, kopyaPenceresi] = useKopyala(setBilgi);
  /** "Değiştir" denen listeler: "satır no:liste". */
  const [degisecek, setDegisecek] = useState<string[]>([]);
  const [sonuc, setSonuc] = useState<AktarSonucu | null>(null);
  const [gonderildi, setGonderildi] = useState(false);

  if (sonuc && 'satirlar' in sonuc) {
    const { satirlar } = sonuc;
    const ek = dongu.acik ? ekler(satirlar, mevcut, dongu.analizler) : satirlar.map(() => null);
    /** Var olan denemeye yazılacak listeler. */
    const eklenen = satirlar.map(({ analiz }, i): AnalizListeleri | null => {
      const olur = (liste: 'kacanlar' | 'konular') =>
        ek[i]?.[liste] === 'ekle' || (ek[i]?.[liste] === 'sor' && degisecek.includes(`${i}:${liste}`));
      const a = { kacanlar: olur('kacanlar') ? analiz.kacanlar : null, konular: olur('konular') ? analiz.konular : null };
      return a.kacanlar || a.konular ? a : null;
    });
    const durum = durumlar(satirlar, mevcut).map((d, i) => (d === 'var' && eklenen[i] ? 'ek' : d));
    const yeniler = satirlar.flatMap((s, i) =>
      durum[i] === 'yeni' && s.veri ? [{ veri: s.veri, analiz: dongu.acik ? s.analiz : { kacanlar: null, konular: null } }] : [],
    );
    const eklenenler = satirlar.flatMap((_, i) => (eklenen[i] ? [{ deneme: ek[i]!.deneme, analiz: eklenen[i] }] : []));
    const kaybolan = !dongu.acik && satirlar.some((s) => s.veri && analizYaz(s.analiz));
    /** Kayıtlar daha okunuyor: birazdan kaydedilebilecek kaçan sorular dışarıda kalmasın. */
    const okunuyor = kaybolan && !dongu.neden;
    const say = (d: string) => durum.filter((x) => x === d).length;
    return (
      <>
        <h2>Bunlar kaydedilsin mi?</h2>
        <p className="soluk" role="status">
          {[
            `${yeniler.length} deneme kaydedilecek`,
            say('ek') > 0 && `${say('ek')} denemeye kaçan sorular ve konular eklenecek`,
            say('var') > 0 && `${say('var')} deneme zaten var`,
            say('hatali') > 0 && `${say('hatali')} deneme hatalı`,
          ]
            .filter(Boolean)
            .join(', ')}
          .
        </p>
        {kaybolan && (
          <p className={okunuyor ? 'soluk' : 'ikaz'}>
            {okunuyor
              ? 'Kayıtların okunuyor, birazdan kaydedebilirsin.'
              : `Kaçan sorular ve çıkan konular şimdi kaydedilemez, yalnızca denemeler kaydedilir. ${dongu.neden}`}
          </p>
        )}
        <ul className="aktar-listesi">
          {satirlar.map((s, i) => (
            <li key={i} className={`kutu ${durum[i]}`}>
              <div className="aktar-basi">
                <b>{s.baslik}</b>
                <span className="durum">{DURUM_YAZISI[durum[i]!]}</span>
              </div>
              <p className="soluk">
                {[
                  s.veri && turAdi(s.veri.tur, alan),
                  s.tarih && tarihYaz(s.tarih),
                  s.veri?.sure && `${s.veri.sure} dakika`,
                  s.veri &&
                    `${netYaz(toplamNet(s.veri.sonuclar, sinavDersleri(sinavi(s.veri.tur), alan))!)} net`,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              {s.nedenler.map((n) => (
                <p key={n} className="hata">
                  {n}
                </p>
              ))}
              {s.veri && analizYaz(s.analiz) && <p className="soluk">{analizYaz(s.analiz)}</p>}
              {[...s.uyarilar, ...analizUyarilari(s, durum[i]!, ek[i] ?? null, dongu, alan)].map((u) => (
                <p key={u} className="ikaz">
                  Dikkat: {u}
                </p>
              ))}
              {LISTELER.map(({ alan: liste, ad }) =>
                ek[i]?.[liste] === 'sor' ? (
                  <Degissin
                    key={liste}
                    soru={`Bu denemenin ${Object.keys(dongu.analizler.find((a) => a.id === ek[i]!.deneme.id)![liste]).length} ${ad}su zaten var. Metindeki ${s.analiz[liste]!.length} tanesiyle değiştirilsin mi?`}
                    evet={degisecek.includes(`${i}:${liste}`)}
                    sec={(evet) =>
                      setDegisecek((l) => [...l.filter((x) => x !== `${i}:${liste}`), ...(evet ? [`${i}:${liste}`] : [])])
                    }
                  />
                ) : null,
              )}
            </li>
          ))}
        </ul>
        {internetGerek && <InternetGerek />}
        <button
          className="ana-dugme"
          disabled={internetGerek || gonderildi || okunuyor || yeniler.length + eklenenler.length === 0}
          onClick={() => {
            setGonderildi(true);
            kaydet(yeniler, eklenenler);
          }}
        >
          {eklenenler.length > 0
            ? 'Kaydet'
            : yeniler.length === 0
              ? 'Kaydedilecek deneme yok'
              : `${yeniler.length} denemeyi kaydet`}
        </button>
        <button onClick={() => setSonuc(null)}>Metni değiştir</button>
      </>
    );
  }

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        setDegisecek([]);
        setSonuc(metniCoz(metin, alan));
      }}
    >
      <h2>İçe aktar</h2>
      <label>
        Deneme metni
        <textarea
          rows={10}
          value={metin}
          placeholder='{"denemeler":[ … ]}'
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => setMetin(e.target.value)}
        />
      </label>
      <p className="soluk">Metni yapıştır. Önce liste görünür, sen onaylamadan hiçbir şey kaydedilmez.</p>
      {sonuc && 'hata' in sonuc && (
        <p className="hata" role="alert">
          {sonuc.hata}
        </p>
      )}
      {internetGerek && <InternetGerek />}
      <button className="ana-dugme">Listeyi göster</button>
      <p className="soluk">
        Kaçan sorularını bir Claude sohbetinde bu biçime çevirtmek için tarifi kopyalayıp sohbete yapıştır.
      </p>
      {bilgi && (
        <p className="bilgi" role="status">
          {bilgi}
        </p>
      )}
      <button
        type="button"
        onClick={() =>
          void kopyala(analizTarifi(alan, [...konular.values()]), 'Analiz tarifi kopyalandı. Claude sohbetine yapıştır.')
        }
      >
        Analiz tarifini kopyala
      </button>
      {kopyaPenceresi}
    </form>
  );
}

function analizUyarilari(s: AktarSatiri, durum: string, ek: Ek | null, dongu: DonguDurumu, alan: Alan): string[] {
  if (!s.veri || !dongu.acik) return [];
  if (durum === 'var' && !ek && analizYaz(s.analiz)) {
    return ['Bu deneme metinde iki kez yazılmış; buradaki kaçan sorular ve çıkan konular kaydedilmeyecek.'];
  }
  const sonuclar = ek?.deneme.sonuclar ?? s.veri.sonuclar;
  const uyari = s.analiz.kacanlar && kacanUyarisi(s.analiz.kacanlar, sonuclar, sinavi(s.veri.tur), alan);
  return uyari ? [uyari] : [];
}

function Degissin({ soru, evet, sec }: { soru: string; evet: boolean; sec: (evet: boolean) => void }) {
  return (
    <div className="degissin" role="group" aria-label={soru}>
      <p>{soru}</p>
      <div className="sekmeler">
        <button type="button" aria-pressed={!evet} onClick={() => sec(false)}>
          Eskisi kalsın
        </button>
        <button type="button" aria-pressed={evet} onClick={() => sec(true)}>
          Değiştir
        </button>
      </div>
    </div>
  );
}

function InternetGerek() {
  return (
    <p className="ikaz" role="status">
      Kaydetmek için internet gerekiyor: öbür cihazlarında eklediğin denemeler ikinci kez eklenmesin diye önce onlara
      bakılır.
    </p>
  );
}
