import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AD_SINIRI,
  NOT_SINIRI,
  SURE_SINIRI,
  TURLER,
  bransMi,
  bugunTarihi,
  celiskiler,
  denemeAnahtari,
  dersSonucu,
  hepsiSirayla,
  net,
  netYaz,
  satirSonucu,
  sinavDersleri,
  sinavi,
  soruSayisi,
  tarihGecerli,
  turAdi,
  type AltDal,
  type Deneme,
  type DenemeDersi,
  type DenemeVerisi,
  type Sonuclar,
} from './deneme';
import type { Alan } from './dersler';
import { Ok } from './Simge';

/** `soru` yoksa sınavdaki sayı geçerlidir. */
interface Satir {
  soru?: string;
  d: string;
  y: string;
}

const BOS: Satir = { d: '', y: '' };
const rakam = (metin: string, uzunluk: number) => metin.replace(/\D/g, '').slice(0, uzunluk);

function satirlaraCevir(sonuclar: Sonuclar): Record<string, Satir> {
  return Object.fromEntries(
    Object.entries(sonuclar).map(([id, s]) => [
      id,
      { soru: String(soruSayisi(s)), d: String(s.d), y: String(s.y) },
    ]),
  );
}

interface Ozellik {
  alan: Alan;
  /** Düzeltilen deneme, formun açıldığı andaki hali. */
  eski: Deneme | null;
  /** Kabul edilmeyen değişikliğin sayıları. */
  ilk: DenemeVerisi | null;
  mevcut: Deneme[];
  kaydet: (veri: DenemeVerisi) => void;
  vazgec: () => void;
  kirliBildir: (sekme: 'denemeler', k: boolean) => void;
}

