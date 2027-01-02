import {
  ANALIZ_SINIRI,
  KONU_ADI_SINIRI,
  SEBEPLER,
  SORU_NOTU_SINIRI,
  analizDersi,
  analizDersleri,
  ayniMi,
  type Analiz,
  type CikanKonu,
  type KacanSoru,
  type Sebep,
  type SoruSonucu,
} from './analiz';
import type { Alan } from './dersler';
import {
  AD_SINIRI,
  NOT_SINIRI,
  SORU_SINIRI,
  SURE_SINIRI,
  adAnahtari,
  bransMi,
  celiskiler,
  denemeAnahtari,
  hepsiSirayla,
  sinavAdi,
  sinavDersleri,
  sinavi,
  tarihGecerli,
  type Deneme,
  type DenemeTuru,
  type DenemeVerisi,
  type Sinav,
  type Sonuclar,
} from './deneme';

/** Metindeki kaçan sorular ve çıkan konular, yazıldıkları sırayla. null: metinde yok. */
export interface AnalizListeleri {
  kacanlar: KacanSoru[] | null;
  konular: CikanKonu[] | null;
}

/** Yapıştırılan metindeki bir deneme. `nedenler` doluysa kaydedilmez. */
export interface AktarSatiri {
  baslik: string;
  tarih: string;
  nedenler: string[];
  uyarilar: string[];
  veri: DenemeVerisi | null;
  analiz: AnalizListeleri;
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

const ALANLAR = ['tarih', 'ad', 'sinav', 'sure', 'not', 'dersler', 'alt', 'kacanlar', 'konular'];
const KACAN_ALANLARI = ['ders', 'no', 'konu', 'sonuc', 'sebep', 'not'];
const KONU_ALANLARI = ['ders', 'konu', 'sorular'];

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
  const satir: AktarSatiri = {
    ...{ baslik: `${sira + 1}. deneme`, tarih: '', nedenler: [], uyarilar: [], veri: null },
    analiz: { kacanlar: null, konular: null },
  };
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
  satir.analiz = analiziCoz(ham, tur, alan, hata, (u) => satir.uyarilar.push(u));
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

/** Türkçe harfsiz ve noktalamasız da yazılmış olabilir. */
const harfler = (s: string): string =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (h) => 'cgiosu'['çğıöşü'.indexOf(h)]!)
    .replace(/[^a-z]/g, '');
const SONUC_OKUMA: Record<string, SoruSonucu> = { yanlis: 'yanlis', bos: 'bos' };
const SEBEP_OKUMA: Record<string, Sebep> = Object.fromEntries(SEBEPLER.map((s) => [harfler(s.ad), s.id]));

