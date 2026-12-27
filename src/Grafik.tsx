import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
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
}

/** Kutunun eni; ekran dönünce yeniden ölçülür. */
export function useGenislik(): [RefObject<HTMLDivElement | null>, number] {
  const kap = useRef<HTMLDivElement>(null);
  const [genislik, setGenislik] = useState(0);
  useLayoutEffect(() => {
    const olc = () => setGenislik(kap.current!.clientWidth);
    olc();
    const izle = new ResizeObserver(olc);
    izle.observe(kap.current!);
    return () => izle.disconnect();
  }, []);
  return [kap, genislik];
}

const YUKSEKLIK = 164;
const TABAN = 140;
const KENAR = 22;
/** Sayılar ve tarihler yan yana bundan sık yazılmaz. */
const YAZI_ARALIGI = 46;

/**
 * Bir ölçünün denemeden denemeye gidişi. Sayılar noktaların üstünde yazar; hepsi sığmazsa sonuncudan
 * geriye doğru aralıklı yazılır. Dokunulan noktanın sayısı, tarihi ve adı başlıkta görünür.
 */
export function CizgiGrafik({ baslik, noktalar, yaz }: CizgiOzelligi) {
  const [kap, genislik] = useGenislik();
  const [secili, setSecili] = useState<string | null>(null);

  const bulunan = noktalar.findIndex((n) => n.id === secili);
  const sira = bulunan < 0 ? noktalar.length - 1 : bulunan;
  const son = noktalar.at(-1)!;

  const degerler = noktalar.map((n) => n.deger);
  const enAz = Math.min(...degerler);
  const enCok = Math.max(...degerler);
  // Tek denemede ya da hep aynı sonuçta çizgi ortada durur.
  const pay = enCok > enAz ? (enCok - enAz) * 0.12 : 1;
  const en = Math.max(0, genislik - 2 * KENAR);
  const aralik = noktalar.length > 1 ? en / (noktalar.length - 1) : 0;
  const x = (i: number) => KENAR + (noktalar.length > 1 ? i * aralik : en / 2);
  const y = (d: number) => 136 - ((d - enAz + pay) / (enCok - enAz + 2 * pay)) * 118;
  const yaricap = aralik > 0 && aralik < 12 ? 2.5 : 4.5;
  const yilli = noktalar[0]!.tarih.slice(0, 4) !== son.tarih.slice(0, 4);
  const eksenTarihi = (t: string) => tarihYaz(t, true) + (yilli ? ` ${t.slice(2, 4)}` : '');

  const yazilan = new Set<number>([sira]);
  const adim = aralik > 0 ? Math.max(1, Math.ceil((yilli ? YAZI_ARALIGI + 12 : YAZI_ARALIGI) / aralik)) : 1;
  for (let i = noktalar.length - 1; i >= 0; i -= adim) if (Math.abs(i - sira) >= adim) yazilan.add(i);

  function sec(e: PointerEvent<SVGSVGElement>) {
    const sagdan = e.clientX - e.currentTarget.getBoundingClientRect().left - KENAR;
    const i = aralik > 0 ? Math.round(sagdan / aralik) : 0;
    setSecili(noktalar[Math.min(noktalar.length - 1, Math.max(0, i))]!.id);
  }

  function tus(e: KeyboardEvent) {
    const yon = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (yon === 0) return;
    e.preventDefault();
    setSecili(noktalar[Math.min(noktalar.length - 1, Math.max(0, sira + yon))]!.id);
  }

  const cizgi = noktalar.map((n, i) => `${x(i)},${y(n.deger)}`).join(' ');
  return (
    <figure className="grafik">
      <figcaption>
        <span className="grafik-ad">{baslik}</span>
        <span className="soluk grafik-okuma" aria-live="polite">
          {bulunan >= 0 && (
            <>
              <b>{yaz(noktalar[sira]!.deger)}</b>, {tarihYaz(noktalar[sira]!.tarih)}, {noktalar[sira]!.ad}
              {noktalar[sira]!.brans && ' (branş)'}
            </>
          )}
        </span>
      </figcaption>
      <div ref={kap} style={{ height: YUKSEKLIK }}>
        {genislik > 0 && (
          <svg
            width={genislik}
            height={YUKSEKLIK}
            role="img"
            aria-label={`${baslik}: ${noktalar.length} deneme, ilk ${yaz(noktalar[0]!.deger)}, son ${yaz(son.deger)}`}
            tabIndex={0}
            onPointerDown={sec}
            onPointerMove={sec}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setSecili(null)}
            onBlur={() => setSecili(null)}
            onKeyDown={tus}
          >
            <polygon className="alan" points={`${x(0)},${TABAN} ${cizgi} ${x(noktalar.length - 1)},${TABAN}`} />
            {bulunan >= 0 && <line className="imlec" x1={x(sira)} x2={x(sira)} y1={y(noktalar[sira]!.deger)} y2={TABAN} />}
            <polyline className="cizgi" points={cizgi} />
            {noktalar.map((n, i) => (
              <circle
                key={n.id}
                className={n.brans ? 'nokta brans' : 'nokta'}
                cx={x(i)}
                cy={y(n.deger)}
                r={i === bulunan ? yaricap + 1.5 : yaricap}
              />
            ))}
            {[...yazilan].map((i) => (
              <g key={noktalar[i]!.id} textAnchor="middle">
                <text className={i === sira ? 'deger-yazisi son' : 'deger-yazisi'} x={x(i)} y={y(noktalar[i]!.deger) - 11}>
                  {yaz(noktalar[i]!.deger)}
                </text>
                <text x={x(i)} y={160}>
                  {eksenTarihi(noktalar[i]!.tarih)}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>
    </figure>
  );
}

/** Ders karesindeki küçük çizgi: yalnızca gidişi gösterir, sayısı yanında yazar. */
export function MiniCizgi({ degerler }: { degerler: number[] }) {
  const alt = Math.min(...degerler);
  const boy = Math.max(...degerler) - alt || 1;
  const y = (d: number) => (degerler.length > 1 ? 32 - ((d - alt) / boy) * 30 : 17);
  const x = (i: number) => (degerler.length > 1 ? (60 * i) / (degerler.length - 1) : 60);
  return (
    <svg aria-hidden="true" width="62" height="38" viewBox="-4 -4 70 42">
      <polyline points={degerler.map((d, i) => `${x(i)},${y(d)}`).join(' ')} />
      <circle cx="60" cy={y(degerler.at(-1)!)} r="4" />
    </svg>
  );
}

export interface SutunGrubu {
  id: string;
  /** Sütunların altında, en çok iki satır. */
  etiket: string[];
  /** Dokununca başlıkta yazan. */
  okuma: string;
  /** Serilerin sırasıyla. null: hesaplanamıyor, sütun boş kalır. */
  degerler: (number | null)[];
  eksik?: boolean;
  /** Toplam: öbürlerinden aralıklı durur. */
  toplam?: boolean;
}

interface SutunOzelligi {
  baslik: string;
  /** `renk`: stil dosyasındaki sınıf. */
  seriler: { ad: string; renk: 'gorev' | 'saat' }[];
  /** En az bir grup. Dokunulmadıysa sonuncusunun sayıları yazar. */
  gruplar: SutunGrubu[];
  yaz: (n: number) => string;
  /** Kesikli çizgi. */
  hedef?: number;
  /** Eksen her zaman buraya kadar uzanır. */
  enAz?: number;
  /** Bunu aşan sütun burada kesilir, sayısı üstünde yazar. */
  tavan?: number;
}

const SUTUN_UST = 18;
const SUTUN_ALT = 36;
const BOSLUK = 2;

/** Yan yana sütunlar. Dokunulan grubun sayıları açıklamada yazar. */
export function SutunGrafik({ baslik, seriler, gruplar, yaz, hedef, enAz = 0, tavan = Infinity }: SutunOzelligi) {
  const [kap, genislik] = useGenislik();
  const [secili, setSecili] = useState<string | null>(null);
  const bulunan = gruplar.findIndex((g) => g.id === secili);
  const sira = bulunan < 0 ? gruplar.length - 1 : bulunan;
  const gosterilen = gruplar[sira]!;
  const degerYaz = (d: number | null | undefined) => (d == null ? '—' : yaz(d));

  const yukseklik = 210;
  const eksen = olcek([0, enAz, hedef ?? 0, ...gruplar.flatMap((g) => g.degerler.map((d) => Math.min(d ?? 0, tavan)))], 4);
  const sol = 12 + Math.max(...eksen.cizgiler.map((c) => yaz(c).length)) * 7;
  const en = Math.max(0, genislik - sol);
  const boy = yukseklik - SUTUN_UST - SUTUN_ALT;
  const taban = SUTUN_UST + boy;
  const y = (d: number) => taban - (Math.min(d, eksen.ust) / eksen.ust) * boy;

  // Toplamın yeri biraz daha geniştir; adı sığar, günlerden ayrı durur.
  const agirlik = (g: SutunGrubu) => (g.toplam ? 1.6 : 1);
  const birim = en / gruplar.reduce((t, g) => t + agirlik(g), 0);
  const orta: number[] = [];
  gruplar.reduce((x, g) => {
    orta.push(x + (agirlik(g) * birim) / 2);
    return x + agirlik(g) * birim;
  }, sol);
  const kalinlik = Math.max(2, Math.min(seriler.length > 1 ? 14 : 22, (birim * 0.8 - BOSLUK) / seriler.length));
  const etiketAdimi = Math.max(1, Math.ceil(24 / Math.max(1, birim)));

  function sec(e: PointerEvent<SVGSVGElement>) {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const uzaklik = orta.map((o) => Math.abs(o - x));
    setSecili(gruplar[uzaklik.indexOf(Math.min(...uzaklik))]!.id);
  }

  function tus(e: KeyboardEvent) {
    const adim = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (adim === 0) return;
    e.preventDefault();
    setSecili(gruplar[Math.min(gruplar.length - 1, Math.max(0, sira + adim))]!.id);
  }

  return (
    <figure className="grafik sutun-grafik">
      <figcaption>
        <span className="grafik-ad">{baslik}</span>
        <span className="soluk grafik-okuma" aria-live="polite">
          {gosterilen.okuma}
        </span>
        <span className="aciklama grafik-okuma">
          {seriler.map((s, i) => (
            <span key={s.ad} className="seri">
              <span className={`renk ${s.renk}`} />
              {s.ad} <b>{degerYaz(gosterilen.degerler[i])}</b>
            </span>
          ))}
          {hedef !== undefined && (
            <span className="seri soluk">
              <span className="hedef-ornek" />
              Hedef {yaz(hedef)}
            </span>
          )}
        </span>
      </figcaption>
      <div ref={kap} style={{ height: yukseklik }}>
        {genislik > 0 && (
          <svg
            width={genislik}
            height={yukseklik}
            role="img"
            aria-label={`${baslik}: ${gruplar
              .map((g) => `${g.okuma}, ${seriler.map((s, i) => `${s.ad} ${degerYaz(g.degerler[i])}`).join(', ')}`)
              .join('; ')}`}
            tabIndex={0}
            onPointerDown={sec}
            onPointerMove={sec}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setSecili(null)}
            onBlur={() => setSecili(null)}
            onKeyDown={tus}
          >
            {bulunan >= 0 && (
              <rect
                className="secili-grup"
                x={orta[sira]! - (agirlik(gosterilen) * birim) / 2}
                y={SUTUN_UST}
                width={agirlik(gosterilen) * birim}
                height={boy}
              />
            )}
            {eksen.cizgiler.map((c) => (
              <g key={c}>
                <line className={c === 0 ? 'sifir' : 'izgara'} x1={sol} x2={sol + en} y1={y(c)} y2={y(c)} />
                <text x={sol - 6} y={y(c)} dy="0.35em" textAnchor="end">
                  {yaz(c)}
                </text>
              </g>
            ))}
            {gruplar.map((g, i) =>
              g.degerler.map((d, s) => {
                if (d === null || d <= 0) return null;
                const x = orta[i]! + (s - seriler.length / 2) * (kalinlik + BOSLUK) + BOSLUK / 2;
                const h = taban - y(d);
                const r = Math.min(4, h, kalinlik / 2);
                return (
                  <g key={`${g.id}-${s}`}>
                    <path
                      className={`sutun-cubugu ${seriler[s]!.renk}`}
                      d={`M${x},${taban}V${y(d) + r}q0,${-r} ${r},${-r}h${kalinlik - 2 * r}q${r},0 ${r},${r}V${taban}Z`}
                    />
                    {d > eksen.ust && (
                      <text x={x + kalinlik / 2} y={SUTUN_UST - 5} textAnchor="middle">
                        {yaz(d)}
                      </text>
                    )}
                  </g>
                );
              }),
            )}
            {hedef !== undefined && (
              <line className="hedef-cizgisi" x1={sol} x2={sol + en} y1={y(hedef)} y2={y(hedef)} />
            )}
            {gruplar.map(
              (g, i) =>
                (gruplar.length - 1 - i) % etiketAdimi === 0 && (
                  <text key={g.id} className={g.eksik ? 'eksik' : undefined} textAnchor="middle">
                    {g.etiket.map((e, satir) => (
                      <tspan key={satir} x={orta[i]} y={taban + 15 + satir * 14}>
                        {e}
                      </tspan>
                    ))}
                  </text>
                ),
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
