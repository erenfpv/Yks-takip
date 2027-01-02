import { adAnahtari, bugunTarihi } from './deneme';
import { bolumler, dersAdi, type Alan } from './dersler';
import { dakika, dakikaYaz, type Oturum } from './sure';

export type GorevTuru = 'hedef' | 'yetisirse' | 'ekstra';
export type Yer = 'ev' | 'okul';

/** Yazıdaki bir görev satırı. */
export interface PlanGorevi {
  /** YYYY-AA-GG */
  gun: string;
  sira: number;
  /** Aynı sıradaki satırlar yazıldıkları gibi kalsın diye gün içindeki yeri. */
  no: number;
  ders: string;
  ad: string;
  tur: GorevTuru;
  yer: Yer;
  /** Dakika. Yalnızca Ekstra'da boş olabilir. */
  tahmini: number | null;
  hedefSoru: number | null;
  not: string;
}

export interface HaftaVerisi {
  baslangic: string;
  bitis: string;
  /** Yazıdaki günler ve "en az" dakikaları. */
  gunler: Record<string, number | null>;
  gorevler: Record<string, PlanGorevi>;
  konular: Record<string, { sira: number; ad: string }>;
  kurallar: string;
  kaynaklar: string;
}

interface Damga {
  id: string;
  durum: 'tamam' | 'siliniyor';
  surum: string;
  onceki: string;
}

/** Haftanın planı. Kimliği tarihlerinden oluşur: aynı hafta iki kez açılamaz. */
export interface Hafta extends HaftaVerisi, Damga {}

/** Dakika ve soru. */
export interface Emek {
  dk: number;
  soru: number;
}

/** Elle yapılan düzeltme. `sifir`: kullanıcı dakikayı bilerek 0 yazdı; işaretten süre gelmez. */
export interface ElleEmek extends Emek {
  sifir?: true;
}

/**
 * Bir görevin ya da konu hedefinin işareti ve elle yapılan düzeltmesi. Kronometrenin dakikası burada
 * tutulmaz, kronometre kayıtlarından hesaplanır; iki kez sayılamaz. Görevin adını da taşır: görev
 * yazıdan çıksa bile emek görünür.
 */
export interface Ilerleme extends Damga {
  hafta: string;
  tur: 'gorev' | 'konu';
  gun: string;
  sira: number;
  ders: string;
  ad: string;
  yer: Yer;
  tahmini: number | null;
  hedefSoru: number | null;
  not: string;
  yapildi: boolean;
  /** Kutunun işaretlendiği gün; işaretli değilse boş. */
  yapildigiGun: string;
  /** Güne göre, kronometreden gelene eklenecek (eksi ise düşülecek) emek. */
  elle: Record<string, ElleEmek>;
}

/** Ekranda görünen görev: plandaki satır ve emeği. */
export interface Gorev extends PlanGorevi {
  id: string;
  hafta: string;
  yapildi: boolean;
  /** Çalışılan dakika ve çözülen soru, bütün günler. */
  gercek: number;
  cozulen: number;
  /** Emeğin verildiği günler. Görev başka güne taşınınca emek kendi gününde kalır. */
  gunluk: Record<string, Emek>;
  /** Yalnızca kronometreden gelen. */
  kronometre: Record<string, Emek>;
  /** Çalışan ya da onay bekleyen dahil, bağlı kronometre kaydı var. */
  bagli: boolean;
  /** Bağlı kronometresi çalışıyor ya da süresi onay bekliyor: dakikası henüz belli değil. */
  suruyor: boolean;
  /** Değilse uygulamadan eklenmiş ya da yazıdan çıkarılmış ama çalışılmıştır. */
  planda: boolean;
  kayit: Ilerleme | null;
}

export interface Konu {
  id: string;
  hafta: string;
  sira: number;
  ad: string;
  yapildi: boolean;
  kayit: Ilerleme | null;
}

