import { useState, type ReactNode } from 'react';
import {
  ANALIZ_SINIRI,
  BOS_ANALIZ,
  KONU_ADI_SINIRI,
  SEBEPLER,
  SONUC_ADI,
  SORU_NOTU_SINIRI,
  analizDersleri,
  ayniMi,
  cikanSirasi,
  kacanSirasi,
  kacanUyarisi,
  sebepAdi,
  type Analiz,
  type AnalizVerisi,
  type CikanKonu,
  type KacanSoru,
  type Sebep,
} from './analiz';
import { SORU_SINIRI, adAnahtari, sinavi, type Deneme, type Sinav } from './deneme';
import type { Alan } from './dersler';
import type { DonguDurumu } from './kancalar';
import { konuAdlari, type KarneKonusu } from './karne';
import { analizYaz } from './kayitlar';
import { dersRengi } from './ortakDers';
import { Pencere } from './Pencere';
import { yeniKimlik } from './yazma';

interface Ozellik {
  uid: string;
  alan: Alan;
  deneme: Deneme;
  dongu: DonguDurumu;
  konular: Map<string, KarneKonusu>;
}

/** `id` null: yeni satır. `analiz`: pencere açıldığı andaki hal. */
interface Acik {
  tur: keyof AnalizVerisi;
  id: string | null;
  analiz: Analiz | null;
}

/** "2 doğru, 1 boş" */
const sonucYaz = ({ d, y, b }: CikanKonu): string =>
  [d > 0 && `${d} doğru`, y > 0 && `${y} yanlış`, b > 0 && `${b} boş`].filter(Boolean).join(', ');

/** Denemenin sayfasındaki kaçan sorular ve çıkan konular. */
export function KacanSorular({ uid, alan, deneme, dongu, konular }: Ozellik) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const analiz = dongu.analizler.find((a) => a.id === deneme.id) ?? null;
  const veri: AnalizVerisi = analiz ?? BOS_ANALIZ;
  const sinav = sinavi(deneme.tur);
  const kacanlar = Object.entries(veri.kacanlar).sort(([, a], [, b]) => kacanSirasi(sinav, alan)(a, b));
  const cikanlar = Object.entries(veri.konular).sort(([, a], [, b]) => cikanSirasi(sinav, alan)(a, b));
  const pencereAc = (tur: Acik['tur'], id: string | null) => setAcik({ tur, id, analiz });
  function satirYaz<K extends Acik['tur']>({ id, analiz: acilis }: Acik, tur: K, satir: AnalizVerisi[K][string] | null) {
    // Satır, pencere açıkken başka cihazda değiştiyse görülmemiş halin üstüne yazılmaz: açılıştaki hale dayanan
    // değişikliği sunucu reddeder, uyarısı çıkar.
    const degisti = id !== null && !ayniMi(acilis?.[tur][id] ?? null, analiz?.[tur][id] ?? null);
    void analizSatiri(uid, deneme.id, degisti ? acilis : analiz, tur, id, satir);
  }
  const uyari = kacanUyarisi(Object.values(veri.kacanlar), deneme.sonuclar, sinav, alan);

  return (
    <>
      <section className="kutu soru-karti" aria-label="Kaçan sorular">
        <div className="kart-basi">
          <h2>Kaçan sorular</h2>
          <button className="kucuk-dugme" disabled={!dongu.acik} onClick={() => pencereAc('kacanlar', null)}>
            Soru ekle
          </button>
        </div>
        {dongu.neden && <p className="ikaz">Kaçan sorular kapalı. {dongu.neden}</p>}
        {uyari && <p className="ikaz">Dikkat: {uyari}</p>}
        {dongu.acik && kacanlar.length === 0 && (
          <p className="soluk">Yanlış ya da boş bıraktığın soruları ekle; konuların Denemelerim’deki karnede toplanır.</p>
        )}
        <Dersler satirlar={kacanlar}>
          {(id, s) => (
            <button
              className="soru-satiri"
              disabled={!dongu.acik}
              aria-label={`${s.ders}${s.no ? ` ${s.no}. soru` : ''}, ${s.konu}: Düzelt`}
              onClick={() => pencereAc('kacanlar', id)}
            >
              <span className="soru-no">{s.no ?? '–'}</span>
              <span className="gorev-govde">
                {s.konu}
                {s.sebep && <span className="gorev-bilgi">{sebepAdi(s.sebep)}</span>}
                {s.not && <span className="gorev-bilgi">{s.not}</span>}
              </span>
              <span className={s.sonuc === 'bos' ? 'soluk' : 'ikaz'}>{SONUC_ADI[s.sonuc]}</span>
            </button>
          )}
        </Dersler>
      </section>

      <section className="kutu soru-karti" aria-label="Çıkan konular">
        <div className="kart-basi">
          <h2>Çıkan konular</h2>
          <button className="kucuk-dugme" disabled={!dongu.acik} onClick={() => pencereAc('konular', null)}>
            Konu ekle
          </button>
        </div>
        {dongu.acik && cikanlar.length === 0 && (
          <p className="soluk">Hangi konudan kaç doğru, yanlış ve boşun olduğunu yaz; çalıştığın konuların tutup tutmadığı görünür.</p>
        )}
        <Dersler satirlar={cikanlar}>
          {(id, k) => (
            <button
              className="soru-satiri konu"
              disabled={!dongu.acik}
              aria-label={`${k.ders}, ${k.konu}: Düzelt`}
              onClick={() => pencereAc('konular', id)}
            >
              <span>{k.konu}</span>
              <span className="soluk">{sonucYaz(k)}</span>
            </button>
          )}
        </Dersler>
      </section>

      {acik?.tur === 'kacanlar' && (
        <KacanPenceresi
          alan={alan}
          sinav={sinav}
          eski={acik.id ? (acik.analiz?.kacanlar[acik.id] ?? null) : null}
          sonraki={siradaki(veri.kacanlar)}
          dolu={kacanlar.length >= ANALIZ_SINIRI}
          konular={konular}
          kaydet={(s) => satirYaz(acik, 'kacanlar', s)}
          kapat={() => setAcik(null)}
        />
      )}
      {acik?.tur === 'konular' && (
        <KonuPenceresi
          alan={alan}
          sinav={sinav}
          eski={acik.id ? (acik.analiz?.konular[acik.id] ?? null) : null}
          sonraki={siradaki(veri.konular)}
          dolu={cikanlar.length >= ANALIZ_SINIRI}
          digerleri={cikanlar.filter(([id]) => id !== acik.id).map(([, k]) => k)}
          konular={konular}
          kaydet={(k) => satirYaz(acik, 'konular', k)}
          kapat={() => setAcik(null)}
        />
      )}
    </>
  );
}

