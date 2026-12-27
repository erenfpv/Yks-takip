import { tarihGecerli } from './deneme';
import {
  DAKIKA_SINIRI,
  DERS_SINIRI,
  GOREV_ADI_SINIRI,
  GOREV_NOTU_SINIRI,
  GOREV_SINIRI,
  KONU_SINIRI,
  SORU_SINIRI,
  TUR_ADI,
  YAZI_SINIRI,
  YER_ADI,
  gorevSirasi,
  gunFarki,
  haftaninGunleri,
  haftaninGunu,
  noktaliTarih,
  type GorevTuru,
  type HaftaVerisi,
  type PlanGorevi,
  type Yer,
} from './program';

/** Haftanın düz yazısı: "Programı düzenle" kutusunda açılan ve yapıştırılan biçim. */

export type YaziGorevi = Omit<PlanGorevi, 'gun'>;

export interface YaziGunu {
  gun: string;
  /** undefined: yazıda "en az" yok. */
  enAz: number | undefined;
  gorevler: YaziGorevi[];
}

export interface ProgramYazisi {
  /** null: HAFTA satırı yok, yalnızca yazılan günler değişir. */
  hafta: { baslangic: string; bitis: string } | null;
  gunler: YaziGunu[];
  /** null: bu bölüm yazıda yok. */
  konular: string[] | null;
  kurallar: string | null;
  kaynaklar: string | null;
}

export interface YaziHatasi {
  /** Satır numarası. 0: yazının bütünüyle ilgili. */
  no: number;
  satir: string;
  neden: string;
}

const EN_UZUN_HAFTA = 14;
const BICIM = 'sıra | ders | görev | tahmini dakika | hedef soru | tür | yer | not';