export const GOREV_ADI_SINIRI = 200;
export const DERS_SINIRI = 40;
export const GOREV_NOTU_SINIRI = 500;
export const GOREV_SINIRI = 300;
export const KONU_SINIRI = 100;
export const YAZI_SINIRI = 20_000;
export const DAKIKA_SINIRI = 1440;
export const SORU_SINIRI = 2000;

/** "|" program yazısında sütun ayırır; adın içinde kalırsa yazı bozulur. */
export const gorevAdi = (ad: string): string =>
  ad.replace(/\|/g, '/').replace(/\s+/g, ' ').trim().slice(0, GOREV_ADI_SINIRI);

export const TUR_ADI: Record<GorevTuru, string> = { hedef: 'Hedef', yetisirse: 'Yetişirse', ekstra: 'Ekstra' };
export const YER_ADI: Record<Yer, string> = { ev: 'Ev', okul: 'Okul' };

export const haftaKimligi = (h: { baslangic: string; bitis: string }): string => `${h.baslangic}_${h.bitis}`;

// ---- Tarih ----

const gunMs = (tarih: string) => Date.parse(`${tarih}T00:00:00Z`);

export function tarihEkle(tarih: string, gun: number): string {
  return new Date(gunMs(tarih) + gun * 86_400_000).toISOString().slice(0, 10);
}

export const gunFarki = (a: string, b: string): number => Math.round((gunMs(b) - gunMs(a)) / 86_400_000);

export function haftaninGunu(tarih: string): string {
  return new Date(gunMs(tarih)).toLocaleDateString('tr-TR', { timeZone: 'UTC', weekday: 'long' });
}

/** 02.01.2027 */
export const noktaliTarih = (tarih: string): string => tarih.split('-').reverse().join('.');

/** 2 Ocak Cumartesi */
export function gunYaz(tarih: string): string {
  const gun = new Date(gunMs(tarih)).toLocaleDateString('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long' });
  return `${gun} ${haftaninGunu(tarih)}`;
}

/** 2 – 9 Ocak 2027 · 26 Aralık 2026 – 2 Ocak 2027 */
export function haftaYaz(h: { baslangic: string; bitis: string }): string {
  const yaz = (t: string, secenek: Intl.DateTimeFormatOptions) =>
    new Date(gunMs(t)).toLocaleDateString('tr-TR', { timeZone: 'UTC', day: 'numeric', ...secenek });
  const ayniYil = h.baslangic.slice(0, 4) === h.bitis.slice(0, 4);
  const ayniAy = h.baslangic.slice(0, 7) === h.bitis.slice(0, 7);
  const bas = yaz(h.baslangic, ayniAy ? {} : ayniYil ? { month: 'long' } : { month: 'long', year: 'numeric' });
  return `${bas} – ${yaz(h.bitis, { month: 'long', year: 'numeric' })}`;
}

/** 26 Aralık – 2 Ocak. Yılı ancak hafta bütünüyle başka yıldaysa yazar. */
export function haftaKisaYaz(h: { baslangic: string; bitis: string }, bugun: string): string {
  const buYil = bugun.slice(0, 4);
  if (h.baslangic.slice(0, 4) !== buYil && h.bitis.slice(0, 4) !== buYil) return haftaYaz(h);
  return haftaYaz(h).replace(/ \d{4}/g, '');
}

/**
 * Bugün hangi haftanın görevleri görünür? Hafta öğlen başlar, öğlen biter: iki haftanın
 * ortak gününde saat 12.00'ye kadar biten, sonra başlayan hafta. Öbürü yoksa var olan görünür.
 */
export function gununHaftasi<H extends { baslangic: string; bitis: string }>(
  haftalar: H[],
  bugun: string,
  saat: number,
): H | null {
  const adaylar = haftalar
    .filter((h) => h.baslangic <= bugun && bugun <= h.bitis)
    .sort((a, b) => a.baslangic.localeCompare(b.baslangic) || a.bitis.localeCompare(b.bitis));
  const uygun = adaylar.filter((h) => (saat < 12 ? h.baslangic < bugun : bugun < h.bitis));
  return uygun.at(-1) ?? adaylar.at(-1) ?? null;
}

