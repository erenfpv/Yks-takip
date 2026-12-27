export type Durum = 'acik' | 'onay' | 'tamam' | 'siliniyor';

export interface Oturum {
  id: string;
  dersId: string;
  /** Milisaniye. */
  baslangic: number;
  bitis: number | null;
  durum: Durum;
  /** Haftalık programdaki bir görev için başlatıldıysa: "hafta kimliği/görev kimliği". */
  gorev?: string;
  /** Göreve bağlı kayıtta çözülen soru. */
  soru?: number;
  surum: string;
  onceki: string;
}

export const DAKIKA = 60_000;
export const SAAT = 60 * DAKIKA;
export const ONAY_SINIRI = 3 * SAAT;
export const EN_UZUN = 24 * SAAT;

/** Durdur'a basılınca yazılacak bitiş ve durum. Kayıt hiçbir durumda atılmaz. */
export function durdurmaSonucu(baslangic: number, simdi: number): { bitis: number; durum: Durum } {
  const sure = simdi - baslangic;
  return { bitis: simdi, durum: sure < 0 || sure > ONAY_SINIRI ? 'onay' : 'tamam' };
}

/** Süre olduğu gibi onaylanabilir mi? Değilse kullanıcı süreyi yazmalıdır. */
export function oldugugibiOnaylanir(baslangic: number, bitis: number): boolean {
  return bitis >= baslangic && bitis - baslangic <= EN_UZUN;
}

/**
 * Kullanıcının yazdığı süreyi uygular. Başlangıç sabit kalır; bitiş gelecekte kalacaksa
 * ya da saatler ters ise bitiş sabit kalır, başlangıç geri alınır.
 */
export function sureyiUygula(
  baslangic: number,
  bitis: number,
  sure: number,
  simdi: number,
): { baslangic: number; bitis: number } {
  if (bitis >= baslangic && baslangic + sure <= simdi) return { baslangic, bitis: baslangic + sure };
  return { baslangic: bitis - sure, bitis };
}

export function sureGecerli(sure: number): boolean {
  return Number.isFinite(sure) && sure >= DAKIKA && sure <= EN_UZUN;
}

export function dakika(ms: number): number {
  return Math.max(0, Math.floor(ms / DAKIKA));
}

export function dakikaYaz(dk: number): string {
  if (dk < 1) return '1 dk’dan az';
  const sa = Math.floor(dk / 60);
  const kalan = dk % 60;
  if (sa === 0) return `${kalan} dk`;
  return kalan === 0 ? `${sa} sa` : `${sa} sa ${kalan} dk`;
}

export function sureYaz(ms: number): string {
  return dakikaYaz(dakika(ms));
}

/** Çalışan kronometre: 1:05:09 */
export function sayacYaz(ms: number): string {
  const sn = Math.max(0, Math.floor(ms / 1000));
  const iki = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(sn / 3600)}:${iki(Math.floor(sn / 60) % 60)}:${iki(sn % 60)}`;
}

export function saatYaz(ms: number): string {
  return new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}

function gunNo(ms: number, saatDilimi?: string): number {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: saatDilimi,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(ms);
  const al = (tur: string) => Number(p.find((x) => x.type === tur)?.value);
  return Date.UTC(al('year'), al('month') - 1, al('day')) / (24 * SAAT);
}

/** Türkiye takvimine göre sınava kalan gün. Sınav günü 0, sonrası eksi. */
export function kalanGun(sinav: string, simdi: number): number {
  return Date.parse(`${sinav}T00:00:00Z`) / (24 * SAAT) - gunNo(simdi, 'Europe/Istanbul');
}

export function gunAdi(ms: number, simdi: number): string {
  const fark = gunNo(simdi) - gunNo(ms);
  if (fark === 0) return 'Bugün';
  if (fark === 1) return 'Dün';
  const ayniYil = new Date(ms).getFullYear() === new Date(simdi).getFullYear();
  return new Date(ms).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
    year: ayniYil ? undefined : 'numeric',
  });
}

export interface Gun {
  no: number;
  kayitlar: Oturum[];
  toplamDk: number;
}

/** Bitmiş kayıtları başladıkları güne göre toplar; en yeni üstte. */
export function gunlereAyir(oturumlar: Oturum[]): Gun[] {
  const gunler = new Map<number, Gun>();
  const sirali = oturumlar
    .filter((o) => o.durum === 'tamam' && o.bitis !== null)
    .sort((a, b) => b.baslangic - a.baslangic);
  for (const o of sirali) {
    const no = gunNo(o.baslangic);
    const gun = gunler.get(no) ?? { no, kayitlar: [], toplamDk: 0 };
    gun.kayitlar.push(o);
    gun.toplamDk += dakika(o.bitis! - o.baslangic);
    gunler.set(no, gun);
  }
  return [...gunler.values()];
}
