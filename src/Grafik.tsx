import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { netYaz, tarihYaz, yuzdeYaz, type Sonuc } from './deneme';
import { olcek } from './olcek';

export interface Nokta {
  id: string;
  tarih: string;
  ad: string;
  deger: number;
  brans: boolean;
}

interface CizgiOzelligi {
  baslik: string;
  /** Eskiden yeniye. En az bir nokta. */
  noktalar: Nokta[];
  yaz: (n: number) => string;
  kucuk?: boolean;
}

const UST = 10;
const ALT = 24;
const SAG = 10;

/** Bir ölçünün denemeden denemeye gidişi. Dokunulan noktanın sayısı başlıkta yazar; dokunulmadıysa sonuncusu. */
export function CizgiGrafik({ baslik, noktalar, yaz, kucuk = false }: CizgiOzelligi) {
  const kap = useRef<HTMLDivElement>(null);
  const [genislik, setGenislik] = useState(0);
  const [secili, setSecili] = useState<string | null>(null);

  useLayoutEffect(() => {
    const olc = () => setGenislik(kap.current!.clientWidth);
    olc();
    const izle = new ResizeObserver(olc);
    izle.observe(kap.current!);
    return () => izle.disconnect();
  }, []);

  const bulunan = noktalar.findIndex((n) => n.id === secili);
  const sira = bulunan < 0 ? noktalar.length - 1 : bulunan;
  const gosterilen = noktalar[sira]!;
  const son = noktalar.at(-1)!;

  const yukseklik = kucuk ? 130 : 200;
  const eksen = olcek(noktalar.map((n) => n.deger), kucuk ? 3 : 4);
  const sol = 10 + Math.max(...eksen.cizgiler.map((c) => yaz(c).length)) * 7;
  const en = Math.max(0, genislik - sol - SAG);
  const boy = yukseklik - UST - ALT;
  const aralik = noktalar.length > 1 ? en / (noktalar.length - 1) : 0;
  const x = (i: number) => sol + (noktalar.length > 1 ? i * aralik : en / 2);
  const y = (d: number) => UST + boy - ((d - eksen.alt) / (eksen.ust - eksen.alt)) * boy;
  const yaricap = noktalar.length > 1 && aralik < 12 ? 2.5 : 4;
  const yilli = noktalar[0]!.tarih.slice(0, 4) !== son.tarih.slice(0, 4);
  const eksenTarihi = (t: string) => tarihYaz(t, true) + (yilli ? ` ${t.slice(2, 4)}` : '');

  function sec(e: PointerEvent<SVGSVGElement>) {
    const sagdan = e.clientX - e.currentTarget.getBoundingClientRect().left - sol;
    const i = aralik > 0 ? Math.round(sagdan / aralik) : 0;
    setSecili(noktalar[Math.min(noktalar.length - 1, Math.max(0, i))]!.id);
  }

  function tus(e: KeyboardEvent) {
    const adim = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (adim === 0) return;
    e.preventDefault();
    setSecili(noktalar[Math.min(noktalar.length - 1, Math.max(0, sira + adim))]!.id);
  }

  return (
    <figure className={kucuk ? 'grafik kucuk' : 'grafik'}>
      <figcaption>
        <span className="grafik-ad">{baslik}</span>
        <strong>{yaz(gosterilen.deger)}</strong>
        <span className="soluk grafik-okuma" aria-live="polite">
          {kucuk ? eksenTarihi(gosterilen.tarih) : tarihYaz(gosterilen.tarih)} · {gosterilen.ad}
          {gosterilen.brans && ' (branş)'}
        </span>
      </figcaption>
      <div ref={kap} style={{ height: yukseklik }}>
        {genislik > 0 && (
          <svg
            width={genislik}
            height={yukseklik}
            role="img"
            aria-label={`${baslik}: ${noktalar.length} deneme, ilk ${yaz(noktalar[0]!.deger)}, son ${yaz(son.deger)}`}
            tabIndex={0}
            onPointerDown={sec}
            onPointerMove={sec}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setSecili(null)}
            onBlur={() => setSecili(null)}
            onKeyDown={tus}
          >
            {eksen.cizgiler.map((c) => (
              <g key={c}>
                <line
                  className={c === 0 && eksen.alt < 0 ? 'sifir' : 'izgara'}
                  x1={sol}
                  x2={sol + en}
                  y1={y(c)}
                  y2={y(c)}
                />
                <text x={sol - 6} y={y(c)} dy="0.35em" textAnchor="end">
                  {yaz(c)}
                </text>
              </g>
            ))}
            {bulunan >= 0 && <line className="imlec" x1={x(sira)} x2={x(sira)} y1={UST} y2={UST + boy} />}
            <polyline className="cizgi" points={noktalar.map((n, i) => `${x(i)},${y(n.deger)}`).join(' ')} />
            {noktalar.map((n, i) => (
              <circle
                key={n.id}
                className={n.brans ? 'nokta brans' : 'nokta'}
                cx={x(i)}
                cy={y(n.deger)}
                r={i === sira ? yaricap + 1.5 : yaricap}
              />
            ))}
            {noktalar.length > 1 ? (
              <>
                <text x={sol} y={yukseklik - 6}>
                  {eksenTarihi(noktalar[0]!.tarih)}
                </text>
                <text x={sol + en} y={yukseklik - 6} textAnchor="end">
                  {eksenTarihi(son.tarih)}
                </text>
              </>
            ) : (
              <text x={x(0)} y={yukseklik - 6} textAnchor="middle">
                {eksenTarihi(son.tarih)}
              </text>
            )}
          </svg>
        )}
      </div>
    </figure>
  );
}