// ---- Görevler ----

export const gorevSirasi = (
  a: { sira: number; no: number; id?: string },
  b: { sira: number; no: number; id?: string },
): number => a.sira - b.sira || a.no - b.no || (a.id ?? '').localeCompare(b.id ?? '');

/** Kronometre kaydındaki `gorev`: "hafta kimliği/görev kimliği". */
export const gorevBagi = (g: { hafta: string; id: string }): string => `${g.hafta}/${g.id}`;
export const bagHaftasi = (bag: string): string => bag.slice(0, bag.indexOf('/'));

export function kronometreEmegi(oturumlar: Oturum[]): Record<string, Emek> {
  const gunler: Record<string, Emek> = {};
  for (const o of oturumlar) {
    if (o.durum !== 'tamam' || o.bitis === null) continue;
    const e = (gunler[bugunTarihi(new Date(o.baslangic))] ??= { dk: 0, soru: 0 });
    e.dk += dakika(o.bitis - o.baslangic);
    e.soru += o.soru ?? 0;
  }
  return gunler;
}

function gunlukEmek(kronometre: Record<string, Emek>, elle: Record<string, Emek>): Record<string, Emek> {
  const gunler: Record<string, Emek> = {};
  for (const gun of new Set([...Object.keys(kronometre), ...Object.keys(elle)])) {
    const e = {
      dk: Math.max(0, (kronometre[gun]?.dk ?? 0) + (elle[gun]?.dk ?? 0)),
      soru: Math.max(0, (kronometre[gun]?.soru ?? 0) + (elle[gun]?.soru ?? 0)),
    };
    if (e.dk > 0 || e.soru > 0) gunler[gun] = e;
  }
  return gunler;
}

const emekToplami = (gunler: Record<string, Emek>, alan: keyof Emek): number =>
  Object.values(gunler).reduce((t, e) => t + e[alan], 0);

/**
 * Plandaki görevler ve emekleri. Planda karşılığı olmayan işaret ya da kronometre kaydı
 * "Ekstra" olarak görünür; emek hiçbir zaman gizlenmez.
 */
export function gorevleriKur(h: Hafta, ilerlemeler: Ilerleme[], oturumlar: Oturum[]): Gorev[] {
  const kayitlar = new Map(ilerlemeler.filter((i) => i.tur === 'gorev').map((i) => [i.id, i]));
  const bagli = new Map<string, Oturum[]>();
  for (const o of oturumlar) {
    if (!o.gorev || o.durum === 'siliniyor' || bagHaftasi(o.gorev) !== h.id) continue;
    const id = o.gorev.slice(h.id.length + 1);
    bagli.set(id, [...(bagli.get(id) ?? []), o]);
  }
  return [...new Set([...Object.keys(h.gorevler), ...kayitlar.keys(), ...bagli.keys()])]
    .map((id): Gorev => {
      const plan = h.gorevler[id];
      const kayit = kayitlar.get(id) ?? null;
      const kayitlari = bagli.get(id) ?? [];
      const kronometre = kronometreEmegi(kayitlari);
      const gunluk = gunlukEmek(kronometre, kayit?.elle ?? {});
      return {
        ...(plan ?? plansiz(kayit, kayitlari)),
        id,
        hafta: h.id,
        yapildi: kayit?.yapildi ?? false,
        gercek: emekToplami(gunluk, 'dk'),
        cozulen: emekToplami(gunluk, 'soru'),
        gunluk,
        kronometre,
        bagli: kayitlari.length > 0,
        suruyor: kayitlari.some((o) => o.durum !== 'tamam'),
        planda: !!plan,
        kayit,
      };
    })
    .sort((a, b) => a.gun.localeCompare(b.gun) || gorevSirasi(a, b));
}

