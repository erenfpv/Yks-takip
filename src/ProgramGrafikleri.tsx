import { useEffect, useState } from 'react';
import { tarihYaz } from './deneme';
import { SutunGrafik, type SutunGrubu } from './Grafik';
import { gunNo, kisaGun } from './GunIsleri';
import { useEksikOlabilir, type ProgramDurumu } from './kancalar';
import { Pencere } from './Pencere';
import { dkYaz, gunYaz, haftaYaz, type Hafta } from './program';
import { EN_COK_HEDEF, gorevYuzdesi, haftaSkoru, saatYuzdesi, type HaftaSkoru, type Skor } from './skor';

/** Bunu aşan gün grafikte kesilir; yoksa öbür günlerin sütunları görünmez olurdu. */
const YUZDE_TAVANI = 200;
const HAFTA_ADEDI = 8;

const yuzdeYaz = (n: number) => `%${Math.round(n)}`;
const yaz = (yuzde: number | null) => (yuzde === null ? '—' : yuzdeYaz(yuzde));
/** Satır yalnızca saat ile dakikanın arasından bölünür. */
const sure = (dk: number) => dkYaz(dk).replace(/(\d+) (sa|dk)/g, '$1\u00a0$2');

export function HaftaGrafigi({
  skor: { gunler, hafta },
  hedef,
  hedefiDegistir,
}: {
  skor: HaftaSkoru;
  hedef: number;
  /** null: değiştirilemiyor. */
  hedefiDegistir: ((yuzde: number) => void) | null;
}) {
  const [pencere, setPencere] = useState(false);
  const gruplar: SutunGrubu[] = [
    ...gunler.map((s) => ({
      id: s.gun,
      etiket: [kisaGun(s.gun), gunNo(s.gun)],
      okuma: `${gunYaz(s.gun)}${s.durum === 'eksik' ? `, en az ${dkYaz(s.enAz)} tutmadı` : ''}`,
      degerler: [gorevYuzdesi(s), saatYuzdesi(s)],
      eksik: s.durum === 'eksik',
    })),
    { id: 'hafta', etiket: ['Hafta'], okuma: 'Bütün hafta', degerler: [gorevYuzdesi(hafta), saatYuzdesi(hafta)], toplam: true },
  ];

  return (
    <>
      <SutunGrafik
        baslik="Hafta grafiği"
        seriler={[
          { ad: 'Görev', renk: 'gorev' },
          { ad: 'Saat', renk: 'saat' },
        ]}
        gruplar={gruplar}
        yaz={yuzdeYaz}
        hedef={hedef}
        enAz={100}
        tavan={YUZDE_TAVANI}
      />
      <p className="soluk">%100 = günün planı. Bir güne dokununca sayıları yukarıda yazar.</p>
      <button disabled={!hedefiDegistir} onClick={() => setPencere(true)}>
        Hedef çizgisini değiştir
      </button>
      {pencere && hedefiDegistir && (
        <HedefPenceresi hedef={hedef} kaydet={hedefiDegistir} kapat={() => setPencere(false)} />
      )}
    </>
  );
}

const DURUM = { tamam: 'Tamam', eksik: 'Eksik', bugun: 'Bugün' };

export function SkorTablosu({ skor: { gunler, hafta }, suruyor }: { skor: HaftaSkoru; suruyor: boolean }) {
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
    <div className="tablo-kutusu">
      <table className="skor" aria-label="Skor tablosu">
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
      {suruyor && (
        <p className="soluk">
          "Hafta" satırı bütün haftanın planına göredir; Haftalık Program'daki yüzde yalnızca bugüne kadarki plana bakar.
        </p>
      )}
      {hafta.isaretten > 0 && (
        <p className="soluk">
          İşaretten gelen süre: {dkYaz(hafta.isaretten)}. Kronometre tutmadan işaretlediğin işlerin tahmini dakikasıdır,
          çalışılan saate girer.
        </p>
      )}
      {hafta.bagsiz > 0 && (
        <p className="soluk">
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

const baslayanHaftalar = (program: ProgramDurumu, buHafta: Hafta | null, bugun: string): Hafta[] =>
  (program.haftalar ?? []).filter((h) => h.baslangic < bugun || h.id === buHafta?.id);

/** Kapalı satırın sağında yazan: "Son 8 hafta" */
export function karsilastirmaBilgisi(program: ProgramDurumu, buHafta: Hafta | null, bugun: string): string | null {
  const adet = baslayanHaftalar(program, buHafta, bugun).length;
  return adet < 2 ? null : `Son ${Math.min(adet, HAFTA_ADEDI)} hafta`;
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
  const baslayan = baslayanHaftalar(program, buHafta, bugun);
  const gosterilen = baslayan.slice(-adet);
  const kimlikler = gosterilen.map((h) => h.id).join(' ');
  // Eski haftalar ancak satır açılınca okunur; her açılışta hepsi okunsa günlük sınır dolabilirdi.
  useEffect(() => kimlikler.split(' ').forEach((id) => id && izle(id)), [kimlikler, izle]);

  const haller = gosterilen.map((h) => ({ h, i: icerik(h) }));
  const acildi = haller.every(({ i }) => i);
  const eksik = useEksikOlabilir(acildi && haller.some(({ i }) => i!.onbellekten), cevrimici);
  const skorlar = haller.flatMap(({ h, i }) => (i ? [{ h, s: haftaSkoru(i, bugun).hafta }] : []));
  const gruplar = (deger: (s: Skor) => number | null): SutunGrubu[] =>
    skorlar.map(({ h, s }) => ({
      id: h.id,
      etiket: [gunNo(h.baslangic), tarihYaz(h.baslangic, true).split(' ')[1]!],
      okuma: haftaYaz(h) + (h.id === buHafta?.id ? ' (sürüyor)' : ''),
      degerler: [deger(s)],
    }));

  return (
    <section className="sutun" aria-label="Haftaları Karşılaştır">
      {baslayan.length < 2 ? (
        <p className="soluk">İkinci haftan başlayınca haftalar burada yan yana görünür.</p>
      ) : !acildi ? (
        <p className="soluk" role="status">
          Haftalar açılıyor…
        </p>
      ) : (
        <>
          {eksik && <p className="ikaz">İnternete ulaşılamıyor: eski haftaların sayıları eksik görünebilir.</p>}
          <SutunGrafik
            baslik="Toplam saat"
            seriler={[{ ad: 'Çalışılan', renk: 'saat' }]}
            gruplar={gruplar((s) => s.calisilan / 60)}
            yaz={(sa) => (sa === 0 ? '0 sa' : dkYaz(Math.round(sa * 60)))}
          />
          <SutunGrafik
            baslik="Görev %"
            seriler={[{ ad: 'Görev', renk: 'gorev' }]}
            gruplar={gruplar(gorevYuzdesi)}
            yaz={yuzdeYaz}
            hedef={hedef}
            enAz={100}
            tavan={YUZDE_TAVANI}
          />
        </>
      )}
      {baslayan.length > adet && <button onClick={() => setAdet((a) => a + HAFTA_ADEDI)}>Daha eski haftaları göster</button>}
    </section>
  );
}
