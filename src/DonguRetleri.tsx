import {
  BOS_ANALIZ,
  SONUC_ADI,
  farkiUygula,
  satirFarki,
  sebepAdi,
  type CikanKonu,
  type KacanSoru,
} from './analiz';
import { tarihYaz, type Deneme } from './deneme';
import { reddiKapat, type KayitGirdisi } from './gunluk';
import type { DonguDurumu } from './kancalar';
import { adDegisikligi, kimligiBul, konuVerisi, type KarneKonusu } from './karne';
import { analizYaz, kayitYaz } from './kayitlar';
import { gunYaz, type Gorev } from './program';

/** Öğrenme döngüsünün kabul edilmeyen değişiklikleri. Yalnızca dokunulan satırlar yeniden uygulanır. */

const EN_COK = 12;

function Satirlar({ satirlar }: { satirlar: string[] }) {
  return (
    <ul>
      {satirlar.slice(0, EN_COK).map((s, i) => (
        <li key={i}>{s}</li>
      ))}
      {satirlar.length > EN_COK && <li>ve {satirlar.length - EN_COK} satır daha</li>}
    </ul>
  );
}

const soruYaz = (s: KacanSoru) =>
  [`${s.ders}${s.no ? ` ${s.no}. soru` : ''}: ${s.konu}`, SONUC_ADI[s.sonuc], sebepAdi(s.sebep), s.not]
    .filter(Boolean)
    .join(', ');
const konuYaz = (k: CikanKonu) => `${k.ders}: ${k.konu}, ${k.d} doğru, ${k.y} yanlış, ${k.b} boş`;

export function AnalizReddi({
  uid,
  r,
  denemeler,
  dongu,
}: {
  uid: string;
  r: KayitGirdisi<'analizler'>;
  denemeler: Deneme[];
  dongu: DonguDurumu;
}) {
  const { kayit } = r;
  const deneme = denemeler.find((d) => d.id === kayit.id);
  const simdiki = dongu.analizler.find((a) => a.id === kayit.id) ?? null;
  const temel = r.temel ?? BOS_ANALIZ;
  const kacanlar = satirFarki(kayit.kacanlar, temel.kacanlar);
  const konular = satirFarki(kayit.konular, temel.konular);
  const kapat = () => reddiKapat(uid, kayit.surum);
  return (
    <div className="kutu uyari" role="alert">
      <h2>Kaçan sorulardaki değişiklik kaydedilemedi</h2>
      {deneme && (
        <p>
          {deneme.ad}, {tarihYaz(deneme.tarih)}
        </p>
      )}
      <Satirlar
        satirlar={[
          ...Object.values(kacanlar.konan).map(soruYaz),
          ...Object.values(konular.konan).map(konuYaz),
          ...kacanlar.kalkan.map((id) => `Silinecekti: ${soruYaz(temel.kacanlar[id]!)}`),
          ...konular.kalkan.map((id) => `Silinecekti: ${konuYaz(temel.konular[id]!)}`),
        ]}
      />
      <p className="soluk">
        {deneme
          ? 'Başka bir cihazda değişmiş ya da cihazda yer kalmamış olabilir.'
          : 'Denemesi şu an kayıtlı değil. Deneme de kaydedilemediyse önce onu kaydet; silindiyse bunları silebilirsin.'}
      </p>
      <button
        className="vurgulu"
        disabled={!dongu.acik || !deneme}
        onClick={() => {
          void analizYaz(uid, kayit.id, simdiki, {
            kacanlar: farkiUygula(simdiki?.kacanlar ?? {}, kacanlar),
            konular: farkiUygula(simdiki?.konular ?? {}, konular),
          });
          kapat();
        }}
      >
        Değişikliğimi yeniden uygula
      </button>
      <button onClick={kapat}>{simdiki ? 'Kayıtlı olan kalsın' : 'Bunları sil'}</button>
    </div>
  );
}

