import { useEffect, useRef, useState } from 'react';
import { tarihYaz } from './deneme';
import { SutunGrafik, type SutunGrubu } from './Grafik';
import type { HaftaninHali, ProgramDurumu } from './kancalar';
import { Pencere } from './Pencere';
import { dkYaz, gunYaz, haftaYaz, type Hafta } from './program';
import { EN_COK_HEDEF, gorevYuzdesi, haftaSkoru, saatYuzdesi, type GunSkoru, type Skor } from './skor';

/** Bunu aşan gün grafikte kesilir; yoksa öbür günlerin sütunları görünmez olurdu. */
const YUZDE_TAVANI = 200;
const HAFTA_ADEDI = 8;

const yuzdeYaz = (n: number) => `%${Math.round(n)}`;
const yaz = (yuzde: number | null) => (yuzde === null ? '—' : yuzdeYaz(yuzde));
/** Satır yalnızca saat ile dakikanın arasından bölünür. */
const sure = (dk: number) => dkYaz(dk).replace(/(\d+) (sa|dk)/g, '$1\u00a0$2');
const kisaGun = (gun: string) =>
  new Date(`${gun}T00:00:00Z`).toLocaleDateString('tr-TR', { timeZone: 'UTC', weekday: 'short' });
const gunNo = (gun: string) => String(Number(gun.slice(8)));

export function HaftaGrafikleri({
  hafta: h,
  icerik,
  bugun,
  hedef,
  hedefiDegistir,
}: {
  hafta: Hafta;
  icerik: HaftaninHali;
  bugun: string;
  hedef: number;
  /** null: değiştirilemiyor. */
  hedefiDegistir: ((yuzde: number) => void) | null;
}) {
  const [pencere, setPencere] = useState(false);
  const { gunler, hafta } = haftaSkoru(h, icerik.gorevler, icerik.bagsiz, bugun);
  const gruplar: SutunGrubu[] = [
    ...gunler.map((s) => ({
      id: s.gun,
      etiket: [kisaGun(s.gun), gunNo(s.gun)],
      okuma: `${gunYaz(s.gun)}${s.durum === 'eksik' ? ` · en az ${dkYaz(s.enAz)} tutmadı` : ''}`,
      degerler: [gorevYuzdesi(s), saatYuzdesi(s)],
      eksik: s.durum === 'eksik',
    })),
    { id: 'hafta', etiket: ['Hafta'], okuma: 'Bütün hafta', degerler: [gorevYuzdesi(hafta), saatYuzdesi(hafta)], toplam: true },
  ];

  return (
    <>
      <div className="kutu">
        <SutunGrafik
          baslik="Hafta grafiği"
          seriler={[
            { ad: 'Görev', renk: 'mavi' },
            { ad: 'Saat', renk: 'yesil' },
          ]}
          gruplar={gruplar}
          yaz={yuzdeYaz}
          hedef={hedef}
          enAz={100}
          tavan={YUZDE_TAVANI}
        />
        <p className="soluk kucuk-yazi">%100 = günün planı. Bir güne dokununca sayıları yukarıda yazar.</p>
        <button className="yazi-dugme alti-cizili" disabled={!hedefiDegistir} onClick={() => setPencere(true)}>
          Hedef çizgisini değiştir
        </button>
      </div>
      <SkorTablosu gunler={gunler} hafta={hafta} />
      {pencere && hedefiDegistir && (
        <HedefPenceresi hedef={hedef} kaydet={hedefiDegistir} kapat={() => setPencere(false)} />
      )}
    </>
  );
}

const DURUM = { tamam: 'Tamam', eksik: 'Eksik', bugun: 'Bugün' };