function plansiz(kayit: Ilerleme | null, oturumlar: Oturum[]): PlanGorevi {
  const ortak = { no: 999, tur: 'ekstra' } as const;
  if (kayit) {
    const { gun, sira, ders, ad, yer, tahmini, hedefSoru, not } = kayit;
    return { ...ortak, gun, sira, ders, ad, yer, tahmini, hedefSoru, not };
  }
  // Görev, çalışıldığı bilinmeden başka cihazda yazıdan çıkarılmış: adı artık bilinmiyor.
  const ilk = oturumlar.reduce((a, b) => (b.baslangic < a.baslangic ? b : a));
  return {
    ...ortak,
    gun: bugunTarihi(new Date(ilk.baslangic)),
    sira: 99,
    ders: dersAdi(ilk.dersId),
    ad: 'Yazıdan çıkarılan görev',
    yer: 'ev',
    tahmini: null,
    hedefSoru: null,
    not: '',
  };
}

/** Elle eklenen emek yazıldığı güne girer. Bugün görevin haftasında değilse görevin kendi gününe. */
export function emekGunu(g: Gorev, bugun: string): string {
  const [baslangic = '', bitis = ''] = g.hafta.split('_');
  return baslangic <= bugun && bugun <= bitis ? bugun : g.gun;
}

/**
 * Kullanıcının yazdığı toplama göre elle düzeltmeyi hesaplar. Artış `eklenenGun`e yazılır;
 * azalış emeğin bulunduğu en yeni günden geriye doğru düşülür. `sifir`: 0 dakikayı kullanıcı yazdı.
 */
export function elleDuzelt(
  g: Gorev,
  dk: number,
  soru: number,
  eklenenGun: string,
  sifir = false,
): Record<string, ElleEmek> {
  const hedef: Record<string, Emek> = structuredClone(g.gunluk);
  hedef[eklenenGun] ??= { dk: 0, soru: 0 };
  const sirali = Object.keys(hedef).sort().reverse();
  for (const [alan, yeni] of [['dk', dk], ['soru', soru]] as const) {
    let fark = yeni - emekToplami(g.gunluk, alan);
    if (fark > 0) hedef[eklenenGun]![alan] += fark;
    for (const gun of sirali) {
      if (fark >= 0) break;
      const dus = Math.min(hedef[gun]![alan], -fark);
      hedef[gun]![alan] -= dus;
      fark += dus;
    }
  }
  const elle: Record<string, ElleEmek> = {};
  for (const gun of new Set([...Object.keys(hedef), ...Object.keys(g.kronometre)])) {
    const e = {
      dk: (hedef[gun]?.dk ?? 0) - (g.kronometre[gun]?.dk ?? 0),
      soru: (hedef[gun]?.soru ?? 0) - (g.kronometre[gun]?.soru ?? 0),
    };
    if (e.dk !== 0 || e.soru !== 0) elle[gun] = e;
  }
  if (sifir) elle[eklenenGun] = { dk: 0, soru: 0, ...elle[eklenenGun], sifir: true };
  return elle;
}

/** Yalnız eksi düzeltme kısalır; hiçbir zaman artıya geçmez. */
const kirp = (elle: number, kronometre: number): number =>
  elle < 0 ? Math.min(0, Math.max(elle, 0 - kronometre)) : elle;

/**
 * Bağlı kronometre kaydı silinince ya da kısalınca (`yeni`), elle yapılmış eksi düzeltme geride kalan
 * kayıttan büyük olabilir. Fazlası atılır; yoksa sonraki çalışmadan düşülürdü. null: gerek yok.
 */
