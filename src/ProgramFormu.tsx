import { useEffect, useMemo, useRef, useState } from 'react';
import type { Gorunum } from './gezinme';
import { useCevrimici, useEksikOlabilir, type ProgramDurumu } from './kancalar';
import { dkYaz, gunFarki, gunYaz, haftaKimligi, haftaYaz } from './program';
import { degisiklikHesapla, type Degisiklik } from './programDegisikligi';
import { planUyarilari, tempoHaftalari } from './tempo';
import { yaziyiCoz, type ProgramYazisi, type YaziHatasi } from './programYazisi';
import { yeniKimlik } from './yazma';

interface Ozellik {
  bugun: string;
  acilis: Extract<Gorunum, { sekme: 'program' }>;
  program: ProgramDurumu;
  /** null: değişen bir şey yok. */
  kaydet: (d: Degisiklik | null, metin: string, temel: string | null) => void;
  vazgec: () => void;
  kirliBildir: (sekme: 'program', k: boolean) => void;
}

/** Haftanın programı tek yazı kutusunda; kaydetmeden önce özet gösterilir. */
export function ProgramFormu({ bugun, acilis, program, kaydet, vazgec, kirliBildir }: Ozellik) {
  const [metin, setMetin] = useState(acilis.metin);
  const [hatalar, setHatalar] = useState<YaziHatasi[]>([]);
  const [yazi, setYazi] = useState<ProgramYazisi | null>(null);
  const hataKutusu = useRef<HTMLDivElement>(null);
  const gonderildi = useRef(false);

  const kirli = metin !== acilis.metin;
  useEffect(() => {
    kirliBildir('program', kirli);
    return () => kirliBildir('program', false);
  }, [kirli, kirliBildir]);
  useEffect(() => {
    if (hatalar.length > 0) hataKutusu.current?.scrollIntoView({ block: 'center' });
  }, [hatalar]);
  useEffect(() => {
    if (yazi) window.scrollTo(0, 0);
  }, [yazi]);

  const haftalar = program.haftalar ?? [];
  const kutudaki = haftalar.find((h) => h.id === acilis.hafta) ?? null;
  const hedefId = yazi?.hafta ? haftaKimligi(yazi.hafta) : acilis.hafta;
  const hedef = haftalar.find((h) => h.id === hedefId) ?? null;
  const { izle } = program;
  useEffect(() => {
    if (yazi && hedef) izle(hedef.id);
  }, [yazi, hedef, izle]);
  const icerik = hedef && program.icerik(hedef);

  // Yazı başka bir haftaya aitse kutunun açıldığı yazıyla karşılaştırılmaz. Hafta o arada başka cihazda
  // silindiyse de karşılaştırılmaz: yazının tamamı yeni hafta olur.
  const temelMetni = hedef && hedefId === acilis.hafta ? acilis.temel : null;
  const temel = useMemo(() => {
    const s = temelMetni === null ? null : yaziyiCoz(temelMetni, null);
    return s && 'yazi' in s ? s.yazi : null;
  }, [temelMetni]);

  if (yazi && (yazi.hafta || hedef)) {
    const d =
      hedef && !icerik
        ? null
        : degisiklikHesapla({
            yazi,
            temel,
            hafta: hedef,
            gorevler: icerik?.gorevler ?? [],
            konular: icerik?.konular ?? [],
            kimlikUret: yeniKimlik,
          });
    return (
      <>
        <h2>Program böyle kaydedilsin mi?</h2>
        {d ? <OzetKutusu d={d} baskaHafta={hedef !== null && hedef.id !== acilis.hafta} program={program} /> : null}
        {d && <PlanUyarisi d={d} program={program} bugun={bugun} />}
        <button
          className="ana-dugme"
          disabled={!d}
          onClick={() => {
            if (!d || gonderildi.current) return;
            gonderildi.current = true;
            kaydet(d.degisti ? d : null, metin, temelMetni);
          }}
        >
          Kaydet
        </button>
        <button onClick={() => setYazi(null)}>Yazıya dön</button>
      </>
    );
  }

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        const s = yaziyiCoz(metin, kutudaki);
        setHatalar('hatalar' in s ? s.hatalar : []);
        if ('yazi' in s) setYazi(s.yazi);
      }}
    >
      <h2>Programı düzenle</h2>
      <p className="soluk">
        İstediğin satırı değiştir. Yeni hafta için yazının tamamını silip yenisini yapıştır; eski hafta silinmez. Yalnızca
        bir günü yapıştırırsan (HAFTA satırı olmadan) öbür günler olduğu gibi kalır.
      </p>
      {hatalar.length > 0 && (
        <div ref={hataKutusu} className="kutu uyari" role="alert">
          <h2>Yazıda hata var, hiçbir şey değişmedi</h2>
          {hatalar.slice(0, 10).map((h) => (
            <div key={`${h.no}-${h.neden}`} className="yazi-hatasi">
              {h.no > 0 && (
                <p>
                  <b>{h.no}. satır:</b> <span className="soluk">{h.satir}</span>
                </p>
              )}
              <p className="hata">{h.neden}</p>
            </div>
          ))}
          {hatalar.length > 10 && <p className="soluk">{hatalar.length - 10} hata daha var.</p>}
        </div>
      )}
      <label>
        Program yazısı
        <textarea
          className="program-yazisi"
          rows={18}
          value={metin}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={'HAFTA: 02.01.2027 - 09.01.2027\n\nGÜN: 02.01.2027 Cumartesi | en az 2 saat\n1 | Ders | Görev | 45 dk | 25 soru | Hedef | Ev'}
          onChange={(e) => setMetin(e.target.value)}
        />
      </label>
      <button className="ana-dugme">Özeti göster</button>
      <button type="button" onClick={vazgec}>
        Vazgeç
      </button>
    </form>
  );
}