export function DenemeFormu({ alan, eski, ilk, mevcut, kaydet, vazgec, kirliBildir }: Ozellik) {
  const [form, setForm] = useState(() => {
    const v = ilk ?? eski;
    return {
      tur: v?.tur ?? 'tyt',
      tarih: v?.tarih ?? bugunTarihi(),
      ad: v?.ad ?? '',
      sure: v?.sure ? String(v.sure) : '',
      not: v?.not ?? '',
      satirlar: satirlaraCevir(v?.sonuclar ?? {}),
    };
  });
  const [ilkForm] = useState(form);
  const [hatalar, setHatalar] = useState<string[]>([]);
  const hataKutusu = useRef<HTMLDivElement>(null);
  const gonderildi = useRef(false);

  const kirli = JSON.stringify(form) !== JSON.stringify(ilkForm);
  useEffect(() => {
    kirliBildir('denemeler', kirli);
    return () => kirliBildir('denemeler', false);
  }, [kirli, kirliBildir]);
  useEffect(() => {
    if (hatalar.length > 0) hataKutusu.current?.scrollIntoView({ block: 'center' });
  }, [hatalar]);

  const { tur, satirlar } = form;
  const brans = bransMi(tur);
  const dersler = sinavDersleri(sinavi(tur), alan);

  const soruMetni = (ders: AltDal) => (brans ? satirlar[ders.id]?.soru : undefined) ?? String(ders.soru);
  const coz = (ders: AltDal) => {
    const s = satirlar[ders.id] ?? BOS;
    return satirSonucu(soruMetni(ders), s.d, s.y);
  };
  const sonuclar: Sonuclar = {};
  let dersHatasi = false;
  for (const ders of hepsiSirayla(dersler)) {
    const { sonuc, hata } = coz(ders);
    if (sonuc) sonuclar[ders.id] = sonuc;
    if (hata) dersHatasi = true;
  }
  const uyarilar = celiskiler(sonuclar, dersler);
  // Tür değişince ekrandan kalkan dersler sessizce atılmasın.
  const disarida = hepsiSirayla([...sinavDersleri('tyt', alan), ...sinavDersleri('ayt', alan)]).filter(
    (ders, i, hepsi) =>
      hepsi.findIndex((x) => x.id === ders.id) === i &&
      (satirlar[ders.id]?.d || satirlar[ders.id]?.y) &&
      !hepsiSirayla(dersler).some((x) => x.id === ders.id),
  );

  const yaz = (degisen: Partial<typeof form>) => setForm((f) => ({ ...f, ...degisen }));
  const satirYaz = (id: string, degisen: Partial<Satir>) =>
    setForm((f) => ({ ...f, satirlar: { ...f.satirlar, [id]: { ...(f.satirlar[id] ?? BOS), ...degisen } } }));

  function gonder(e: FormEvent) {
    e.preventDefault();
    if (gonderildi.current) return;
    const ad = form.ad.trim();
    const sure = form.sure === '' ? null : Number(form.sure);
    const veri: DenemeVerisi = { tur, tarih: form.tarih, ad, sure, not: form.not.trim(), sonuclar };
    const h: string[] = [];
    if (!tarihGecerli(form.tarih)) h.push('Tarihi seç.');
    if (!ad) h.push('Denemeye bir ad yaz.');
    if (sure !== null && (sure < 1 || sure > SURE_SINIRI)) h.push(`Süre 1 ile ${SURE_SINIRI} dakika arasında olmalı.`);
    if (dersHatasi) h.push('Kırmızı yazılı dersleri düzelt.');
    else if (Object.keys(sonuclar).length === 0) h.push('En az bir dersin doğru ve yanlışını yaz.');
    // Eşi zaten bulunan bir denemenin sayıları düzeltilebilir; yalnızca yeni bir eş oluşturulamaz.
    const anahtar = denemeAnahtari(veri);
    if ((!eski || denemeAnahtari(eski) !== anahtar) && mevcut.some((m) => m.id !== eski?.id && denemeAnahtari(m) === anahtar)) {
      h.push('Bu deneme zaten var: aynı tür, tarih ve ad. Farklı bir denemeyse adını değiştir.');
    }
    setHatalar(h);
    if (h.length > 0) return;
    gonderildi.current = true;
    if (eski && !ilk && !kirli) vazgec();
    else kaydet(veri);
  }

  const satir = (ders: DenemeDersi | AltDal) => {
    const s = satirlar[ders.id] ?? BOS;
    const { hata } = coz(ders);
    const sonuc = hata ? null : dersSonucu(sonuclar, ders);
    return (
      <div key={ders.id} className="ders-satiri" role="group" aria-label={ders.ad}>
        <p className="ders-ad">
          {ders.ad} {!brans && <span className="soluk">{ders.soru} soru</span>}
        </p>
        <div className="ders-sayilar">
          {brans && (
            <label>
              Soru
              <input
                inputMode="numeric"
                value={soruMetni(ders)}
                onChange={(e) => satirYaz(ders.id, { soru: rakam(e.target.value, 3) })}
              />
            </label>
          )}
          <label>
            Doğru
            <input
              inputMode="numeric"
              value={s.d}
              onChange={(e) => satirYaz(ders.id, { d: rakam(e.target.value, 3) })}
            />
          </label>
          <label>
            Yanlış
            <input
              inputMode="numeric"
              value={s.y}
              onChange={(e) => satirYaz(ders.id, { y: rakam(e.target.value, 3) })}
            />
          </label>
          <p className="ders-sonucu soluk">
            {sonuc && (
              <>
                <span>
                  Boş <b>{sonuc.b}</b>
                </span>
                <span>
                  Net <b>{netYaz(net(sonuc))}</b>
                </span>
              </>
            )}
          </p>
        </div>
        {hata && <p className="hata">{hata}</p>}
      </div>
    );
  };

  return (
    <form className="form deneme-formu" onSubmit={gonder} noValidate>
      <h2>{eski ? 'Denemeyi düzelt' : 'Deneme ekle'}</h2>
      <fieldset>
        <legend>Tür</legend>
        <div className="secenekler iki">
          {TURLER.map((t) => (
            <button key={t} type="button" aria-pressed={tur === t} onClick={() => yaz({ tur: t })}>
              {turAdi(t, alan)}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        Ad
        <input value={form.ad} maxLength={AD_SINIRI} onChange={(e) => yaz({ ad: e.target.value })} />
      </label>
      <div className="yanyana">
        <label>
          Tarih
          <input type="date" value={form.tarih} onChange={(e) => yaz({ tarih: e.target.value })} />
        </label>
        <label>
          Süre (dakika)
          <input
            inputMode="numeric"
            placeholder="boş kalabilir"
            value={form.sure}
            onChange={(e) => yaz({ sure: rakam(e.target.value, 4) })}
          />
        </label>
      </div>

      <p className="soluk">Girmediğin dersi boş bırak; 0 sayılmaz. Boşu ve neti uygulama hesaplar.</p>
      {dersler.map((ders) => (
        <section key={ders.id} className="kutu">
          {satir(ders)}
          {ders.altlar.length > 0 && (
            <details open={ders.altlar.some((a) => ilkForm.satirlar[a.id])}>
              <summary>
                Alt dallar (istersen)
                <Ok />
              </summary>
              {ders.altlar.map(satir)}
            </details>
          )}
        </section>
      ))}

      {disarida.length > 0 && (
        <div className="kutu uyari" role="status">
          <p>
            {turAdi(tur, alan)} denemesinde şu dersler yok, yazdığın sayıları kaydedilmez:{' '}
            {disarida.map((x) => x.ad).join(', ')}.
          </p>
        </div>
      )}
      {uyarilar.length > 0 && (
        <div className="kutu uyari" role="status">
          <p>Sayılar birbirini tutmuyor. Yine de kaydedebilirsin.</p>
          {uyarilar.map((u) => (
            <p key={u} className="soluk">
              {u}
            </p>
          ))}
        </div>
      )}

      <label>
        Not
        <textarea
          rows={3}
          maxLength={NOT_SINIRI}
          placeholder="boş kalabilir"
          value={form.not}
          onChange={(e) => yaz({ not: e.target.value })}
        />
      </label>

      {hatalar.length > 0 && (
        <div ref={hataKutusu} className="hata" role="alert">
          {hatalar.map((h) => (
            <p key={h}>{h}</p>
          ))}
        </div>
      )}
      <button className="ana-dugme">Kaydet</button>
      <button type="button" onClick={vazgec}>
        Vazgeç
      </button>
    </form>
  );
}
