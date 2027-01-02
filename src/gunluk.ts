import type { Adim, AdimVerisi } from './adim';
import type { Analiz } from './analiz';
import type { Cihaz } from './bildirim';
import type { Deneme } from './deneme';
import type { GunKaydi, SonrayaIsi } from './gunSonu';
import type { KonuKaydi } from './karne';
import type { Ilerleme } from './program';
import type { Oturum } from './sure';

/**
 * Sunucunun henüz onaylamadığı değişikliklerin günlüğü.
 * Firestore bekleyen yazmaları kendisi saklar; ama uygulama kapanıp açılırsa bir ret
 * kimseye bildirilmez. Bu günlük, reddin sessizce geçmemesi içindir.
 */
export type OturumGirdisi = { tur: 'yaz' | 'sil'; oturum: Oturum };
export type DenemeGirdisi = { tur: 'yaz' | 'sil'; deneme: Deneme };
/** Aynı yazmanın parçası olan başka bir girdi reddi zaten bildirir; ikinci bir uyarı çıkmaz. */
type Sessiz = { sessiz?: true };
/** `dk`, `soru`: kullanıcının ekranda gördüğü toplam; kaydedilemezse bu sayılar gösterilir. */
export type IlerlemeGirdisi = { tur: 'yaz' | 'sil'; ilerleme: Ilerleme; dk: number; soru: number } & Sessiz;
export type ProgramGirdisi = Sessiz & {
  tur: 'yaz' | 'sil';
  program: { id: string; baslangic: string; bitis: string; surum: string; onceki: string };
  /** Kutuda yazılan. Kaydedilemezse aynı yazıyla kutu yeniden açılır. */
  metin: string | null;
  /** Kutu ilk açıldığındaki yazı: neyin değiştirildiği buna bakılarak anlaşılır. */
  temel: string | null;
  /** Yazı dışındaki değişiklik, örneğin taşınan görevin adı. */
  aciklama: string | null;
};
/** `temel`: değişikliğin dayandığı hal; neyin değiştirildiği buna bakılarak anlaşılır. Yeni adımda yoktur. */
export type AdimGirdisi = { tur: 'yaz' | 'sil'; adim: Adim; temel: AdimVerisi | null };
/** Öğrenme döngüsünün kayıtları; anahtarı, belgelerin durduğu yerdir. */
export interface Kayitlar {
  analizler: Analiz;
  karne: KonuKaydi;
  gunler: GunKaydi;
  sonraya: SonrayaIsi;
  cihazlar: Cihaz;
}
export type KayitYeri = keyof Kayitlar;
/** `temel`: değişikliğin dayandığı hal. Yeni kayıtta yoktur. */
export type KayitGirdisi<Y extends KayitYeri = KayitYeri> = {
  [K in Y]: Sessiz & { tur: 'yaz' | 'sil'; yer: K; kayit: Kayitlar[K]; temel: Kayitlar[K] | null };
}[Y];
export type Girdi = OturumGirdisi | DenemeGirdisi | IlerlemeGirdisi | ProgramGirdisi | AdimGirdisi | KayitGirdisi;

export const oturumMu = (g: Girdi): g is OturumGirdisi => 'oturum' in g;
export const denemeMi = (g: Girdi): g is DenemeGirdisi => 'deneme' in g;
export const ilerlemeMi = (g: Girdi): g is IlerlemeGirdisi => 'ilerleme' in g;
export const programMi = (g: Girdi): g is ProgramGirdisi => 'program' in g;
export const adimMi = (g: Girdi): g is AdimGirdisi => 'adim' in g;
export const kayitMi = (g: Girdi): g is KayitGirdisi => 'kayit' in g;
export const analizMi = (g: Girdi): g is KayitGirdisi<'analizler'> => kayitMi(g) && g.yer === 'analizler';
export const karneMi = (g: Girdi): g is KayitGirdisi<'karne'> => kayitMi(g) && g.yer === 'karne';
export const gunMu = (g: Girdi): g is KayitGirdisi<'gunler'> => kayitMi(g) && g.yer === 'gunler';
export const sonrayaMi = (g: Girdi): g is KayitGirdisi<'sonraya'> => kayitMi(g) && g.yer === 'sonraya';
export const cihazMi = (g: Girdi): g is KayitGirdisi<'cihazlar'> => kayitMi(g) && g.yer === 'cihazlar';
export const sessizMi = (g: Girdi): boolean => 'sessiz' in g && g.sessiz === true;
export function kayitOf(g: Girdi): { id: string; surum: string; onceki: string } {
  if (denemeMi(g)) return g.deneme;
  if (ilerlemeMi(g)) return g.ilerleme;
  if (adimMi(g)) return g.adim;
  if (kayitMi(g)) return g.kayit;
  return programMi(g) ? g.program : g.oturum;
}