const siradaki = (m: Record<string, { sira: number }>) => Math.max(-1, ...Object.values(m).map((x) => x.sira)) + 1;

/** `satir` null ise silinir. Öbür satırlara dokunulmaz. */
function analizSatiri<K extends keyof AnalizVerisi>(
  uid: string,
  denemeId: string,
  eski: Analiz | null,
  liste: K,
  id: string | null,
  satir: AnalizVerisi[K][string] | null,
): Promise<boolean> {
  const veri: AnalizVerisi = eski ?? BOS_ANALIZ;
  const { [id ?? '']: _, ...kalan } = veri[liste];
  const yeni = satir ? { ...kalan, [id ?? yeniKimlik()]: satir } : kalan;
  return analizYaz(uid, denemeId, eski, { ...veri, [liste]: yeni });
}

/** Satırlar derse göre kümelenir. */
function Dersler<T extends { ders: string }>({
  satirlar,
  children,
}: {
  satirlar: [string, T][];
  children: (id: string, satir: T) => ReactNode;
}) {
  const dersler = [...new Set(satirlar.map(([, s]) => s.ders))];
  return dersler.map((ders) => (
    <div key={ders} role="group" aria-label={ders}>
      <h3 className="gorev-ad">
        <i className={`nokta-isareti ${dersRengi(ders)}`} />
        {ders}
      </h3>
      <ul className="soru-listesi">
        {satirlar.filter(([, s]) => s.ders === ders).map(([id, s]) => (
          <li key={id}>{children(id, s)}</li>
        ))}
      </ul>
    </div>
  ));
}

const rakam = (s: string) => s.replace(/\D/g, '').slice(0, 3);
const duz = (s: string) => s.replace(/\s+/g, ' ').trim();