export interface CubukSatiri {
  id: string;
  ad: string;
  alt: boolean;
  sonuc: Sonuc;
}

/** Doğru, yanlış, boş: her çubuk o dersin bütün soruları. */
export function SonucGrafigi({ satirlar }: { satirlar: CubukSatiri[] }) {
  return (
    <figure className="cubuklar">
      <figcaption>Doğru, yanlış, boş</figcaption>
      <p className="aciklama soluk">
        <span className="renk dogru" /> Doğru <span className="renk yanlis" /> Yanlış <span className="renk bos" /> Boş
      </p>
      <ul>
        {satirlar.map(({ id, ad, alt, sonuc }) => (
          <li key={id} className={alt ? 'alt' : undefined}>
            <span>{ad}</span>
            <span className="deger" aria-label={`${sonuc.d} doğru, ${sonuc.y} yanlış, ${sonuc.b} boş`}>
              {sonuc.d} / {sonuc.y} / {sonuc.b}
            </span>
            <div className="yigma" aria-hidden="true">
              {sonuc.d > 0 && <i className="dogru" style={{ flexGrow: sonuc.d }} />}
              {sonuc.y > 0 && <i className="yanlis" style={{ flexGrow: sonuc.y }} />}
              {sonuc.b > 0 && <i className="bos" style={{ flexGrow: sonuc.b }} />}
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

interface CubukOzelligi {
  baslik: string;
  satirlar: { id: string; ad: string; alt: boolean; deger: number }[];
  /** Tam dolu çubuğun değeri. */
  tam: number;
  yuzde?: boolean;
}

/** Eksi değerler sıfır çizgisinin soluna uzar. */
export function CubukGrafik({ baslik, satirlar, tam, yuzde = false }: CubukOzelligi) {
  const enAz = Math.min(0, ...satirlar.map((s) => s.deger));
  const boy = tam - enAz;
  const sifir = (-enAz / boy) * 100;
  return (
    <figure className="cubuklar">
      <figcaption>{baslik}</figcaption>
      <ul>
        {satirlar.map(({ id, ad, alt, deger }) => {
          const uzunluk = (Math.abs(deger) / boy) * 100;
          return (
            <li key={id} className={alt ? 'alt' : undefined}>
              <span>{ad}</span>
              <span className="deger">{yuzde ? yuzdeYaz(deger) : netYaz(deger)}</span>
              <div className="kanal" aria-hidden="true">
                <i
                  className={deger < 0 ? 'eksi' : undefined}
                  style={{ left: `${deger < 0 ? sifir - uzunluk : sifir}%`, width: `${uzunluk}%` }}
                />
                {enAz < 0 && <b style={{ left: `${sifir}%` }} />}
              </div>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
