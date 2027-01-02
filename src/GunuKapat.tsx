import { useEffect, useState, type ReactNode } from 'react';
import { EN_COK_SECIM, aksaminHaftasi, bekleyenIsler, kalanIsler, kapanacakGun, type GunKaydi } from './gunSonu';
import { useTekSefer, type DonguDurumu, type ProgramDurumu } from './kancalar';
import { kayitYaz } from './kayitlar';
import { dersRengi } from './ortakDers';
import { dkYaz, gorevBagi, gunYaz, type Gorev, type Hafta } from './program';
import { gorevIsaretle, isleriAyir, tasinmisMi, yarinaTasi, yarininHaftasi } from './programlar';
import type { TekrarDurumu } from './Tekrar';
import { tekrarIsiMi } from './tekrar';

interface Ozellik {
  uid: string;
  dongu: DonguDurumu;
  program: ProgramDurumu;
  buHafta: Hafta | null;
  bugun: string;
  saat: number;
  cevrimici: boolean;
  tekrar: TekrarDurumu;
}

const gunKaydi = (dongu: DonguDurumu, gun: string) => dongu.gunler.find((k) => k.gun === gun) ?? null;

function gunYazimi(uid: string, dongu: DonguDurumu, gun: string, degisen: Partial<GunKaydi>): Promise<boolean> {
  const eski = gunKaydi(dongu, gun);
  const { kapandi = false, soruKapandi = false, birakilan = [] } = eski ?? {};
  return kayitYaz(uid, 'gunler', eski, { id: gun, gun, kapandi, soruKapandi, birakilan, ...degisen });
}

/** Haftalık Programım'ın üstündeki iki kart: "Hangi üçüyle devam ediyorsun?" ve "Günü kapat". */
export function GunuKapat(p: Ozellik) {
  const { dongu, program, bugun, saat } = p;
  if (!dongu.acik || program.hata || !program.hazir || program.haftalar === null) return null;
  const gun = kapanacakGun(bugun, saat);
  const hafta = gun ? aksaminHaftasi(program.haftalar, gun) : null;
  const kayit = gun ? gunKaydi(dongu, gun) : null;
  const kalan = gun && hafta && !kayit?.kapandi ? kalanIsler(program.icerik(hafta)?.gorevler ?? [], gun, kayit) : [];
  const kart = gun && hafta && kalan.length > 0 && (
    <KapanisKarti key={gun} {...p} gun={gun} hafta={hafta} haftalar={program.haftalar} kalan={kalan} />
  );
  return (
    <>
      {/* Gece dünün kartı dururken aynı işler iki kez sorulmaz. */}
      {!(kart && gun !== bugun) && <HangiUcu {...p} haftalar={program.haftalar} />}
      {hafta && <Oku haftalar={[hafta.id]} izle={program.izle} />}
      {kart}
    </>
  );
}

function IsSatiri({
  gorev: g,
  gunlu = false,
  kutu,
  children,
}: {
  gorev: Gorev;
  /** Hangi günden kaldığı da yazar. */
  gunlu?: boolean;
  kutu?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li>
      {kutu}
      <div className="gorev-govde">
        <p className="gorev-ad">
          <i className={`nokta-isareti ${dersRengi(g.ders)}`} />
          {g.ad}
        </p>
        <p className="gorev-bilgi">
          {[g.ders, g.tahmini !== null && dkYaz(g.tahmini), gunlu && gunYaz(g.gun)].filter(Boolean).join(', ')}
        </p>
      </div>
      {children}
    </li>
  );
}

function KapanisKarti({
  uid,
  dongu,
  gun,
  hafta,
  haftalar,
  kalan,
  bugun,
  tekrar,
}: Ozellik & { gun: string; hafta: Hafta; haftalar: Hafta[]; kalan: Gorev[] }) {
  const yarinki = yarininHaftasi(haftalar, hafta, gun);
  const [kapaniyor, kapat] = useTekSefer(gunKaydi(dongu, gun)?.surum ?? '');
  return (
    <section className="kutu gunu-kapat" aria-label="Günü kapat">
      <div className="kart-basi">
        <h2>Günü kapat</h2>
        <button
          className="yazi-dugme"
          disabled={kapaniyor}
          onClick={() => kapat(() => gunYazimi(uid, dongu, gun, { kapandi: true }))}
        >
          Kartı kapat
        </button>
      </div>
      <p className="soluk">
        {gunYaz(gun)}, {kalan.length} iş kaldı.
        {gun !== bugun && ` "Yarına" dediğin iş bugüne, ${gunYaz(bugun)} gününe geçer.`}
      </p>
      <ul>
        {kalan.map((g) => (
          <KalanIs key={g.id} gorev={g} uid={uid} dongu={dongu} gun={gun} hafta={hafta} yarinki={yarinki} tekrar={tekrar} />
        ))}
      </ul>
      {!yarinki && (
        <p className="soluk">Ertesi günün programı henüz yok. Bir işi yarına taşımak için önce yeni haftayı ekle.</p>
      )}
    </section>
  );
}

