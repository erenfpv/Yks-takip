import { useEffect, useRef } from 'react';
import { useGenislik } from './Grafik';
import { useYaklasti } from './kancalar';
import { Ok } from './Simge';
import { ayEkle, buguneKadar, type HaftaCizgisi, type Tablo } from './tablo';

export interface AyVerisi {
  tablo: Tablo;
  cizgiler: HaftaCizgisi[];
}

/** Aralık; içinde bulunulan yıldan değilse Aralık 2026. */
export function ayYaz(ay: string, bugun: string): string {
  return new Date(`${ay}-01T00:00:00Z`).toLocaleDateString('tr-TR', {
    timeZone: 'UTC',
    month: 'long',
    year: ay.slice(0, 4) === bugun.slice(0, 4) ? undefined : 'numeric',
  });
}

/** 112 · 3,5 */
const saatSayisi = (dk: number) =>
  (dk / 60).toLocaleString('tr-TR', { maximumFractionDigits: dk < 600 ? 1 : 0 });

export function AyKarti({
  ay,
  ilkAy,
  sonAy,
  aySec,
  bugun,
  haftalar,
  izle,
  veri,
  eksik,
}: {
  ay: string;
  /** İlk haftanın ayı ve içinde bulunulan ay. */
  ilkAy: string;
  sonAy: string;
  aySec: (ay: string) => void;
  bugun: string;
  /** Ayın haftalarının kimlikleri. */
  haftalar: string[];
  izle: (haftaId: string) => void;
  /** null: haftaların hepsi henüz okunmadı. */
  veri: AyVerisi | null;
  eksik: boolean;
}) {
  const bolum = useRef<HTMLElement>(null);
  // Eski haftalar ancak ekran buraya yaklaşınca okunur; her açılışta okunsa günlük sınır dolabilirdi.
  const yaklasti = useYaklasti(bolum);
  const kimlikler = haftalar.join(' ');
  useEffect(() => {
    if (yaklasti) kimlikler.split(' ').forEach((id) => id && izle(id));
  }, [yaklasti, kimlikler, izle]);

  const ad = ayYaz(ay, bugun);
  const toplam = veri && buguneKadar(veri.tablo, bugun);
  return (
    <section ref={bolum} className="kutu ay-karti" aria-label="Ay grafiği">
      <Halka ad={ad} yuzde={toplam?.yuzde ?? null} />
      <div className="ay-basi">
        <h2 aria-live="polite">{ad}</h2>
        {ilkAy < sonAy && (
          <div className="ay-oklari">
            <button aria-label="Önceki ay" disabled={ay <= ilkAy} onClick={() => aySec(ayEkle(ay, -1))}>
              <Ok />
            </button>
            <button aria-label="Sonraki ay" disabled={ay >= sonAy} onClick={() => aySec(ayEkle(ay, 1))}>
              <Ok />
            </button>
          </div>
        )}
      </div>
      <p className="ay-toplami" role="status">
        {!toplam ? (
          'Ay açılıyor…'
        ) : toplam.plan === 0 ? (
          'Bu ayda sayılacak plan yok.'
        ) : (
          <>
            {saatSayisi(toplam.plan)} saatlik planın
            <br />
            {saatSayisi(toplam.yapilan)} saati bitti
          </>
        )}
      </p>
      <p className="ay-aciklamasi soluk">
        <span>
          <i className="gun-ornegi" />
          Günün yüzdesi
        </span>
        <span>
          <i className="hafta-ornegi" />
          Hafta ortalaması
        </span>
      </p>
      <AyGrafigi ad={ad} veri={veri} bugun={bugun} />
      {veri && eksik && (
        <p className="ikaz">İnternete ulaşılamıyor: bu ayın işaretleri ve sayıları eksik görünebilir.</p>
      )}
    </section>
  );
}

const CEVRE = 2 * Math.PI * 65;