/** İki pencerede de ortak: ders, konu, "silinsin mi" ve "yazdıkların silinsin mi" soruları. */
function SatirPenceresi<F extends { ders: string; konu: string }>({
  baslik,
  silBasligi,
  alan,
  sinav,
  ilk,
  yeniMi,
  konular,
  coz,
  sil,
  kapat,
  children,
}: {
  baslik: string;
  /** Silme düğmesi: "Soruyu sil". */
  silBasligi: string;
  alan: Alan;
  sinav: Sinav;
  ilk: F;
  yeniMi: boolean;
  konular: Map<string, KarneKonusu>;
  /** Hatalar; boşsa kaydedilmiştir. */
  coz: (form: F) => string[];
  sil: () => void;
  kapat: () => void;
  children: (form: F, degis: (d: Partial<F>) => void) => ReactNode;
}) {
  const [acilis] = useState(ilk);
  const [form, setForm] = useState(ilk);
  const [hatalar, setHatalar] = useState<string[]>([]);
  const [soru, setSoru] = useState<'sil' | 'vazgec' | null>(null);
  const degis = (d: Partial<F>) => setForm((f) => ({ ...f, ...d }));
  const ortak = (d: { ders?: string; konu?: string }) => degis(d as Partial<F>);
  const vazgec = () => (ayniMi(form, acilis) ? kapat() : setSoru('vazgec'));
  const dersler = analizDersleri(sinav, alan);

  if (soru) {
    return (
      <Pencere
        key={soru}
        baslik={soru === 'sil' ? 'Silinsin mi?' : 'Yazdıkların silinsin mi?'}
        kapat={() => setSoru(null)}
      >
        <p>
          {soru === 'sil'
            ? `${ilk.ders}, "${ilk.konu}" bütün cihazlarından silinir.`
            : 'Henüz kaydetmedin. Çıkarsan yazdıkların kaybolur.'}
        </p>
        <div className="yanyana">
          <button
            className="tehlike"
            onClick={() => {
              if (soru === 'sil') sil();
              kapat();
            }}
          >
            {soru === 'sil' ? 'Evet, sil' : 'Sil ve çık'}
          </button>
          <button onClick={() => setSoru(null)}>{soru === 'sil' ? 'Vazgeç' : 'Yazmaya dön'}</button>
        </div>
      </Pencere>
    );
  }
  return (
    <Pencere key="form" baslik={baslik} kapat={vazgec}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const konu = duz(form.konu);
          const h: string[] = [];
          if (!form.ders) h.push('Dersi seç.');
          if (!konu) h.push('Konuyu yaz.');
          const hepsi = h.length > 0 ? h : coz({ ...form, konu });
          setHatalar(hepsi);
          if (hepsi.length === 0) kapat();
        }}
      >
        <label>
          Ders
          <select value={form.ders} onChange={(e) => ortak({ ders: e.target.value })}>
            <option value="">Seç</option>
            {/* Eski bir kaydın dersi listede yoksa da görünür. */}
            {[...new Set([...dersler, form.ders].filter(Boolean))].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <label>
          Konu
          <input
            value={form.konu}
            maxLength={KONU_ADI_SINIRI}
            list="kayitli-konular"
            autoComplete="off"
            onChange={(e) => ortak({ konu: e.target.value })}
          />
        </label>
        <datalist id="kayitli-konular">
          {konuAdlari(konular.values(), sinav, form.ders).map((ad) => (
            <option key={ad} value={ad} />
          ))}
        </datalist>
        {children(form, degis)}
        {hatalar.length > 0 && (
          <div className="hata" role="alert">
            {hatalar.map((h) => (
              <p key={h}>{h}</p>
            ))}
          </div>
        )}
        <button className="ana-dugme">{yeniMi ? 'Ekle' : 'Kaydet'}</button>
        {!yeniMi && (
          <button type="button" className="tehlike" onClick={() => setSoru('sil')}>
            {silBasligi}
          </button>
        )}
        <button type="button" onClick={vazgec}>
          Vazgeç
        </button>
      </form>
    </Pencere>
  );
}

interface PencereOzelligi<T> {
  alan: Alan;
  sinav: Sinav;
  /** null: yeni satır. */
  eski: T | null;
  sonraki: number;
  dolu: boolean;
  konular: Map<string, KarneKonusu>;
  kaydet: (satir: T | null) => void;
  kapat: () => void;
}