function KalanIs({
  gorev: g,
  uid,
  dongu,
  gun,
  hafta,
  yarinki,
  tekrar,
}: {
  gorev: Gorev;
  uid: string;
  dongu: DonguDurumu;
  gun: string;
  hafta: Hafta;
  yarinki: Hafta | null;
  tekrar: TekrarDurumu;
}) {
  const kayit = gunKaydi(dongu, gun);
  // Çift dokunuş aynı işi iki kez yazmasın; iş ya da gün değişince düğmeler açılır.
  const [surer, yap] = useTekSefer(`${hafta.surum}|${g.kayit?.surum}|${kayit?.surum}`);
  const neden = tekrarIsiMi(g)
    ? 'Tekrar, yarın kendiliğinden yeniden gelir.'
    : yarinki && tasinmisMi(g, hafta, yarinki, gun)
      ? 'Bu iş ertesi günün programında zaten var.'
      : null;
  return (
    <IsSatiri gorev={g}>
      <div className="uc-dugme">
        <button
          aria-label={`${g.ad}: Yaptım`}
          disabled={surer}
          onClick={() => {
            const t = tekrar.acikMi(g);
            if (t) tekrar.bitir(t, g);
            else yap(() => gorevIsaretle(uid, g, true));
          }}
        >
          Yaptım
        </button>
        <button
          aria-label={`${g.ad}: Yarına`}
          disabled={surer || !yarinki || !!neden}
          onClick={() => yap(() => yarinaTasi(uid, g, hafta, yarinki!, gun))}
        >
          Yarına
        </button>
        <button
          aria-label={`${g.ad}: Bıraktım`}
          disabled={surer}
          onClick={() =>
            yap(() => gunYazimi(uid, dongu, gun, { birakilan: [...(kayit?.birakilan ?? []), gorevBagi(g)] }))
          }
        >
          Bıraktım
        </button>
      </div>
      {neden && <p className="gorev-bilgi neden">{neden}</p>}
    </IsSatiri>
  );
}

/** Arka arkaya hiç iş yapılmamış günlerin işleri: en çok üçü bugüne, kalanı "Sonraya"ya. */
function HangiUcu({ uid, dongu, program, buHafta, bugun, cevrimici, haftalar }: Ozellik & { haftalar: Hafta[] }) {
  const [secili, setSecili] = useState<string[]>([]);
  const sorulur = !!buHafta && !gunKaydi(dongu, bugun)?.soruKapandi;
  const { isler, okunacak } = sorulur
    ? bekleyenIsler(haftalar, program.icerik, dongu.gunler, bugun)
    : { isler: [], okunacak: [] };
  const [surer, yap] = useTekSefer(`${buHafta?.surum}|${gunKaydi(dongu, bugun)?.surum}|${isler.map(gorevBagi).join()}`);
  return (
    <>
      <Oku haftalar={okunacak} izle={program.izle} />
      {buHafta && isler.length > 0 && tazeMi(program, isler, cevrimici) && (
        <section className="kutu gunu-kapat" aria-label="Hangi üçüyle devam ediyorsun?">
          <h2>Hangi üçüyle devam ediyorsun?</h2>
          <p className="soluk">
            Son günlerin işleri bekliyor. En çok {EN_COK_SECIM} iş seç: bunlar bugüne gelir, kalanlar "Sonraya" satırında
            durur.
          </p>
          <ul className="gorevler">
            {isler.map((g) => {
              const bag = gorevBagi(g);
              const secildi = secili.includes(bag);
              return (
                <IsSatiri
                  key={bag}
                  gorev={g}
                  gunlu
                  kutu={
                    <label className="isaretle">
                      <input
                        type="checkbox"
                        aria-label={`${g.ad}: Devam`}
                        checked={secildi}
                        disabled={surer || (!secildi && secilenler(isler, secili).length >= EN_COK_SECIM)}
                        onChange={() => setSecili(secildi ? secili.filter((x) => x !== bag) : [...secili, bag])}
                      />
                    </label>
                  }
                />
              );
            })}
          </ul>
          <button
            className="vurgulu"
            disabled={surer}
            onClick={() => {
              const secilen = secilenler(isler, secili);
              const kalan = isler.filter((g) => !secilen.includes(g));
              yap(() => isleriAyir(uid, secilen, kalan, haftalar, buHafta, bugun));
            }}
          >
            {dugmeYazisi(secilenler(isler, secili).length, isler.length)}
          </button>
          <button
            className="yazi-dugme"
            disabled={surer}
            onClick={() => yap(() => gunYazimi(uid, dongu, bugun, { soruKapandi: true }))}
          >
            Bugün sorma
          </button>
        </section>
      )}
    </>
  );
}

const secilenler = (isler: Gorev[], secili: string[]) => isler.filter((g) => secili.includes(gorevBagi(g)));

function dugmeYazisi(secilen: number, hepsi: number): string {
  const kalan = hepsi - secilen;
  return [secilen > 0 && `${secilen} iş bugüne`, kalan > 0 && `${kalan} iş "Sonraya"ya`].filter(Boolean).join(', ');
}

/** Açılışta cihazdaki eski kopyaya bakıp sorulmaz; internet yoksa eldekiyle sorulur. */
function tazeMi(program: ProgramDurumu, isler: Gorev[], cevrimici: boolean): boolean {
  const idler = new Set(isler.map((g) => g.hafta));
  return !cevrimici || (program.haftalar ?? []).every((h) => !idler.has(h.id) || !program.icerik(h)?.onbellekten);
}

function Oku({ haftalar, izle }: { haftalar: string[]; izle: (id: string) => void }) {
  const idler = haftalar.join(' ');
  useEffect(() => {
    for (const id of idler.split(' ').filter(Boolean)) izle(id);
  }, [idler, izle]);
  return null;
}
