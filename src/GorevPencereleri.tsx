import { useState } from 'react';
import { bugunTarihi } from './deneme';
import { bolumler, dersAdi, type Alan } from './dersler';
import { soruYaz } from './oturumlar';
import { Pencere } from './Pencere';
import {
  DAKIKA_SINIRI,
  GOREV_ADI_SINIRI,
  SORU_SINIRI,
  elleDuzelt,
  emekGunu,
  gunYaz,
  isaretSuresi,
  sifirlandi,
  type Gorev,
} from './program';
import { ekstraEkle, emegiDuzelt } from './programlar';
import { sureYaz, type Oturum } from './sure';

const rakam = (metin: string) => metin.replace(/\D/g, '').slice(0, 4);

/** Göreve bağlı kronometre durunca açılır. Yazılan sayı kronometre kaydında durur, önceki çalışmaların üstüne eklenir. */
export function SoruPenceresi({
  uid,
  oturum,
  gorevAdi,
  kapat,
}: {
  uid: string;
  oturum: Oturum;
  gorevAdi: string | null;
  kapat: () => void;
}) {
  const [soru, setSoru] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  return (
    <Pencere baslik="Kaç soru çözdün?" kapat={kapat}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(soru);
          if (n > SORU_SINIRI) return setHata(`En çok ${SORU_SINIRI} yazılabilir.`);
          if (n > 0) soruYaz(uid, oturum, n);
          kapat();
        }}
      >
        <p>
          {gorevAdi ?? dersAdi(oturum.dersId)}
          <br />
          <span className="soluk">{sureYaz(oturum.bitis! - oturum.baslangic)} göreve eklendi.</span>
        </p>
        <label>
          Bu çalışmada çözülen soru
          <input inputMode="numeric" value={soru} placeholder="0" onChange={(e) => setSoru(rakam(e.target.value))} />
        </label>
        {hata && (
          <p className="hata" role="alert">
            {hata}
          </p>
        )}
        <button className="ana-dugme">Kaydet</button>
        <button type="button" onClick={kapat}>
          Soru çözmedim
        </button>
      </form>
    </Pencere>
  );
}

/** Görevin üç noktası: dakika ve soru düzeltilir, yapılmayan iş yarına taşınır. */
export function EmekPenceresi({
  uid,
  gorev: g,
  tasi,
  baslat,
  kapat,
}: {
  uid: string;
  gorev: Gorev;
  /** null: taşınamaz. */
  tasi: (() => void) | null;
  /** Biten işe yeniden çalışmak için. null: başlatılamaz. */
  baslat: (() => void) | null;
  kapat: () => void;
}) {
  // Süresi işaretten gelen işte kutu boş durur: boş bırakmak tahmini dakikayı, 0 yazmak hiç çalışılmadığını söyler.
  const isaretten = isaretSuresi(g);
  const [acilis] = useState({ dk: g.gercek, yazi: isaretten > 0 ? '' : String(g.gercek), soru: g.cozulen });
  const [dk, setDk] = useState(acilis.yazi);
  const [soru, setSoru] = useState(String(g.cozulen));
  const gun = emekGunu(g, bugunTarihi());
  const [hata, setHata] = useState<string | null>(null);
  const kirli = dk !== acilis.yazi || soru !== String(acilis.soru);
  const yap = (is: () => void) => () => {
    is();
    kapat();
  };
  return (
    <Pencere baslik="Dakika ve soruyu düzelt" kapat={kapat}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          // Pencere açıkken başka cihazda çalışılmış olabilir: kullanıcının yaptığı fark son halin üstüne eklenir.
          const yeniDk = Math.max(0, g.gercek + Number(dk) - acilis.dk);
          const yeniSoru = Math.max(0, g.cozulen + Number(soru) - acilis.soru);
          if (yeniSoru > SORU_SINIRI) return setHata(`Soru en çok ${SORU_SINIRI} olabilir.`);
          const sifir = yeniDk === 0 && (dk === acilis.yazi ? sifirlandi(g) : dk !== '');
          if (yeniDk !== g.gercek || yeniSoru !== g.cozulen || sifir !== sifirlandi(g)) {
            emegiDuzelt(uid, g, elleDuzelt(g, yeniDk, yeniSoru, gun, sifir), yeniDk, yeniSoru);
          }
          kapat();
        }}
      >
        <p>
          {g.ad}
          <br />
          <span className="soluk">{g.ders}</span>
        </p>
        <div className="yanyana">
          <label>
            Çalışılan dakika
            <input inputMode="numeric" value={dk} onChange={(e) => setDk(rakam(e.target.value))} />
          </label>
          <label>
            Çözülen soru
            <input inputMode="numeric" value={soru} onChange={(e) => setSoru(rakam(e.target.value))} />
          </label>
        </div>
        <p className="soluk">
          {isaretten > 0 && `Dakikayı boş bırakırsan, işaretlediğin için tahmini ${isaretten} dk sayılır. `}
          Toplamı yaz. Eklediğin {gunYaz(gun)} gününe yazılır. Kronometreyle yeniden çalışırsan bunun üstüne eklenir.
        </p>
        {hata && (
          <p className="hata" role="alert">
            {hata}
          </p>
        )}
        <button className="ana-dugme">Kaydet</button>
        {tasi && (
          <button type="button" disabled={kirli} onClick={yap(tasi)}>
            Yarına taşı
          </button>
        )}
        {baslat && (
          <button type="button" disabled={kirli} onClick={yap(baslat)}>
            Yeniden başlat
          </button>
        )}
        {kirli && (tasi || baslat) && <p className="soluk">Önce yazdığını kaydet.</p>}
        <button type="button" onClick={kapat}>
          Vazgeç
        </button>
      </form>
    </Pencere>
  );
}