function analiziCoz(
  ham: Record<string, unknown>,
  tur: DenemeTuru,
  alan: Alan,
  hata: (n: string) => void,
  uyari: (n: string) => void,
): AnalizListeleri {
  const sinav = sinavi(tur);
  const taninmayan = new Set<string>();
  /** Listenin her satırında ortak olan ders ve konu; hatalı satır null olur. */
  const coz = <T>(
    alanAdi: 'kacanlar' | 'konular',
    baslik: string,
    taninan: string[],
    gerisi: (s: Record<string, unknown>, ortak: { sira: number; ders: string; konu: string }, hatali: (n: string) => null) => T | null,
  ): T[] | null => {
    const liste = ham[alanAdi];
    if (liste === undefined || liste === null) return null;
    if (!Array.isArray(liste)) {
      hata(`"${alanAdi}" bölümü okunamadı.`);
      return null;
    }
    if (liste.length > ANALIZ_SINIRI) hata(`${baslik}: en çok ${ANALIZ_SINIRI} satır olabilir.`);
    const satirlar = liste.flatMap((s: unknown, i) => {
      const hatali = (n: string) => {
        hata(`${baslik}, ${i + 1}. satır: ${n}`);
        return null;
      };
      const oku = (): T | null => {
        if (!nesneMi(s)) return hatali('okunamadı.');
        for (const k of Object.keys(s)) if (!taninan.includes(k)) taninmayan.add(k);
        const ders = typeof s.ders === 'string' ? analizDersi(s.ders, sinav, alan) : null;
        if (!ders) return hatali(`${sinavAdi(sinav, alan)} denemesinde "${String(s.ders ?? '')}" diye bir ders yok.`);
        const konu = typeof s.konu === 'string' ? s.konu.trim().replace(/\s+/g, ' ') : '';
        if (!konu) return hatali('konusu yok.');
        if (konu.length > KONU_ADI_SINIRI) return hatali(`konusu ${KONU_ADI_SINIRI} harften uzun.`);
        return gerisi(s, { sira: i, ders, konu }, hatali);
      };
      const sonuc = oku();
      return sonuc ? [sonuc] : [];
    });
    return satirlar.length > 0 ? satirlar : null;
  };

  const kacanlar = coz<KacanSoru>('kacanlar', 'Kaçan sorular', KACAN_ALANLARI, (s, ortak, hatali) => {
    const no = s.no ?? null;
    if (no !== null && !(Number.isInteger(no) && (no as number) >= 1 && (no as number) <= SORU_SINIRI)) {
      return hatali('soru numarası bir sayı olmalı.');
    }
    const sonuc = typeof s.sonuc === 'string' ? SONUC_OKUMA[harfler(s.sonuc)] : undefined;
    if (!sonuc) return hatali('sonucu "yanlış" ya da "boş" olmalı.');
    const hamSebep = s.sebep ?? '';
    const sebep = typeof hamSebep !== 'string' ? undefined : hamSebep.trim() === '' ? '' : SEBEP_OKUMA[harfler(hamSebep)];
    if (sebep === undefined) return hatali(`sebebi şunlardan biri olmalı: ${SEBEPLER.map((x) => x.ad).join(', ')}.`);
    const not = s.not ?? '';
    if (typeof not !== 'string' || not.length > SORU_NOTU_SINIRI) {
      return hatali(`notu bir yazı olmalı ve ${SORU_NOTU_SINIRI} harfi geçmemeli.`);
    }
    return { ...ortak, no: no as number | null, sonuc, sebep, not: not.trim() };
  });

  const gorulen = new Set<string>();
  const konular = coz<CikanKonu>('konular', 'Çıkan konular', KONU_ALANLARI, (s, ortak, hatali) => {
    const sayilar = s.sorular;
    if (
      !Array.isArray(sayilar) ||
      sayilar.length !== 3 ||
      !sayilar.every((n) => Number.isInteger(n) && n >= 0 && n <= SORU_SINIRI) ||
      sayilar.every((n) => n === 0)
    ) {
      return hatali('doğru, yanlış, boş diye üç sayı olmalı.');
    }
    const anahtar = `${ortak.ders}|${adAnahtari(ortak.konu)}`;
    if (gorulen.has(anahtar)) return hatali(`"${ortak.konu}" iki kez yazılmış.`);
    gorulen.add(anahtar);
    const [d, y, b] = sayilar as [number, number, number];
    return { ...ortak, d, y, b };
  });
  for (const k of taninmayan) uyari(`"${k}" tanınmadı, kaydedilmeyecek.`);
  return { kacanlar, konular };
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

/** `ekle`: denemede bu bilgi yok. `sor`: başkası var, kullanıcı "Değiştir" demeden dokunulmaz. */
export type EkDurumu = 'ekle' | 'ayni' | 'sor';

/** Zaten var olan denemeye metinden gelen bilgiler. */
export interface Ek {
  deneme: Deneme;
  kacanlar: EkDurumu | null;
  konular: EkDurumu | null;
}

const sirasiz = <T extends { sira: number }>(liste: T[]) =>
  [...liste].sort((a, b) => a.sira - b.sira).map(({ sira: _, ...gerisi }) => gerisi);

function ekDurumu<T extends { sira: number }>(yeni: T[] | null, eski: Record<string, T> | undefined): EkDurumu | null {
  if (!yeni) return null;
  const varOlan = Object.values(eski ?? {});
  if (varOlan.length === 0) return 'ekle';
  return ayniMi(sirasiz(yeni), sirasiz(varOlan)) ? 'ayni' : 'sor';
}

/** Her satır için; eklenecek bir şey yoksa null. Aynı denemeye iki satır birden eklenmez. */
export function ekler(satirlar: AktarSatiri[], mevcut: Deneme[], analizler: Analiz[]): (Ek | null)[] {
  const gorulen = new Set<string>();
  return satirlar.map((s) => {
    if (!s.veri || (!s.analiz.kacanlar && !s.analiz.konular)) return null;
    const adaylar = mevcut.filter((d) => denemeAnahtari(d) === denemeAnahtari(s.veri!));
    // "Aynısı var" diye görünen iki denemeden, sayıları tutan.
    const deneme = adaylar.find((d) => ayniMi(d.sonuclar, s.veri!.sonuclar)) ?? adaylar[0];
    if (!deneme || gorulen.has(denemeAnahtari(deneme))) return null;
    gorulen.add(denemeAnahtari(deneme));
    const a = analizler.find((x) => x.id === deneme.id);
    return {
      deneme,
      kacanlar: ekDurumu(s.analiz.kacanlar, a?.kacanlar),
      konular: ekDurumu(s.analiz.konular, a?.konular),
    };
  });
}

// ---- Analiz tarifi ----

/** Claude sohbetine yapıştırılacak metin. `konular`: derse göre kayıtlı konu adları. */
export function analizTarifi(alan: Alan, konular: { sinav: Sinav; ders: string; ad: string }[]): string {
  const gruplar = new Map<string, string[]>();
  for (const k of konular) {
    const baslik = `${sinavAdi(k.sinav, alan)} ${k.ders}`;
    gruplar.set(baslik, [...(gruplar.get(baslik) ?? []), k.ad]);
  }
  const ikinci = sinavAdi('ayt', alan);
  const adlar = [...gruplar]
    .sort(([a], [b]) => a.localeCompare(b, 'tr'))
    .map(([baslik, liste]) => `- ${baslik}: ${liste.sort((a, b) => a.localeCompare(b, 'tr')).join('; ')}`);
  return `Sana bir deneme sınavımın sonuçlarını ve kaçırdığım soruları göstereceğim. Bunları aşağıdaki biçimde tek bir metin olarak yaz; başka açıklama ekleme. Bu metni YKS takip uygulamama yapıştıracağım. Emin olmadığın bir şeyi uydurma, bana sor.

{"denemeler":[{"tarih":"2026-01-10","ad":"Örnek","sinav":"TYT","dersler":{"Türkçe":[30,6,4],"Matematik":[20,4,16],"Fen":[10,4,6]},"kacanlar":[{"ders":"Matematik","no":14,"konu":"Örnek konu","sonuc":"boş","sebep":"yolunu kuramadım"}],"konular":[{"ders":"Matematik","konu":"Örnek konu","sorular":[2,0,1]}]}]}

KURALLAR
- "sinav": TYT, ${ikinci}, TYT Branş ya da ${ikinci} Branş. "tarih": yıl-ay-gün. Ad ve tarih, denemenin uygulamadaki adı ve tarihiyle aynı olmalı.
- "dersler" içindeki sayılar sırayla doğru, yanlış, boş.
- "kacanlar": yanlış ya da boş bıraktığım her soru ayrı satırdır. "sonuc" yalnızca "yanlış" ya da "boş" olur. "no" (soru numarası), "sebep" ve "not" (kısa not) bilinmiyorsa yazılmaz.
- "sebep" yalnızca şu dördünden biridir: ${SEBEPLER.map((s) => `"${s.ad}"`).join(', ')}. Sebebi bana sor, tahmin etme.
- "konular": denemede çıkan her konu ve o konudan sorular, sırayla doğru, yanlış, boş.
- "ders", şunlardan biri olmalı. TYT: ${analizDersleri('tyt', alan).join(', ')}. ${ikinci}: ${analizDersleri('ayt', alan).join(', ')}.
- Aynı konuyu hep aynı adla yaz. ${adlar.length > 0 ? 'Aşağıdaki listede olan konuyu listedeki adıyla yaz; yeni adı ancak konu listede yoksa kullan.' : 'Konu adları kısa ve açık olsun.'}${adlar.length > 0 ? `\n\nKAYITLI KONULARIM\n${adlar.join('\n')}` : ''}`;
}
