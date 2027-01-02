import type { ReactNode } from 'react';
import { iyelikli } from './ek';
import { dersAdi } from './dersler';
import { useSimdi, useTekSefer } from './kancalar';
import { DurdurDugmesi } from './Kronometre';
import { dersRengi } from './ortakDers';
import { TUR_ADI, dkYaz, gorevBagi, gunYaz, haftaninGunu, type Gorev } from './program';
import { gorevIsaretle } from './programlar';
import { UcNokta } from './Simge';
import { TekrarSatiri, type TekrarDurumu } from './Tekrar';
import { tekrarIsiMi } from './tekrar';
import { sayacYaz, type Oturum } from './sure';

export const kisaGun = (gun: string) =>
  new Date(`${gun}T00:00:00Z`).toLocaleDateString('tr-TR', { timeZone: 'UTC', weekday: 'short' });
export const gunNo = (gun: string) => String(Number(gun.slice(8)));
const ayAdi = (gun: string) => new Date(`${gun}T00:00:00Z`).toLocaleDateString('tr-TR', { timeZone: 'UTC', month: 'long' });

/** "4 işin 2’si bitti". "Yetişirse" ve "Ekstra" yalnızca başka iş yoksa sayılır. */
function gununDurumu(gorevler: Gorev[], bugunMu: boolean): string {
  const hedefler = gorevler.filter((g) => g.tur === 'hedef');
  const sayilan = hedefler.length > 0 ? hedefler : gorevler;
  const biten = sayilan.filter((g) => g.yapildi).length;
  if (sayilan.length === 0) return 'Görev yazılmamış';
  if (biten === sayilan.length) return bugunMu ? 'Bugünün hepsi bitti' : 'Günün hepsi bitti';
  if (sayilan.length === 1) return '1 iş var, bitmedi';
  return `${sayilan.length} işin ${biten === 0 ? 'hiçbiri bitmedi' : `${iyelikli(biten)} bitti`}`;
}