/** Programda olmayan iş. */
export function EkstraPenceresi({
  uid,
  alan,
  hafta,
  gun,
  sira,
  kapat,
}: {
  uid: string;
  alan: Alan;
  /** Kimliği. */
  hafta: string;
  gun: string;
  sira: number;
  kapat: () => void;
}) {
  const [ad, setAd] = useState('');
  const [ders, setDers] = useState('');
  const [tahmini, setTahmini] = useState('');
  const [hatalar, setHatalar] = useState<string[]>([]);
  return (
    <Pencere baslik="Ekstra iş ekle" kapat={kapat}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          // "|" program yazısında sütun ayırır; adın içinde kalırsa yazı bozulur.
          const temizAd = ad.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
          const dk = tahmini === '' ? null : Number(tahmini);
          const h: string[] = [];
          if (!temizAd) h.push('İşin adını yaz.');
          if (!ders) h.push('Dersi seç.');
          if (dk !== null && (dk < 1 || dk > DAKIKA_SINIRI)) h.push(`Dakika 1 ile ${DAKIKA_SINIRI} arasında olmalı.`);
          setHatalar(h);
          if (h.length > 0) return;
          ekstraEkle(uid, { hafta, gun, sira, ders, ad: temizAd, tahmini: dk });
          kapat();
        }}
      >
        <p className="soluk">{gunYaz(gun)} gününe eklenir.</p>
        <label>
          Yapacağın iş
          <input value={ad} maxLength={GOREV_ADI_SINIRI} onChange={(e) => setAd(e.target.value)} />
        </label>
        <label>
          Ders
          <select value={ders} onChange={(e) => setDers(e.target.value)}>
            <option value="">Seç</option>
            {bolumler(alan).map((b) => (
              <optgroup key={b.ad} label={b.ad}>
                {b.dersler.map((d) => (
                  <option key={d.id}>{dersAdi(d.id)}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          Tahmini dakika
          <input
            inputMode="numeric"
            placeholder="boş kalabilir"
            value={tahmini}
            onChange={(e) => setTahmini(rakam(e.target.value))}
          />
        </label>
        {hatalar.length > 0 && (
          <div className="hata" role="alert">
            {hatalar.map((h) => (
              <p key={h}>{h}</p>
            ))}
          </div>
        )}
        <button className="ana-dugme">Ekle</button>
        <button type="button" onClick={kapat}>
          Vazgeç
        </button>
      </form>
    </Pencere>
  );
}
