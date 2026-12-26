import type { Alan } from './dersler';
import {
  AD_SINIRI,
  NOT_SINIRI,
  SORU_SINIRI,
  SURE_SINIRI,
  bransMi,
  celiskiler,
  denemeAnahtari,
  hepsiSirayla,
  sinavAdi,
  sinavDersleri,
  sinavi,
  tarihGecerli,
  type DenemeTuru,
  type DenemeVerisi,
  type Sonuclar,
} from './deneme';

/** Yapıştırılan metindeki bir deneme. `nedenler` doluysa kaydedilmez. */
export interface AktarSatiri {
  baslik: string;
  tarih: string;
  nedenler: string[];
  uyarilar: string[];
  veri: DenemeVerisi | null;
}

export type AktarSonucu = { hata: string } | { satirlar: AktarSatiri[] };

const sade = (s: string): string => s.toLocaleLowerCase('tr').replace(/[\s\-_.]+/g, '');

const TUR_ADLARI: Record<string, DenemeTuru> = {
  tyt: 'tyt',
  ayt: 'ayt',
  ydt: 'ayt',
  tytbranş: 'tyt-brans',
  tytbrans: 'tyt-brans',
  aytbranş: 'ayt-brans',
  aytbrans: 'ayt-brans',
  ydtbranş: 'ayt-brans',
  ydtbrans: 'ayt-brans',
};

const ALANLAR = ['tarih', 'ad', 'sinav', 'sure', 'not', 'dersler', 'alt'];