export function elleyiKirp(
  g: Gorev,
  eski: Oturum,
  yeni: Oturum | null,
): { elle: Record<string, ElleEmek>; dk: number; soru: number } | null {
  const kronometre = structuredClone(g.kronometre);
  for (const [o, isaret] of [[eski, -1], [yeni, 1]] as const) {
    for (const [gun, e] of Object.entries(o ? kronometreEmegi([o]) : {})) {
      const k = (kronometre[gun] ??= { dk: 0, soru: 0 });
      k.dk = Math.max(0, k.dk + isaret * e.dk);
      k.soru = Math.max(0, k.soru + isaret * e.soru);
    }
  }
  const elle: Record<string, ElleEmek> = {};
  let degisti = false;
  for (const [gun, e] of Object.entries(g.kayit?.elle ?? {})) {
    const k = kronometre[gun] ?? { dk: 0, soru: 0 };
    const kirpilan: ElleEmek = { ...e, dk: kirp(e.dk, k.dk), soru: kirp(e.soru, k.soru) };
    degisti ||= kirpilan.dk !== e.dk || kirpilan.soru !== e.soru;
    if (kirpilan.dk !== 0 || kirpilan.soru !== 0 || kirpilan.sifir) elle[gun] = kirpilan;
  }
  if (!degisti) return null;
  const gunluk = gunlukEmek(kronometre, elle);
  return { elle, dk: emekToplami(gunluk, 'dk'), soru: emekToplami(gunluk, 'soru') };
}

export function konulariKur(h: Hafta, ilerlemeler: Ilerleme[]): Konu[] {
  return Object.entries(h.konular)
    .map(([id, k]) => {
      const kayit = ilerlemeler.find((i) => i.tur === 'konu' && i.id === id) ?? null;
      return { ...k, id, hafta: h.id, yapildi: kayit?.yapildi ?? false, kayit };
    })
    .sort((a, b) => a.sira - b.sira);
}

/** Çalışan kronometre de emektir: görev o sırada yazıdan çıkarılırsa kaybolmaz. */
export const emekVar = (g: Gorev): boolean => g.yapildi || g.gercek > 0 || g.cozulen > 0 || g.bagli;

/** Kullanıcı dakikayı bilerek 0 yazdı mı? */
export const sifirlandi = (g: Gorev): boolean => Object.values(g.kayit?.elle ?? {}).some((e) => e.sifir);

/**
 * Kronometresiz ve elle dakika yazılmadan işaretlenen işin süresi: tahmini dakikası. Görevde dakika varsa,
 * kullanıcı onu sonradan sıfırladıysa da, yalnızca o sayılır.
 */
export function isaretSuresi(g: Gorev): number {
  const dakikali =
    sifirlandi(g) || [g.kronometre, g.kayit?.elle ?? {}].some((gunler) => Object.values(gunler).some((e) => e.dk !== 0));
  return g.yapildi && !g.suruyor && !dakikali ? (g.tahmini ?? 0) : 0;
}

/** Haftanın bütün günleri: yazıda olanlar ve görevi bulunanlar. */
export function haftaninGunleri(h: HaftaVerisi, gorevler: { gun: string }[]): string[] {
  return [...new Set([...Object.keys(h.gunler), ...gorevler.map((g) => g.gun)])].sort();
}

export const dkYaz = (dk: number): string => (dk === 0 ? '0 dk' : dakikaYaz(dk));

const topla = (sayilar: (number | null)[]): number => sayilar.reduce<number>((t, n) => t + (n ?? 0), 0);

export function toplamlar(gorevler: Gorev[]) {
  return {
    yapilan: gorevler.filter((g) => g.yapildi).length,
    gorev: gorevler.length,
    tahmini: topla(gorevler.map((g) => g.tahmini)),
    gercek: topla(gorevler.map((g) => g.gercek)),
    hedefSoru: topla(gorevler.map((g) => g.hedefSoru)),
    cozulen: topla(gorevler.map((g) => g.cozulen)),
  };
}

/**
 * Yazıdaki ders adının kronometredeki karşılığı. "Kimya" hem TYT hem AYT'de olabilir:
 * tek karşılığı yoksa tahmin edilmez, kayıt yazıdaki adla tutulur.
 */
