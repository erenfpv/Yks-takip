import { dersRengi } from './ortakDers';
import { dkYaz, type Gorev } from './program';
import { Oynat } from './Simge';

/** Evde yapılacak işler, yapılma sırasıyla: önce Hedef, sonra Ekstra, en sonda Yetişirse. */
const SIRA = ['hedef', 'ekstra', 'yetisirse'] as const;
export const evdekiIsler = (gorevler: Gorev[]): Gorev[] =>
  SIRA.flatMap((tur) => gorevler.filter((g) => g.tur === tur && g.yer === 'ev'));

/** Kronometre sekmesinde bugünün ilk bitmemiş işi. Bugün evde iş yoksa görünmez. */
export function SiradakiIs({
  gorevler,
  baslat,
  hepsiniAc,
}: {
  /** Bugünün görevleri. */
  gorevler: Gorev[];
  /** null: şu an başlatılamaz. */
  baslat: ((g: Gorev) => void) | null;
  hepsiniAc: () => void;
}) {
  const isler = evdekiIsler(gorevler);
  if (isler.length === 0) return null;
  const ilk = isler.find((g) => !g.yapildi);
  return (
    <section className="kutu siradaki" aria-label="Sıradaki iş">
      <div className="kart-basi">
        <h2>{ilk ? 'Sıradaki iş' : 'Bugünün işleri bitti'}</h2>
        <button className="yazi-dugme" onClick={hepsiniAc}>
          Bugünün bütün işleri
        </button>
      </div>
      {ilk && (
        <>
          <div>
            <p className="gorev-ad">
              <span className={`nokta-isareti ${dersRengi(ilk.ders)}`} aria-hidden="true" />
              {ilk.ad}
            </p>
            <p className="gorev-bilgi">
              {[ilk.ders, ilk.tahmini !== null && dkYaz(ilk.tahmini), ilk.hedefSoru !== null && `${ilk.hedefSoru} soru`]
                .filter(Boolean)
                .join(', ')}
            </p>
          </div>
          <button className="ana-dugme" aria-label={`${ilk.ad}: Başlat`} disabled={!baslat} onClick={() => baslat?.(ilk)}>
            <Oynat /> Başlat
          </button>
        </>
      )}
    </section>
  );
}