const nesneMi = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Metnin başında ya da sonunda açıklama kalmış olabilir; yalnızca süslü ayraçların arasına bakılır. */
function jsonOku(metin: string): unknown {
  const bas = metin.search(/[{[]/);
  const son = Math.max(metin.lastIndexOf('}'), metin.lastIndexOf(']'));
  if (bas < 0 || son < bas) return undefined;
  const govde = metin.slice(bas, son + 1);
  for (const aday of [govde, govde.replace(/[“”„]/g, '"')]) {
    try {
      return JSON.parse(aday);
    } catch {
      // Bir sonraki aday denenir.
    }
  }
  return undefined;
}

export function metniCoz(metin: string, alan: Alan): AktarSonucu {
  if (!metin.trim()) return { hata: 'Önce metni yapıştır.' };
  const kok = jsonOku(metin);
  if (kok === undefined) {
    return { hata: 'Metin okunamadı. Başından ya da sonundan bir parça eksik kalmış olabilir; tamamını yeniden kopyala.' };
  }
  const liste = Array.isArray(kok) ? kok : nesneMi(kok) ? kok.denemeler : undefined;
  if (!Array.isArray(liste)) return { hata: 'Metinde "denemeler" listesi bulunamadı.' };
  if (liste.length === 0) return { hata: 'Metindeki deneme listesi boş.' };
  return { satirlar: liste.map((ham, i) => satirCoz(ham, i, alan)) };
}

function satirCoz(ham: unknown, sira: number, alan: Alan): AktarSatiri {
  const satir: AktarSatiri = { baslik: `${sira + 1}. deneme`, tarih: '', nedenler: [], uyarilar: [], veri: null };
  if (!nesneMi(ham)) {
    satir.nedenler.push('Bu satır bir deneme değil.');
    return satir;
  }
  const hata = (n: string) => satir.nedenler.push(n);
  for (const k of Object.keys(ham)) {
    if (!ALANLAR.includes(k)) satir.uyarilar.push(`"${k}" tanınmadı, kaydedilmeyecek.`);
  }

  const ad = typeof ham.ad === 'string' ? ham.ad.trim() : '';
  if (ad) satir.baslik = ad.slice(0, AD_SINIRI);
  if (!ad) hata('Adı yok.');
  else if (ad.length > AD_SINIRI) hata(`Adı ${AD_SINIRI} harften uzun.`);

  const tarih = typeof ham.tarih === 'string' ? ham.tarih.trim() : '';
  if (tarihGecerli(tarih)) satir.tarih = tarih;
  else hata('Tarihi yok ya da hatalı. Doğru biçim: 2026-01-10');

  let sure: number | null = null;
  if (ham.sure !== undefined && ham.sure !== null) {
    if (Number.isInteger(ham.sure) && (ham.sure as number) >= 1 && (ham.sure as number) <= SURE_SINIRI) {
      sure = ham.sure as number;
    } else hata('Süresi dakika olarak yazılmış bir sayı olmalı.');
  }

  let not = '';
  if (ham.not !== undefined && ham.not !== null) {
    if (typeof ham.not === 'string' && ham.not.length <= NOT_SINIRI) not = ham.not.trim();
    else hata(`Notu bir yazı olmalı ve ${NOT_SINIRI} harfi geçmemeli.`);
  }

  const tur = typeof ham.sinav === 'string' ? TUR_ADLARI[sade(ham.sinav)] : undefined;
  if (!tur) {
    hata('Sınav türü TYT, AYT, TYT Branş ya da AYT Branş olmalı.');
    return satir;
  }

  const sonuclar = sonuclariCoz(ham, tur, alan, hata);
  if (satir.nedenler.length === 0 && Object.keys(sonuclar).length === 0) hata('Kaydedilecek ders sonucu yok.');
  if (satir.nedenler.length > 0) return satir;
  satir.uyarilar.push(...celiskiler(sonuclar, sinavDersleri(sinavi(tur), alan)));
  satir.veri = { tur, tarih, ad, sure, not, sonuclar };
  return satir;
}

function sonuclariCoz(
  ham: Record<string, unknown>,
  tur: DenemeTuru,
  alan: Alan,
  hata: (n: string) => void,
): Sonuclar {
  const dersler = hepsiSirayla(sinavDersleri(sinavi(tur), alan));
  const sonuclar: Sonuclar = {};
  for (const bolum of ['dersler', 'alt'] as const) {
    const kutu = ham[bolum];
    if (kutu === undefined || kutu === null) continue;
    if (!nesneMi(kutu)) {
      hata(`"${bolum}" bölümü okunamadı.`);
      continue;
    }
    for (const [ad, sayilar] of Object.entries(kutu)) {
      const ders = dersler.find((d) => sade(d.ad) === sade(ad));
      if (!ders) {
        hata(`${sinavAdi(sinavi(tur), alan)} denemesinde "${ad}" diye bir ders yok.`);
        continue;
      }
      if (
        !Array.isArray(sayilar) ||
        sayilar.length !== 3 ||
        !sayilar.every((n) => Number.isInteger(n) && n >= 0 && n <= SORU_SINIRI)
      ) {
        hata(`${ders.ad}: doğru, yanlış, boş diye üç sayı olmalı.`);
        continue;
      }
      const [d, y, b] = sayilar as [number, number, number];
      const toplam = d + y + b;
      if (!bransMi(tur) && toplam !== ders.soru) {
        hata(`${ders.ad}: toplam ${toplam}, olması gereken ${ders.soru}.`);
        continue;
      }
      if (toplam === 0 || toplam > SORU_SINIRI) {
        hata(`${ders.ad}: soru sayısı ${toplam} olamaz.`);
        continue;
      }
      if (sonuclar[ders.id]) {
        hata(`${ders.ad} iki kez yazılmış.`);
        continue;
      }
      sonuclar[ders.id] = { d, y, b };
    }
  }
  return sonuclar;
}

export type SatirDurumu = 'yeni' | 'var' | 'hatali';

/** Var olan denemelere ve metnin içindeki tekrarlara göre hangi satırın kaydedileceği. */
export function durumlar(satirlar: AktarSatiri[], mevcut: DenemeVerisi[]): SatirDurumu[] {
  const gorulen = new Set(mevcut.map(denemeAnahtari));
  return satirlar.map((s) => {
    if (!s.veri) return 'hatali';
    const a = denemeAnahtari(s.veri);
    if (gorulen.has(a)) return 'var';
    gorulen.add(a);
    return 'yeni';
  });
}