function Halka({ ad, yuzde }: { ad: string; yuzde: number | null }) {
  const yazi = yuzde === null ? '–' : `%${Math.round(yuzde)}`;
  return (
    <svg className="halka" role="img" aria-label={`${ad}: ${yuzde === null ? 'yüzde yok' : yazi}`} viewBox="0 0 150 150">
      <circle cx="75" cy="75" r="65" />
      {!!yuzde && (
        <circle
          className="dolu"
          cx="75"
          cy="75"
          r="65"
          strokeDasharray={`${(CEVRE * Math.min(100, yuzde)) / 100} 999`}
          transform="rotate(-90 75 75)"
        />
      )}
      <text x="75" y="89" textAnchor="middle">
        {yazi}
      </text>
    </svg>
  );
}

const TABAN = 136;
const BOY = 130;
const yukari = (yuzde: number) => TABAN - (Math.min(yuzde, 100) / 100) * BOY;

/** Günlerin çizgisi plansız günde kopar; haftalar kalın yatay çizgidir. */
function AyGrafigi({ ad, veri, bugun }: { ad: string; veri: AyVerisi | null; bugun: string }) {
  const [kap, en] = useGenislik();
  const gunler = veri?.tablo.sutunlar ?? [];
  const cizgiler = veri?.cizgiler ?? [];
  const x = (gun: number) => ((gun - 0.5) * en) / (gunler.length || 1);
  const sinir = (gun: number) => (gun * en) / (gunler.length || 1);

  const parcalar: { gun: number; yuzde: number }[][] = [];
  gunler.forEach(({ yuzde }, i) => {
    if (yuzde === null) return;
    if (parcalar.at(-1)?.at(-1)?.gun === i) parcalar.at(-1)!.push({ gun: i + 1, yuzde });
    else parcalar.push([{ gun: i + 1, yuzde }]);
  });
  const bugunNo = gunler.filter((g) => g.gun <= bugun).length;
  const aralik = (c: HaftaCizgisi) => (c.ilk === c.son ? `${c.ilk}` : `${c.ilk}–${c.son}`);
  const yaz = (c: HaftaCizgisi) => (c.yuzde === null ? '–' : `%${Math.round(c.yuzde)}`);

  return (
    <div ref={kap} className="ay-grafigi">
      {en > 0 && (
        <svg
          width={en}
          height={160}
          role="img"
          aria-label={`${ad}, haftaların yüzdesi: ${cizgiler.map((c) => `${aralik(c)} arası ${yaz(c)}`).join(', ') || 'yok'}`}
        >
          {[0, 50, 100].map((y) => (
            <line key={y} className="izgara" x1={0} x2={en} y1={yukari(y)} y2={yukari(y)} />
          ))}
          {parcalar.map((p) => {
            const noktalar = p.map((n) => `${x(n.gun)},${yukari(n.yuzde)}`).join(' ');
            // Yanındaki günlerin planı yoksa çizgi çizilemez; gün noktayla görünür.
            return p.length === 1 ? (
              <circle key={p[0]!.gun} className="tek-gun" cx={x(p[0]!.gun)} cy={yukari(p[0]!.yuzde)} r={2.5} />
            ) : (
              <g key={p[0]!.gun}>
                <polygon className="alan" points={`${x(p[0]!.gun)},${TABAN} ${noktalar} ${x(p.at(-1)!.gun)},${TABAN}`} />
                <polyline className="gun-cizgisi" points={noktalar} />
              </g>
            );
          })}
          {cizgiler.map((c) => {
            // Hafta sürüyorsa çizgisi bugün biter.
            const son = Math.min(c.son, bugunNo);
            return (
              <g key={c.ilk}>
                {c.yuzde !== null && (
                  <line
                    className="hafta-cizgisi"
                    x1={sinir(c.ilk - 1) + 1.5}
                    x2={sinir(son) - 1.5}
                    y1={yukari(c.yuzde)}
                    y2={yukari(c.yuzde)}
                  />
                )}
                <text x={(sinir(c.ilk - 1) + sinir(c.son)) / 2} y={154} textAnchor="middle">
                  {aralik(c)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <div className="hafta-yuzdeleri" aria-hidden="true">
        {cizgiler.map((c) => (
          <span key={c.ilk} style={{ left: (sinir(c.ilk - 1) + sinir(c.son)) / 2 }}>
            {yaz(c)}
          </span>
        ))}
      </div>
    </div>
  );
}