/** Büyük harfe çevirir, Türkçe harfleri sadeleştirir: "Gün", "GUN", "gün" aynıdır. */
function sade(metin: string): string {
  return metin
    .trim()
    .toLocaleUpperCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

const TURLER: Record<string, GorevTuru> = { HEDEF: 'hedef', YETISIRSE: 'yetisirse', EKSTRA: 'ekstra' };
const YERLER: Record<string, Yer> = { EV: 'ev', OKUL: 'okul' };
const BOLUMLER = { 'KONU HEDEFLERI': 'konular', KURALLAR: 'kurallar', KAYNAKLAR: 'kaynaklar' } as const;
type Bolum = (typeof BOLUMLER)[keyof typeof BOLUMLER];

const bosMu = (s: string) => /^[-–—]?$/.test(s);

/** "02.01.2027" → "2027-01-02" */
function tarihOku(metin: string): string | null {
  const p = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(metin.trim());
  if (!p) return null;
  const tarih = `${p[3]}-${p[2]!.padStart(2, '0')}-${p[1]!.padStart(2, '0')}`;
  return tarihGecerli(tarih) ? tarih : null;
}

/** "45 dk", "1 saat", "1,5 saat", "1 sa 30 dk"; `birimsiz` ise "45" de olur. */
export function dakikaOku(metin: string, birimsiz: boolean): number | null {
  const s = sade(metin);
  let p = /^(\d+) ?(DK|DAKIKA)?$/.exec(s);
  if (p) return p[2] || birimsiz ? Number(p[1]) : null;
  p = /^(\d+(?:[.,]\d+)?) ?(?:SA|SAAT)(?: (\d+) ?(?:DK|DAKIKA))?$/.exec(s);
  if (!p) return null;
  return Math.round(Number(p[1]!.replace(',', '.')) * 60) + Number(p[2] ?? 0);
}

export function yaziyiCoz(
  metin: string,
  /** HAFTA satırı yoksa günler bu haftanın içinde olmalıdır. */
  acikHafta: { baslangic: string; bitis: string } | null,
): { yazi: ProgramYazisi } | { hatalar: YaziHatasi[] } {
  const hatalar: YaziHatasi[] = [];
  const yazi: ProgramYazisi = { hafta: null, gunler: [], konular: null, kurallar: null, kaynaklar: null };
  const gunSatirlari: { no: number; satir: string; gun: string }[] = [];
  let haftaSatiri: { no: number; satir: string } | null = null;
  let gun: YaziGunu | null = null;
  let bolum: Bolum | null = null;
  const bolumSatirlari: Record<Bolum, string[]> = { konular: [], kurallar: [], kaynaklar: [] };

  metin.split(/\r\n|\r|\n/).forEach((ham, i) => {
    const satir = ham.replace(/\u00a0/g, ' ').trim();
    const no = i + 1;
    const hata = (neden: string) => hatalar.push({ no, satir, neden });
    // Boş satır ve sohbetten gelen çizgi, ``` gibi süsler.
    if (!satir || /^(`{3}.*|[-_=*]{3,})$/.test(satir)) return;
    const duz = satir.replace(/^[#*_\s]+|[*_\s]+$/g, '');
    const baslik = sade(duz);

    if (/^HAFTA ?(:|\d)/.test(baslik)) {
      gun = null;
      bolum = null;
      if (haftaSatiri) return hata('HAFTA satırı iki kez yazılmış.');
      haftaSatiri = { no, satir };
      const uclar = duz.replace(/^\S+?\s*:\s*|^\S+\s+/, '').split(/\s*[-–—]\s*/);
      const [bas, bit] = uclar.map(tarihOku);
      if (uclar.length !== 2 || !bas || !bit) return hata('Doğrusu şöyle olmalı: HAFTA: 02.01.2027 - 09.01.2027');
      const uzunluk = gunFarki(bas, bit);
      if (uzunluk < 1) return hata('Haftanın bitişi başlangıcından sonra olmalı.');
      if (uzunluk > EN_UZUN_HAFTA) return hata(`Bu hafta ${uzunluk} gün sürüyor. Tarihleri kontrol et.`);
      yazi.hafta = { baslangic: bas, bitis: bit };
      return;
    }

    if (/^GUN ?(:|\d)/.test(baslik)) {
      bolum = null;
      // Başlığı hatalı günün görevleri de okunur; hepsi için ayrı ayrı hata yazılmaz.
      gun = { gun: '', enAz: undefined, gorevler: [] };
      const [bas = '', enAz, ...fazla] = duz.replace(/^\S+?\s*:\s*|^\S+\s+/, '').split('|').map((s) => s.trim());
      const [tarihYazisi = '', ...adi] = bas.split(/\s+/);
      const tarih = tarihOku(tarihYazisi);
      if (!tarih || fazla.length > 0) return hata('Doğrusu şöyle olmalı: GÜN: 02.01.2027 Cumartesi | en az 2 saat');
      const dogruAd = haftaninGunu(tarih);
      if (adi.length > 0 && sade(adi.join(' ')) !== sade(dogruAd)) {
        return hata(`${noktaliTarih(tarih)} ${adi.join(' ')} değil, ${dogruAd}.`);
      }
      if (gunSatirlari.some((g) => g.gun === tarih)) return hata('Bu gün iki kez yazılmış.');
      if (enAz) {
        const p = /^EN AZ (.+)$/.exec(sade(enAz));
        const dk = p && dakikaOku(p[1]!, false);
        if (dk === null || dk > DAKIKA_SINIRI) return hata('Günün en az süresi şöyle yazılmalı: en az 2 saat');
        gun.enAz = dk;
      }
      gun.gun = tarih;
      gunSatirlari.push({ no, satir, gun: tarih });
      yazi.gunler.push(gun);
      return;
    }

    const yeniBolum = BOLUMLER[baslik.replace(/ ?:$/, '') as keyof typeof BOLUMLER] as Bolum | undefined;
    if (yeniBolum) {
      gun = null;
      bolum = yeniBolum;
      if (yazi[yeniBolum] !== null) return hata('Bu bölüm iki kez yazılmış.');
      if (yeniBolum === 'konular') yazi.konular = [];
      else yazi[yeniBolum] = '';
      return;
    }

    if (bolum) {
      if (satir.split('|').length >= 6) return hata('Görev satırı bir GÜN satırının altında olmalı.');
      const icerik = satir.replace(/^[-–—•*]\s*/, '');
      if (icerik) bolumSatirlari[bolum].push(icerik);
      return;
    }
    if (!gun) {
      return hata(
        satir.includes('|')
          ? 'Bu görev hangi günün? Üstüne GÜN satırını yaz.'
          : 'Bu satır tanınmadı. Yazı HAFTA ya da GÜN satırıyla başlamalı.',
      );
    }
    const sonuc = gorevOku(satir);
    if (typeof sonuc === 'string') return hata(sonuc);
    gun.gorevler.push({ ...sonuc, no: 0 });
  });

  for (const g of yazi.gunler) {
    // Aynı sıradakiler yazıldıkları düzende kalır.
    g.gorevler.sort((a, b) => a.sira - b.sira).forEach((x, i) => (x.no = i));
  }
  yazi.konular &&= bolumSatirlari.konular;
  if (yazi.kurallar !== null) yazi.kurallar = bolumSatirlari.kurallar.join('\n');
  if (yazi.kaynaklar !== null) yazi.kaynaklar = bolumSatirlari.kaynaklar.join('\n');

  const genel = (neden: string) => hatalar.push({ no: 0, satir: '', neden });
  const sinir = yazi.hafta ?? (haftaSatiri ? null : acikHafta);
  if (sinir) {
    for (const g of gunSatirlari) {
      if (g.gun < sinir.baslangic || g.gun > sinir.bitis) {
        hatalar.push({
          no: g.no,
          satir: g.satir,
          neden: `Bu gün haftanın dışında. Hafta: ${noktaliTarih(sinir.baslangic)} - ${noktaliTarih(sinir.bitis)}`,
        });
      }
    }
  }
  if (hatalar.length === 0) {
    const gorevSayisi = yazi.gunler.reduce((t, g) => t + g.gorevler.length, 0);
    const bos = yazi.gunler.length === 0 && yazi.konular === null && yazi.kurallar === null && yazi.kaynaklar === null;
    if (!yazi.hafta && bos) genel('Yazı boş. Haftayı kaldırmak istiyorsan "Bu haftayı sil" düğmesini kullan.');
    else if (!yazi.hafta && !acikHafta) genel('En üste HAFTA satırını yaz. Örnek: HAFTA: 02.01.2027 - 09.01.2027');
    else if (yazi.hafta && gorevSayisi === 0) genel('Yazıda hiç görev yok.');
    if (gorevSayisi > GOREV_SINIRI) genel(`Bir haftada en çok ${GOREV_SINIRI} görev olabilir.`);
    if ((yazi.konular?.length ?? 0) > KONU_SINIRI) genel(`En çok ${KONU_SINIRI} konu hedefi olabilir.`);
    if (yazi.konular?.some((k) => k.length > GOREV_ADI_SINIRI)) {
      genel(`Bir konu hedefi ${GOREV_ADI_SINIRI} harfi geçemez.`);
    }
    if ((yazi.kurallar?.length ?? 0) > YAZI_SINIRI || (yazi.kaynaklar?.length ?? 0) > YAZI_SINIRI) {
      genel('KURALLAR ya da KAYNAKLAR bölümü çok uzun.');
    }
  }
  return hatalar.length > 0 ? { hatalar: hatalar.sort((a, b) => a.no - b.no) } : { yazi };
}

/** Görevi ya da satırın neden okunamadığını döndürür. */
function gorevOku(satir: string): Omit<YaziGorevi, 'no'> | string {
  // Tablo gibi "| … |" arasına alınmış ya da başına çizgi konmuş satır da okunur.
  const duz = satir.replace(/^[-–—•*]\s+(?=\d)/, '').replace(/^\|(.*?)\|?$/, '$1');
  const p = duz.split('|').map((s) => s.trim());
  if (p.length < 7) return `Satırda eksik var. Doğru sıra: ${BICIM}`;
  if (p.length > 8) return `Satırda fazla "|" var. Doğru sıra: ${BICIM}`;
  const [siraYazisi, ders, ad, tahminiYazisi, soruYazisi, turYazisi, yerYazisi, not = ''] = p as string[];

  if (!/^\d{1,2}\.?$/.test(siraYazisi!)) return `Satırın başındaki sıra bir sayı olmalı, "${siraYazisi}" değil.`;
  const sira = parseInt(siraYazisi!, 10);
  if (!ders) return 'Dersin adı yok.';
  if (ders.length > DERS_SINIRI) return `Dersin adı ${DERS_SINIRI} harfi geçemez.`;
  if (!ad) return 'Görevin adı yok.';
  if (ad.length > GOREV_ADI_SINIRI) return `Görevin adı ${GOREV_ADI_SINIRI} harfi geçemez.`;
  if (not.length > GOREV_NOTU_SINIRI) return `Not ${GOREV_NOTU_SINIRI} harfi geçemez.`;

  const tur = TURLER[sade(turYazisi!)];
  if (!tur) return `Tür Hedef, Yetişirse ya da Ekstra olmalı, "${turYazisi}" değil.`;
  const yer = YERLER[sade(yerYazisi!)];
  if (!yer) return `Yer Ev ya da Okul olmalı, "${yerYazisi}" değil.`;
  if (sira === 0 && yer !== 'okul') return 'Sırası 0 olan iş okulda yapılır. Yerini Okul yap ya da sırasını değiştir.';

  let tahmini: number | null = null;
  if (bosMu(tahminiYazisi!)) {
    if (tur !== 'ekstra') return 'Tahmini dakika yazılmalı. Örnek: 45 dk';
  } else {
    tahmini = dakikaOku(tahminiYazisi!, true);
    if (tahmini === null || tahmini < 1 || tahmini > DAKIKA_SINIRI) {
      return `Tahmini dakika anlaşılmadı: "${tahminiYazisi}". Örnek: 45 dk`;
    }
  }

  let hedefSoru: number | null = null;
  if (!bosMu(soruYazisi!)) {
    const s = /^(\d+) ?(?:SORU)?$/.exec(sade(soruYazisi!));
    if (!s || Number(s[1]) > SORU_SINIRI) return `Hedef soru anlaşılmadı: "${soruYazisi}". Örnek: 25 soru, yoksa -`;
    hedefSoru = Number(s[1]) || null;
  }
  return { sira, ders, ad, tur, yer, tahmini, hedefSoru, not };
}

// ---- Yazma ----

function enAzYaz(dk: number): string {
  const sa = Math.floor(dk / 60);
  return [sa > 0 && `${sa} saat`, (dk % 60 > 0 || sa === 0) && `${dk % 60} dk`].filter(Boolean).join(' ');
}

/** Haftayı aynı biçimde düz yazıya çevirir; `yaziyiCoz` bu yazıdan aynı haftayı kurar. */
export function programYaz(h: HaftaVerisi, gorevler: (PlanGorevi & { id?: string })[]): string {
  const satirlar = [`HAFTA: ${noktaliTarih(h.baslangic)} - ${noktaliTarih(h.bitis)}`];
  for (const gun of haftaninGunleri(h, gorevler)) {
    const enAz = h.gunler[gun];
    satirlar.push(
      '',
      `GÜN: ${noktaliTarih(gun)} ${haftaninGunu(gun)}${typeof enAz === 'number' ? ` | en az ${enAzYaz(enAz)}` : ''}`,
    );
    for (const g of gorevler.filter((x) => x.gun === gun).sort(gorevSirasi)) {
      satirlar.push(
        [
          g.sira,
          g.ders,
          g.ad,
          g.tahmini === null ? '-' : `${g.tahmini} dk`,
          g.hedefSoru === null ? '-' : `${g.hedefSoru} soru`,
          TUR_ADI[g.tur],
          YER_ADI[g.yer],
          ...(g.not ? [g.not] : []),
        ].join(' | '),
      );
    }
  }
  const bolum = (baslik: string, icerik: string[]) => {
    if (icerik.length > 0) satirlar.push('', baslik, ...icerik.map((s) => `- ${s}`));
  };
  const konular = Object.values(h.konular).sort((a, b) => a.sira - b.sira);
  bolum('KONU HEDEFLERİ', konular.map((k) => k.ad));
  bolum('KURALLAR', h.kurallar.split('\n').filter(Boolean));
  bolum('KAYNAKLAR', h.kaynaklar.split('\n').filter(Boolean));
  return satirlar.join('\n');
}

export const ORNEK_YAZI = `HAFTA: 02.01.2027 - 09.01.2027

GÜN: 02.01.2027 Cumartesi | en az 2 saat
1 | TYT Matematik | Örnek test | 45 dk | 25 soru | Hedef | Ev
2 | Kimya | Örnek konu tekrarı | 60 dk | - | Hedef | Ev | akşam
3 | TYT Matematik | Ek test | 25 dk | - | Yetişirse | Ev

GÜN: 04.01.2027 Pazartesi | en az 3 saat
0 | Geometri | Örnek sayfalar | 60 dk | - | Hedef | Okul

KONU HEDEFLERİ
- Örnek konu bitecek

KURALLAR
- Örnek kural

KAYNAKLAR
- Örnek kitap`;

/** Kullanıcı bunu programı hazırlatacağı Claude sohbetine yapıştırır. */
export const TARIF = `Haftalık YKS çalışma programımı aşağıdaki biçimde, düz yazı olarak yaz. Bu yazıyı çalışma uygulamama yapıştıracağım; uygulama yalnızca bu biçimi okur. Cevabında program dışında bir şey yazma, tablo ve kalın yazı kullanma.

KURALLARI
- İlk satır haftadır: HAFTA: başlangıç günü - bitiş günü. Hafta Cumartesi öğlen başlar, sonraki Cumartesi öğlen biter. Tarihler GG.AA.YYYY biçimindedir.
- Her gün bir GÜN satırıyla başlar: GÜN: tarih gün adı | en az kaç saat. Tarih ile gün adı birbirini tutmalı ve haftanın içinde olmalı.
- Günün altında her görev tek satırdır. Satırdaki sıra: ${BICIM}
- sıra: öncelik sırası, 1'den başlar. Okulda yapılacak işin sırası 0, yeri Okul olur.
- tahmini dakika: "45 dk" gibi. Yalnızca Ekstra işte boşsa "-" yazılabilir.
- hedef soru: "25 soru" gibi. Soru yoksa "-" yazılır.
- tür: Hedef, Yetişirse ya da Ekstra. yer: Ev ya da Okul.
- not olmayabilir. Hiçbir yazının içinde "|" işareti kullanma.
- KONU HEDEFLERİ, KURALLAR ve KAYNAKLAR bölümlerinde her madde "- " ile başlayan tek satırdır.
- Yalnızca bazı günleri değiştirmeni istersem HAFTA satırını hiç yazma, sadece o günleri yaz. HAFTA satırı varsa haftanın bütün günlerini yaz; yazmadığın gün programdan çıkar.

ÖRNEK
${ORNEK_YAZI}`;