/** Seçili gün ve haftanın gün şeridi. */
export function GunKarti({
  gun,
  gunler,
  gorevler,
  bugun,
  sec,
}: {
  gun: string;
  /** Açık haftanın günleri. Hafta yoksa boş. */
  gunler: string[];
  /** null: henüz okunmadı ya da günün haftası yok. */
  gorevler: Gorev[] | null;
  bugun: string;
  sec: (gun: string) => void;
}) {
  return (
    <section className="ust-kart gun-karti-ust" aria-label="Seçili gün">
      <div className="secili-gun">
        <span className="dev">{gunNo(gun)}</span>
        <p aria-live="polite">
          {ayAdi(gun)} {haftaninGunu(gun)}
          <br />
          {/* Görevler okunmadıysa da satırın yeri durur. */}
          <span className="soluk">{gorevler ? gununDurumu(gorevler, gun === bugun) : '\u00a0'}</span>
        </p>
      </div>
      {gunler.length > 0 && (
        <div className="serit" role="group" aria-label="Haftanın günleri">
          {gunler.map((g) => (
            <button key={g} aria-label={gunYaz(g)} aria-pressed={g === gun} onClick={() => sec(g)}>
              <span>{kisaGun(g)}</span>
              <span>{gunNo(g)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Seçili günün görevleri. Kronometre yalnızca bugünün görevlerinden başlatılır. */
export function GunIsleri({
  uid,
  kapali,
  bugunMu,
  tasinamaz,
  gorevler,
  tekrar,
  calisanlar,
  baslat,
  tamamlandi,
  duzelt,
}: {
  uid: string;
  kapali: boolean;
  bugunMu: boolean;
  /** Yarının haftası yok. */
  tasinamaz: boolean;
  gorevler: Gorev[];
  tekrar: TekrarDurumu;
  calisanlar: Oturum[] | null;
  /** null: şu an başlatılamaz. */
  baslat: ((g: Gorev) => void) | null;
  tamamlandi: (o: Oturum) => void;
  duzelt: (g: Gorev) => void;
}) {
  const oneriler = bugunMu ? tekrar.oneriler : [];
  // Başlatılan tekrar, sonucu yazılana kadar "Tekrar" başlığında durur; eski günlerde "Ekstra"dadır.
  const acikTekrarlar = bugunMu ? gorevler.filter(tekrar.acikMi) : [];
  const evde = gorevler.filter((g) => g.yer !== 'okul' && !acikTekrarlar.includes(g));
  const gruplar = [
    { ad: null, liste: evde.filter((g) => g.tur === 'hedef') },
    { ad: 'Okulda', liste: gorevler.filter((g) => g.yer === 'okul') },
    { ad: 'Tekrar', liste: [...(bugunMu ? tekrar.oburHaftada : []), ...acikTekrarlar] },
    { ad: 'Ekstra', liste: evde.filter((g) => g.tur === 'ekstra') },
    { ad: 'Yetişirse', liste: evde.filter((g) => g.tur === 'yetisirse') },
  ];
  const baska = calisanlar?.find((o) => !gorevler.some((g) => gorevBagi(g) === o.gorev));

  return (
    <>
      {gorevler.length === 0 && (
        <p className="soluk">{bugunMu ? 'Bugüne görev yazılmamış.' : 'Bu güne görev yazılmamış.'}</p>
      )}
      {bugunMu && baska && (
        <p className="soluk" role="status">
          Kronometre çalışıyor: {dersAdi(baska.dersId)}. Görev başlatmak için önce onu durdur.
        </p>
      )}
      {gruplar.map(
        ({ ad, liste }) =>
          (liste.length > 0 || (ad === 'Tekrar' && oneriler.length > 0)) && (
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
                      tasinir={bugunMu && !g.yapildi && !tekrarIsiMi(g)}
                      tekrar={tekrar}
                      duzelt={duzelt}
                    >
                      {calisan ? (
                        <CalisanGorev uid={uid} oturum={calisan} tamamlandi={tamamlandi} />
                      ) : (
                        // Biten işin düğmesi üç noktanın penceresindedir.
                        bugunMu &&
                        !g.yapildi && (
                          <button
                            className="vurgulu baslat"
                            aria-label={`${g.ad}: Başlat`}
                            disabled={!baslat}
                            onClick={() => baslat?.(g)}
                          >
                            Başlat
                          </button>
                        )
                      )}
                    </GorevSatiri>
                  );
                })}
                {ad === 'Tekrar' && <TekrarOnerileri tekrar={tekrar} />}
              </ul>
            </div>
          ),
      )}
      {tasinamaz && gorevler.some((g) => !g.yapildi) && (
        <p className="soluk">Yarının programı henüz yok. Bir işi yarına taşımak için önce yeni haftayı ekle.</p>
      )}
    </>
  );
}

/** Bugün önerilen tekrarlar. */
export function TekrarOnerileri({ tekrar }: { tekrar: TekrarDurumu }) {
  return tekrar.oneriler.map((t) => (
    <TekrarSatiri
      key={t.konular.map((k) => k.id).join()}
      tekrar={t}
      baslat={tekrar.baslat && (() => tekrar.baslat!(t))}
      bitir={() => tekrar.bitir(t, null)}
    />
  ));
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
  tasinir,
  tekrar,
  duzelt,
  children,
}: {
  uid: string;
  gorev: Gorev;
  kapali: boolean;
  /** Üç noktanın penceresinde "Yarına taşı" var. */
  tasinir: boolean;
  tekrar: TekrarDurumu;
  duzelt: (g: Gorev) => void;
  children?: ReactNode;
}) {
  const [isaretleniyor, isaretle] = useTekSefer(g.kayit?.surum ?? '');
  const bilgiler = [
    g.ders,
    g.tahmini !== null && dkYaz(g.tahmini),
    g.hedefSoru !== null && `${g.hedefSoru} soru`,
    // Evdeki işin türü ve okuldaki işin yeri, grubun başlığında yazar.
    g.yer === 'okul' && g.tur !== 'hedef' && TUR_ADI[g.tur],
  ];
  return (
    <li>
      <label className="isaretle">
        <input
          type="checkbox"
          aria-label={g.ad}
          checked={g.yapildi}
          disabled={kapali || isaretleniyor}
          onChange={() => {
            // Tekrar, sonucu sorularak biter.
            const t = tekrar.acikMi(g);
            if (t) tekrar.bitir(t, g);
            else isaretle(() => gorevIsaretle(uid, g, !g.yapildi));
          }}
        />
      </label>
      <div className="gorev-govde">
        <p className="gorev-ad">
          <i className={`nokta-isareti ${dersRengi(g.ders)}`} />
          {g.ad}
        </p>
        <p className="gorev-bilgi">{bilgiler.filter(Boolean).join(', ')}</p>
        {g.not && <p className="gorev-bilgi">{g.not}</p>}
        {(g.gercek > 0 || g.cozulen > 0) && (
          <p className="gorev-bilgi gorev-emek">
            {[g.gercek > 0 && `${dkYaz(g.gercek)} çalışıldı`, g.cozulen > 0 && `${g.cozulen} soru çözüldü`]
              .filter(Boolean)
              .join(', ')}
          </p>
        )}
      </div>
      <button
        className="uc-nokta"
        aria-label={tasinir ? `${g.ad}: Düzelt ya da yarına taşı` : `${g.ad}: Düzelt`}
        disabled={kapali}
        onClick={() => duzelt(g)}
      >
        <UcNokta />
      </button>
      {children}
    </li>
  );
}