/** Belgenin durduğu yer. */
export function yeri(g: Girdi): string {
  if (kayitMi(g)) return g.yer;
  if (denemeMi(g)) return 'denemeler';
  if (ilerlemeMi(g)) return 'ilerleme';
  if (adimMi(g)) return 'adimlar';
  return programMi(g) ? 'haftalar' : 'oturumlar';
}

/** Belgenin adresi. Kimlik tek başına yetmez: deneme ile analizinin kimliği aynıdır. */
export const adresi = (g: Girdi): string => `${yeri(g)}/${kayitOf(g).id}`;

type Kutu = 'bekleyen' | 'reddedilen';

const bellek = new Map<string, Girdi[]>();
/** Diske yazılamayan günlükler; bunların geçerli hali bellektekidir. */
const yazilamayan = new Set<string>();
const dinleyiciler = new Set<() => void>();
const BOS: Girdi[] = [];

function anahtar(kutu: Kutu, uid: string): string {
  return `yks-takip:${kutu}:${uid}`;
}

function cozumle(metin: string | null): Girdi[] {
  try {
    const deger: unknown = JSON.parse(metin ?? '[]');
    return Array.isArray(deger) ? (deger as Girdi[]) : BOS;
  } catch {
    return BOS;
  }
}

export function oku(kutu: Kutu, uid: string): Girdi[] {
  const a = anahtar(kutu, uid);
  let liste = bellek.get(a);
  if (!liste) {
    try {
      liste = cozumle(localStorage.getItem(a));
    } catch {
      liste = BOS;
    }
    bellek.set(a, liste);
  }
  return liste;
}

function yaz(kutu: Kutu, uid: string, degistir: (liste: Girdi[]) => Girdi[]): void {
  const a = anahtar(kutu, uid);
  // Başka sekme de yazmış olabilir; önce diskteki son hali al.
  if (!yazilamayan.has(a)) bellek.delete(a);
  const liste = degistir(oku(kutu, uid));
  bellek.set(a, liste);
  try {
    localStorage.setItem(a, JSON.stringify(liste));
    yazilamayan.delete(a);
  } catch {
    yazilamayan.add(a);
    // Depolama kapalıysa günlük bu oturum boyunca bellekte tutulur.
  }
  dinleyiciler.forEach((d) => d());
}

export function bekleyeneEkle(uid: string, girdi: Girdi): void {
  yaz('bekleyen', uid, (l) => [...l, girdi]);
}

export function bekleyendenCikar(uid: string, surum: string): void {
  yaz('bekleyen', uid, (l) => l.filter((g) => kayitOf(g).surum !== surum));
}

/** Bu değişikliğin damgası ve sırayla dayandığı, günlükteki önceki değişikliklerin damgaları. */
function zincir(liste: Girdi[], surum: string): Set<string> {
  const damgalar = new Set<string>();
  for (let s: string | undefined = surum; s && !damgalar.has(s); ) {
    damgalar.add(s);
    const aranan: string = s;
    const yer = liste.findIndex((x) => kayitOf(x).surum === aranan);
    if (yer < 0) break;
    const adres = adresi(liste[yer]!);
    const { onceki } = kayitOf(liste[yer]!);
    // Silinip aynı kimlikle yeniden açılmışsa (aynı tarihli hafta) silme de kabul edilmiş demektir.
    const silme = liste.slice(0, yer).findLast((x) => x.tur === 'sil' && adresi(x) === adres);
    s = onceki || (silme && kayitOf(silme).surum);
  }
  return damgalar;
}

/** Sunucu kabul etti. Onun dayandığı önceki değişiklikler de kabul edilmiş demektir. */
export function kabulYaz(uid: string, surum: string): void {
  yaz('bekleyen', uid, (l) => {
    const kabul = zincir(l, surum);
    return l.filter((g) => !kabul.has(kayitOf(g).surum));
  });
}