export function KarneReddi({
  uid,
  r,
  dongu,
  konular,
}: {
  uid: string;
  r: KayitGirdisi<'karne'>;
  dongu: DonguDurumu;
  konular: Map<string, KarneKonusu>;
}) {
  const { kayit, temel } = r;
  const konu = konular.get(kimligiBul(kayit, new Map(dongu.karne.map((k) => [k.id, k])), kayit.id));
  const eskiAd = temel?.ad ?? konu?.ad ?? kayit.ad;
  const yeniAd = kayit.yeniAd !== (temel?.yeniAd ?? '') ? kayit.yeniAd : kayit.ad !== eskiAd ? kayit.ad : '';
  const calistim = kayit.calistim.filter((g) => !temel?.calistim.includes(g));
  const tekrarlar = satirFarki(kayit.tekrarlar, temel?.tekrarlar ?? {});
  const kapat = () => reddiKapat(uid, kayit.surum);

  function uygula() {
    // Konu hiçbir yerde yoksa kayıt olduğu gibi açılır.
    const v = konu ? konuVerisi(konu) : { ...kayit };
    void kayitYaz(uid, 'karne', konu?.kayit ?? null, {
      ...v,
      ...(yeniAd && konu ? adDegisikligi(konu, yeniAd, konular, dongu.karne).degisen : {}),
      calistim: [...new Set([...v.calistim, ...calistim])].sort(),
      tekrarlar: farkiUygula(v.tekrarlar, tekrarlar),
    });
    kapat();
  }

  return (
    <div className="kutu uyari" role="alert">
      <h2>Konu karnesindeki değişiklik kaydedilemedi</h2>
      <p>
        {kayit.ders}: {eskiAd}
      </p>
      <Satirlar
        satirlar={[
          ...(yeniAd ? [`Yeni adı: ${yeniAd}`] : []),
          ...calistim.map((g) => `Çalıştım: ${gunYaz(g)}`),
          ...Object.values(tekrarlar.konan).map((t) => `Tekrar: ${gunYaz(t.gun)}, ${t.soru} sorunun ${t.dogru} tanesi doğru`),
        ]}
      />
      <p className="soluk">Başka bir cihazda değişmiş ya da cihazda yer kalmamış olabilir.</p>
      <button className="vurgulu" disabled={!dongu.acik} onClick={uygula}>
        Değişikliğimi yeniden uygula
      </button>
      <button onClick={kapat}>Kayıtlı olan kalsın</button>
    </div>
  );
}

export function GunReddi({
  uid,
  r,
  dongu,
  gorevBul,
}: {
  uid: string;
  r: KayitGirdisi<'gunler'>;
  dongu: DonguDurumu;
  gorevBul: (bag: string) => Gorev | null;
}) {
  const { kayit, temel } = r;
  const birakilan = kayit.birakilan.filter((b) => !temel?.birakilan.includes(b));
  const kapat = () => reddiKapat(uid, kayit.surum);
  return (
    <div className="kutu uyari" role="alert">
      <h2>"Günü kapat" kartındaki değişiklik kaydedilemedi</h2>
      <p>{gunYaz(kayit.gun)}</p>
      <Satirlar
        satirlar={[
          ...birakilan.map((b) => `Bıraktım: ${gorevBul(b)?.ad ?? 'programdan çıkan bir iş'}`),
          ...(kayit.kapandi && !temel?.kapandi ? ['Kartı kapattın.'] : []),
          ...(kayit.soruKapandi && !temel?.soruKapandi ? ['"Bugün sorma" dedin.'] : []),
        ]}
      />
      <p className="soluk">Başka bir cihazda değişmiş ya da cihazda yer kalmamış olabilir. İşlerin yerinde duruyor.</p>
      <button
        className="vurgulu"
        disabled={!dongu.acik}
        onClick={() => {
          const simdiki = dongu.gunler.find((k) => k.id === kayit.id) ?? null;
          void kayitYaz(uid, 'gunler', simdiki, {
            ...{ id: kayit.id, gun: kayit.gun },
            kapandi: kayit.kapandi || !!simdiki?.kapandi,
            soruKapandi: kayit.soruKapandi || !!simdiki?.soruKapandi,
            birakilan: [...new Set([...(simdiki?.birakilan ?? []), ...birakilan])],
          });
          kapat();
        }}
      >
        Değişikliğimi yeniden uygula
      </button>
      <button onClick={kapat}>Kayıtlı olan kalsın</button>
    </div>
  );
}

export function SonrayaReddi({ uid, r }: { uid: string; r: KayitGirdisi<'sonraya'> }) {
  return (
    <div className="kutu uyari" role="alert">
      <h2>{r.tur === 'sil' ? '"Sonraya"daki bu iş silinemedi' : 'Bu iş "Sonraya"ya geçemedi'}</h2>
      <p>
        {r.kayit.ad}, {r.kayit.ders}
      </p>
      <p className="soluk">Başka bir cihazda değişmiş ya da cihazda yer kalmamış olabilir. Son hali aşağıda duruyor.</p>
      <button onClick={() => reddiKapat(uid, r.kayit.surum)}>Tamam</button>
    </div>
  );
}

export function CihazReddi({ uid, r }: { uid: string; r: KayitGirdisi<'cihazlar'> }) {
  const { aksam, gece, surum } = r.kayit;
  return (
    <div className="kutu uyari" role="alert">
      <h2>Bildirim ayarın kaydedilemedi</h2>
      {r.tur === 'yaz' && (
        <p>
          Seçtiğin: 17.30 {aksam ? 'açık' : 'kapalı'}, 23.00 {gece ? 'açık' : 'kapalı'}
        </p>
      )}
      <p className="soluk">Şimdiki hali Ayarlar’daki "Bildirimler"de yazar. Yanlışsa oradan değiştir.</p>
      <button onClick={() => reddiKapat(uid, surum)}>Tamam</button>
    </div>
  );
}