function SkorTablosu({ gunler, hafta }: { gunler: GunSkoru[]; hafta: Skor }) {
  const sayilar = (s: Skor) => (
    <>
      <td>{s.plan > 0 ? sure(s.plan) : '—'}</td>
      <td>
        {sure(s.calisilan)}
        {s.plan === 0 && s.calisilan > 0 && <small>Ekstra</small>}
      </td>
      <td>{yaz(gorevYuzdesi(s))}</td>
      <td>{yaz(saatYuzdesi(s))}</td>
      <td>{s.hedefSoru > 0 ? `${s.cozulen}\u00a0/ ${s.hedefSoru}` : s.cozulen || '—'}</td>
    </>
  );
  return (
    <div className="kutu tablo-kutusu">
      <table className="skor">
        <caption>Skor tablosu</caption>
        <thead>
          <tr>
            <th scope="col">Gün</th>
            <th scope="col">Hedef saat</th>
            <th scope="col">Çalışılan</th>
            <th scope="col">Görev %</th>
            <th scope="col">Saat %</th>
            <th scope="col">Soru</th>
            <th scope="col">Durum</th>
          </tr>
        </thead>
        <tbody>
          {gunler.map((s) => (
            <tr key={s.gun} className={s.durum === 'eksik' ? 'eksik' : undefined}>
              <th scope="row" aria-label={gunYaz(s.gun)}>
                {kisaGun(s.gun)} {gunNo(s.gun)}
              </th>
              {sayilar(s)}
              <td>{s.durum ? DURUM[s.durum] : '—'}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Hafta</th>
            {sayilar(hafta)}
            <td>—</td>
          </tr>
        </tfoot>
      </table>
      {hafta.bagsiz > 0 && (
        <p className="soluk kucuk-yazi">
          Göreve bağlı olmayan çalışma: {dkYaz(hafta.bagsiz)}. Çalışılan saate girer, hiçbir görevin dakikasına yazılmaz.
        </p>
      )}
    </div>
  );
}

function HedefPenceresi({
  hedef,
  kaydet,
  kapat,
}: {
  hedef: number;
  kaydet: (yuzde: number) => void;
  kapat: () => void;
}) {
  const [deger, setDeger] = useState(String(hedef));
  const [hata, setHata] = useState<string | null>(null);
  return (
    <Pencere baslik="Hedef çizgisi" kapat={kapat}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(deger);
          if (n < 1 || n > EN_COK_HEDEF) return setHata(`1 ile ${EN_COK_HEDEF} arasında bir sayı yaz.`);
          if (n !== hedef) kaydet(n);
          kapat();
        }}
      >
        <label>
          Yüzde
          <input
            inputMode="numeric"
            value={deger}
            onChange={(e) => setDeger(e.target.value.replace(/\D/g, '').slice(0, 3))}
          />
        </label>
        {hata && (
          <p className="hata" role="alert">
            {hata}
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

/** Haftaların toplam saati ve Görev %'si. Ölçekleri farklı olduğu için iki ayrı grafiktir. */
export function HaftalariKarsilastir({
  program,
  buHafta,
  bugun,
  hedef,
  cevrimici,
}: {
  program: ProgramDurumu;
  buHafta: Hafta | null;
  bugun: string;
  hedef: number;
  cevrimici: boolean;
}) {
  const { izle, icerik } = program;
  const [adet, setAdet] = useState(HAFTA_ADEDI);
  const bolum = useRef<HTMLElement>(null);
  const [goruldu, setGoruldu] = useState(false);
  // Eski haftalar ancak ekran buraya yaklaşınca okunur; her açılışta hepsi okunsa günlük sınır dolabilirdi.
  useEffect(() => {
    const izleyici = new IntersectionObserver(
      ([g]) => {
        if (g!.isIntersecting) setGoruldu(true);
      },
      { rootMargin: '300px' },
    );
    izleyici.observe(bolum.current!);
    return () => izleyici.disconnect();
  }, []);

  const baslayan = (program.haftalar ?? []).filter((h) => h.baslangic < bugun || h.id === buHafta?.id);
  const gosterilen = baslayan.slice(-adet);
  const kimlikler = gosterilen.map((h) => h.id).join(' ');
  useEffect(() => {
    if (goruldu) kimlikler.split(' ').forEach((id) => id && izle(id));
  }, [goruldu, kimlikler, izle]);

  const haller = gosterilen.map((h) => ({ h, i: icerik(h) }));
  const acildi = haller.every(({ i }) => i);
  const skorlar = haller.flatMap(({ h, i }) => (i ? [{ h, s: haftaSkoru(h, i.gorevler, i.bagsiz, bugun).hafta }] : []));
  const gruplar = (deger: (s: Skor) => number | null): SutunGrubu[] =>
    skorlar.map(({ h, s }) => ({
      id: h.id,
      etiket: [gunNo(h.baslangic), tarihYaz(h.baslangic, true).split(' ')[1]!],
      okuma: haftaYaz(h) + (h.id === buHafta?.id ? ' (sürüyor)' : ''),
      degerler: [deger(s)],
    }));

  return (
    <section ref={bolum} className="sutun" aria-label="Haftaları Karşılaştır">
      <h2>Haftaları Karşılaştır</h2>
      {baslayan.length < 2 ? (
        <p className="soluk">İkinci haftan başlayınca haftalar burada yan yana görünür.</p>
      ) : !acildi ? (
        <p className="soluk" role="status">
          Haftalar açılıyor…
        </p>
      ) : (
        <>
          {!cevrimici && haller.some(({ i }) => i!.onbellekten) && (
            <p className="ikaz">İnternet yok: eski haftaların sayıları eksik görünebilir.</p>
          )}
          <div className="grafik-izgara">
            <div className="kutu">
              <SutunGrafik
                baslik="Toplam saat"
                seriler={[{ ad: 'Çalışılan', renk: 'yesil' }]}
                gruplar={gruplar((s) => s.calisilan / 60)}
                yaz={(sa) => (sa === 0 ? '0 sa' : dkYaz(Math.round(sa * 60)))}
              />
            </div>
            <div className="kutu">
              <SutunGrafik
                baslik="Görev %"
                seriler={[{ ad: 'Görev', renk: 'mavi' }]}
                gruplar={gruplar(gorevYuzdesi)}
                yaz={yuzdeYaz}
                hedef={hedef}
                enAz={100}
                tavan={YUZDE_TAVANI}
              />
            </div>
          </div>
        </>
      )}
      {baslayan.length > adet && <button onClick={() => setAdet((a) => a + HAFTA_ADEDI)}>Daha eski haftaları göster</button>}
    </section>
  );
}