/**
 * Bir haftanın bekleyen değişikliklerinden hangileri kabul edilmemiş? Her girdi yalnız kendi yazısını
 * taşır; bu yüzden sonuncusuyla yetinilmez, hepsi ayrı ayrı bulunur.
 */
export function kabulEdilmeyenler(liste: ProgramGirdisi[], kabulMu: (g: ProgramGirdisi) => boolean): ProgramGirdisi[] {
  const kabul = new Set(liste.filter(kabulMu).flatMap((g) => [...zincir(liste, g.program.surum)]));
  return liste.filter((g) => !kabul.has(g.program.surum));
}

/**
 * Bir kaydın (hafta dışında) denetlenen değişikliklerinden hangileri gösterilmeli? Her değişiklik kaydın
 * bütününü taşır: birbirine dayananların yalnız sonuncusu gösterilir. Ret geldikten sonra, uyarı daha
 * çıkmadan yapılan değişiklik eskisine dayanmaz; o zaman eskisi ayrıca gösterilir, yoksa sessizce kaybolurdu.
 */
export function gosterilecekRetler(liste: Girdi[], denetlenen: string[], kabulMu: (g: Girdi) => boolean): Girdi[] {
  const belli = new Set<string>();
  const retler: Girdi[] = [];
  for (const g of [...liste].reverse()) {
    const { surum } = kayitOf(g);
    if (belli.has(surum)) continue;
    // Denetim başladıktan sonra eklenenin sonucu daha belli değildir; dayandıklarının sonucunu o belirler.
    if (denetlenen.includes(surum) && !kabulMu(g)) {
      if (sessizMi(g)) continue;
      retler.unshift(g);
    }
    // Kullanıcı kaydı sildiyse öncekilerin sonucu artık aranmaz.
    if (g.tur === 'sil') break;
    for (const s of zincir(liste, surum)) belli.add(s);
  }
  return retler;
}

/** Kullanıcı bu belgeleri bilerek kaldırdı; önceki değişikliklerinin sonucu artık aranmaz. */
export function ilerlemeleriUnut(uid: string, idler: string[]): void {
  if (idler.length > 0) yaz('bekleyen', uid, (l) => l.filter((g) => !ilerlemeMi(g) || !idler.includes(g.ilerleme.id)));
}

/**
 * Aynı kronometre kaydı için yalnızca son ret gösterilir. Kaydedilemeyen öbür kayıtlar bunun
 * dışındadır: her birinin sayıları ve yazısı, kullanıcı kapatana kadar durur.
 */
export function reddet(uid: string, girdi: Girdi): void {
  const { surum } = kayitOf(girdi);
  const kalir = (g: Girdi) =>
    kayitOf(g).surum !== surum && (adresi(g) !== adresi(girdi) || (!oturumMu(g) && g.tur === 'yaz'));
  if (!sessizMi(girdi)) yaz('reddedilen', uid, (l) => [...l.filter(kalir), girdi]);
  bekleyendenCikar(uid, surum);
}

export function reddiKapat(uid: string, surum: string): void {
  yaz('reddedilen', uid, (l) => l.filter((g) => kayitOf(g).surum !== surum));
}

export function dinle(geriCagir: () => void): () => void {
  const depo = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith('yks-takip:')) {
      for (const a of [...bellek.keys()]) if (!yazilamayan.has(a)) bellek.delete(a);
      geriCagir();
    }
  };
  dinleyiciler.add(geriCagir);
  window.addEventListener('storage', depo);
  return () => {
    dinleyiciler.delete(geriCagir);
    window.removeEventListener('storage', depo);
  };
}

/** Sunucudaki kayıt, bu değişikliğin kabul edildiğini gösteriyor mu? */
export function kabulEdildi(girdi: Girdi, sunucu: { surum: string; onceki: string } | null): boolean {
  if (girdi.tur === 'sil') return sunucu === null;
  if (!sunucu) return false;
  const { surum, onceki } = kayitOf(girdi);
  // Rastgele kimlikli kayıt sunucudaysa onu başlatan yazma kabul edilmiştir. Öbürleri (hafta, görev işareti,
  // analiz, konu, gün) iki cihazda aynı kimlikle açılabilir; orada damgaya bakılır.
  if (onceki === '' && (oturumMu(girdi) || denemeMi(girdi) || adimMi(girdi) || sonrayaMi(girdi))) return true;
  return sunucu.surum === surum || sunucu.onceki === surum;
}