const DOLU = `Bir denemeye en çok ${ANALIZ_SINIRI} satır eklenebilir.`;

function KacanPenceresi({ eski, sonraki, dolu, kaydet, ...ortak }: PencereOzelligi<KacanSoru>) {
  const ilk = {
    ders: eski?.ders ?? '',
    konu: eski?.konu ?? '',
    no: eski?.no ? String(eski.no) : '',
    sonuc: eski?.sonuc ?? ('yanlis' as const),
    sebep: eski?.sebep ?? ('' as const),
    not: eski?.not ?? '',
  };
  return (
    <SatirPenceresi
      {...ortak}
      baslik={eski ? 'Soruyu düzelt' : 'Kaçan soru ekle'}
      silBasligi="Soruyu sil"
      ilk={ilk}
      yeniMi={!eski}
      sil={() => kaydet(null)}
      coz={(f) => {
        const no = f.no === '' ? null : Number(f.no);
        if (no !== null && (no < 1 || no > SORU_SINIRI)) return [`Soru numarası 1 ile ${SORU_SINIRI} arasında olmalı.`];
        if (!eski && dolu) return [DOLU];
        const { ders, konu, sonuc, sebep } = f;
        kaydet({ sira: eski?.sira ?? sonraki, ders, no, konu, sonuc, sebep, not: f.not.trim() });
        return [];
      }}
    >
      {(f, degis) => (
        <>
          <label>
            Soru numarası
            <input
              inputMode="numeric"
              placeholder="boş kalabilir"
              value={f.no}
              onChange={(e) => degis({ no: rakam(e.target.value) })}
            />
          </label>
          <div className="sekmeler" role="group" aria-label="Sonuç">
            {(['yanlis', 'bos'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={f.sonuc === s} onClick={() => degis({ sonuc: s })}>
                {SONUC_ADI[s]}
              </button>
            ))}
          </div>
          <label>
            Sebep
            <select value={f.sebep} onChange={(e) => degis({ sebep: e.target.value as Sebep | '' })}>
              <option value="">Yazmadım</option>
              {SEBEPLER.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.ad}
                </option>
              ))}
            </select>
          </label>
          <label>
            Not
            <input
              value={f.not}
              maxLength={SORU_NOTU_SINIRI}
              placeholder="boş kalabilir"
              onChange={(e) => degis({ not: e.target.value })}
            />
          </label>
        </>
      )}
    </SatirPenceresi>
  );
}

function KonuPenceresi({
  eski,
  sonraki,
  dolu,
  digerleri,
  kaydet,
  ...ortak
}: PencereOzelligi<CikanKonu> & { digerleri: CikanKonu[] }) {
  const yaz = (n: number | undefined) => (n ? String(n) : '');
  return (
    <SatirPenceresi
      {...ortak}
      baslik={eski ? 'Konuyu düzelt' : 'Çıkan konu ekle'}
      silBasligi="Konuyu sil"
      ilk={{ ders: eski?.ders ?? '', konu: eski?.konu ?? '', d: yaz(eski?.d), y: yaz(eski?.y), b: yaz(eski?.b) }}
      yeniMi={!eski}
      sil={() => kaydet(null)}
      coz={(f) => {
        const { ders, konu } = f;
        const [d, y, b] = [Number(f.d), Number(f.y), Number(f.b)];
        if (d + y + b === 0) return ['Bu konudan çıkan soruların sonucunu yaz.'];
        if (d + y + b > SORU_SINIRI) return [`En çok ${SORU_SINIRI} soru yazılabilir.`];
        if (digerleri.some((k) => k.ders === ders && adAnahtari(k.konu) === adAnahtari(konu))) {
          return ['Bu konu listede zaten var.'];
        }
        if (!eski && dolu) return [DOLU];
        kaydet({ sira: eski?.sira ?? sonraki, ders, konu, d, y, b });
        return [];
      }}
    >
      {(f, degis) => (
        <div className="yanyana">
          {([['d', 'Doğru'], ['y', 'Yanlış'], ['b', 'Boş']] as const).map(([alan, ad]) => (
            <label key={alan}>
              {ad}
              <input
                inputMode="numeric"
                placeholder="0"
                value={f[alan]}
                onChange={(e) => degis({ [alan]: rakam(e.target.value) })}
              />
            </label>
          ))}
        </div>
      )}
    </SatirPenceresi>
  );
}