function OzetKutusu({ d, baskaHafta, program }: { d: Degisiklik; baskaHafta: boolean; program: ProgramDurumu }) {
  const o = d.ozet;
  const cakisanHaftalar = d.eski
    ? []
    : (program.haftalar ?? []).filter((h) => {
        const bas = h.baslangic > d.yeni.baslangic ? h.baslangic : d.yeni.baslangic;
        const bit = h.bitis < d.yeni.bitis ? h.bitis : d.yeni.bitis;
        return gunFarki(bas, bit) >= 1;
      });
  return (
    <div className="kutu ozet" role="status">
      <h3>{haftaYaz(d.yeni)}</h3>
      <p>
        <b>{o.gun}</b> gün, <b>{o.gorev}</b> görev, <b>{dkYaz(o.dakika)}</b>, <b>{o.soru}</b> soru
      </p>
      {!d.eski && <p className="bilgi">Yeni hafta açılacak. Öbür haftalar olduğu gibi kalır.</p>}
      {baskaHafta && <p className="ikaz">Bu hafta zaten var; onun programı değişecek.</p>}
      {cakisanHaftalar.length > 0 && (
        <p className="ikaz">
          Dikkat: bu tarihler {cakisanHaftalar.map(haftaYaz).join(', ')} haftasıyla iç içe. Ortak günlerde yalnızca bir
          haftanın görevleri görünür.
        </p>
      )}
      {d.eski && !d.degisti && <p>Değişen bir şey yok.</p>}
      {o.cikanGunler.length > 0 && (
        <p className="ikaz">Dikkat: şu günler yazıda yok, programdan çıkacak: {o.cikanGunler.map(gunYaz).join(', ')}.</p>
      )}
      {d.eski && <Adlar baslik="Eklenecek" adlar={o.eklenen} />}
      <Adlar baslik="Değişecek" adlar={o.degisen} />
      <Adlar baslik="Silinecek" adlar={o.silinen} sinif="hata" />
      <Adlar baslik="Silinecek konu hedefi" adlar={o.silinenKonular} sinif="hata" />
      <Adlar baslik="Çalıştığın için Ekstra olarak kalacak" adlar={o.ekstraKalan} sinif="ikaz" />
      {o.cakisan.length > 0 && (
        <p className="ikaz">
          Dikkat: şunlar sen yazarken başka bir cihazda da değişmiş, kaydedersen senin yazdığın geçerli olur:{' '}
          {o.cakisan.join(', ')}.
        </p>
      )}
    </div>
  );
}

/** Gerçekçi plan uyarısı. Geçmiş haftalar özet açılınca okunur; kaydetmek onları beklemez. */
function PlanUyarisi({ d, program, bugun }: { d: Degisiklik; program: ProgramDurumu; bugun: string }) {
  const { izle, icerik } = program;
  const haftalar = tempoHaftalari(program.haftalar ?? [], d.kimlik, bugun);
  const kimlikler = haftalar.map((h) => h.id).join(' ');
  useEffect(() => kimlikler.split(' ').forEach((id) => id && izle(id)), [kimlikler, izle]);

  const haller = haftalar.map(icerik);
  const acildi = haller.every((i) => i !== null);
  const eksik = useEksikOlabilir(acildi && haller.some((i) => i!.onbellekten), useCevrimici());
  const sonuc = acildi ? planUyarilari(d.yeni, haller.flatMap((i) => i ?? []), bugun) : null;
  if (!sonuc) return null;
  return (
    <div className="plan-uyarisi" role="status">
      {sonuc.uyarilar.map((u) => (
        <p key={u} className="ikaz">
          {u}
        </p>
      ))}
      {eksik && <p className="soluk">İnternete ulaşılamıyor: eski haftaların sayıları eksik olabilir.</p>}
      {!sonuc.yeterli && sonuc.uyarilar.length === 0 && (
        <p className="soluk">Gerçek temponla karşılaştırma, iki haftalık kayıt birikince burada çıkar.</p>
      )}
    </div>
  );
}

function Adlar({ baslik, adlar, sinif }: { baslik: string; adlar: string[]; sinif?: string }) {
  if (adlar.length === 0) return null;
  return (
    <p className={sinif}>
      {baslik} ({adlar.length}): <span className="soluk">{adlar.join(', ')}</span>
    </p>
  );
}