export function kronometreDersi(ders: string, alan: Alan): string {
  const aranan = adAnahtari(ders);
  const hepsi = bolumler(alan).flatMap((b) => b.dersler.map((d) => ({ id: d.id, tam: `${b.ad} ${d.ad}`, ad: d.ad })));
  const tam = hepsi.find((d) => adAnahtari(d.tam) === aranan);
  if (tam) return tam.id;
  const adiTutan = hepsi.filter((d) => adAnahtari(d.ad) === aranan);
  return adiTutan.length === 1 ? adiTutan[0]!.id : ders;
}

// ---- Claude'a gönderilecek sonuç ----

/** Sonuçta yazan sayılar; `haftaSkoru`nun verdiği. */
interface SonucSayilari {
  calisilan: number;
  bagsiz: number;
  isaretten: number;
  cozulen: number;
}

export function haftaSonucu(
  h: Hafta,
  gorevler: Gorev[],
  konular: Konu[],
  skor: { gunler: (SonucSayilari & { gun: string })[]; hafta: SonucSayilari },
): string {
  const satirlar = [`HAFTA SONUCU: ${noktaliTarih(h.baslangic)} - ${noktaliTarih(h.bitis)}`];
  // Görevlerin dakikasında görünmeyen süre ayrıca yazılır; yoksa toplam satırları tutmaz görünürdü.
  const calisilanYaz = (s: SonucSayilari | undefined) => {
    const parcalar = [
      s && s.isaretten > 0 && `${dkYaz(s.isaretten)} işaretlenen işlerin tahmini süresi`,
      s && s.bagsiz > 0 && `${dkYaz(s.bagsiz)} göreve bağlı olmayan çalışma`,
    ].filter(Boolean);
    return `çalışılan ${dkYaz(s?.calisilan ?? 0)}${parcalar.length > 0 ? ` (${parcalar.join(', ')})` : ''}`;
  };
  // Programda olmayan günde de çalışılmış olabilir.
  const calisilan = skor.gunler.filter((s) => s.calisilan > 0 || s.cozulen > 0);
  for (const gun of haftaninGunleri(h, [...gorevler, ...calisilan])) {
    const enAz = h.gunler[gun];
    satirlar.push('', `GÜN: ${noktaliTarih(gun)} ${haftaninGunu(gun)}${enAz ? ` | en az ${dkYaz(enAz)}` : ''}`);
    const bugunku = gorevler.filter((g) => g.gun === gun);
    for (const g of bugunku) {
      satirlar.push(
        [
          `${g.yapildi ? 'Yapıldı' : 'Yapılmadı'}: ${g.ders}`,
          g.ad,
          `${TUR_ADI[g.tur]}, ${YER_ADI[g.yer]}`,
          `çalışılan ${g.gercek} dk / tahmini ${g.tahmini === null ? '-' : `${g.tahmini} dk`}`,
          (g.hedefSoru !== null || g.cozulen > 0) && `çözülen ${g.cozulen} / hedef ${g.hedefSoru ?? '-'} soru`,
          g.not && `not: ${g.not}`,
        ]
          .filter(Boolean)
          .join(' | '),
      );
    }
    const yapilan = bugunku.filter((g) => g.yapildi).length;
    const s = skor.gunler.find((x) => x.gun === gun);
    satirlar.push(
      `Gün toplamı: ${yapilan} / ${bugunku.length} görev, ${calisilanYaz(s)}, çözülen ${s?.cozulen ?? 0} soru`,
    );
  }
  if (konular.length > 0) {
    satirlar.push('', 'KONU HEDEFLERİ', ...konular.map((k) => `${k.yapildi ? 'Bitti' : 'Bitmedi'}: ${k.ad}`));
  }
  const t = toplamlar(gorevler);
  satirlar.push(
    '',
    'HAFTA TOPLAMI',
    `Görev: ${t.yapilan} / ${t.gorev}`,
    `Süre: ${calisilanYaz(skor.hafta)}, tahmini ${dkYaz(t.tahmini)}`,
    `Soru: çözülen ${skor.hafta.cozulen}, hedef ${t.hedefSoru}`,
  );
  return satirlar.join('\n');
}
