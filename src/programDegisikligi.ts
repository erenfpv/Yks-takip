import { adAnahtari } from './deneme';
import {
  emekVar,
  haftaKimligi,
  gunYaz,
  haftaninGunleri,
  type Gorev,
  type Hafta,
  type HaftaVerisi,
  type Ilerleme,
  type Konu,
  type PlanGorevi,
} from './program';
import { programYaz, type ProgramYazisi, type YaziGorevi } from './programYazisi';

/**
 * Yazıyı haftaya uygular. Üç hal karşılaştırılır: kutu açıldığındaki yazı (temel), kullanıcının
 * yazdığı ve haftanın şimdiki hali. Yalnızca kullanıcının dokunduğu satırlar değişir; o arada
 * başka cihazda yapılan değişiklik geri alınmaz.
 */

export interface Ozet {
  gun: number;
  gorev: number;
  dakika: number;
  soru: number;
  eklenen: string[];
  degisen: string[];
  silinen: string[];
  /** Yazıdan çıkarıldı ama çalışılmıştı: Ekstra olarak kalır. */
  ekstraKalan: string[];
  silinenKonular: string[];
  /** Hem burada hem başka cihazda değişmiş; buradaki hali geçerli olacak. */
  cakisan: string[];
  /** HAFTA satırı var ama bu günler yazıda yok. */
  cikanGunler: string[];
}

export interface Degisiklik {
  kimlik: string;
  /** null: yeni hafta. */
  eski: Hafta | null;
  yeni: HaftaVerisi;
  /** Yazıdan çıkan görevlerin boş kalmış işaret belgeleri. */
  silinecek: Ilerleme[];
  degisti: boolean;
  ozet: Ozet;
}

interface Girdi {
  yazi: ProgramYazisi;
  /** Kutu açıldığındaki yazı. null: bu haftanın yazısı kutuda hiç görülmedi. */
  temel: ProgramYazisi | null;
  /** Değişecek haftanın şimdiki hali. null: yeni hafta açılıyor. */
  hafta: Hafta | null;
  gorevler: Gorev[];
  konular: Konu[];
  kimlikUret: () => string;
}

const icerik = (g: YaziGorevi): string =>
  JSON.stringify([g.sira, g.ders, g.ad, g.tur, g.yer, g.tahmini, g.hedefSoru, g.not]);

/** Önce adı ve dersi, sonra yalnız adı aynı olan görevler eşlenir. */
function esle(satirlar: YaziGorevi[], gorevler: Gorev[]): Map<YaziGorevi, Gorev> {
  const esler = new Map<YaziGorevi, Gorev>();
  const kalan = new Set(gorevler);
  const anahtarlar: ((g: { ad: string; ders: string }) => string)[] = [
    (g) => `${adAnahtari(g.ad)}|${adAnahtari(g.ders)}`,
    (g) => adAnahtari(g.ad),
  ];
  // Birebir aynı satır önce kendi görevini bulur; aynı adlı iki görev birbirine karışmaz.
  for (const anahtar of [icerik as (g: never) => string, ...(anahtarlar as ((g: never) => string)[])]) {
    for (const s of satirlar) {
      if (esler.has(s)) continue;
      const g = [...kalan].find((x) => anahtar(x as never) === anahtar(s as never));
      if (!g) continue;
      esler.set(s, g);
      kalan.delete(g);
    }
  }
  return esler;
}

export function degisiklikHesapla({ yazi, temel, hafta, gorevler, konular, kimlikUret }: Girdi): Degisiklik {
  const tarihler = yazi.hafta ?? hafta!;
  const tam = yazi.hafta !== null;
  const eskiGunler = hafta?.gunler ?? {};
  const yeni: HaftaVerisi = {
    baslangic: tarihler.baslangic,
    bitis: tarihler.bitis,
    gunler: {},
    gorevler: {},
    konular: {},
    kurallar: '',
    kaynaklar: '',
  };
  const ozet: Ozet = {
    ...{ gun: 0, gorev: 0, dakika: 0, soru: 0 },
    ...{ eklenen: [], degisen: [], silinen: [], ekstraKalan: [], silinenKonular: [], cakisan: [], cikanGunler: [] },
  };
  const silinecek: Ilerleme[] = [];
  /** Plan belgesinde olmayan ama ekranda kalan Ekstra'lar; özetin toplamına girer. */
  const plansizKalan: Gorev[] = [];

  const planaKoy = (id: string, gun: string, { sira, no, ders, ad, tur, yer, tahmini, hedefSoru, not }: YaziGorevi) => {
    yeni.gorevler[id] = { gun, sira, no, ders, ad, tur, yer, tahmini, hedefSoru, not };
  };
  const oldugugibi = (g: Gorev, no = g.no) => {
    if (g.planda) planaKoy(g.id, g.gun, { ...g, no });
    else plansizKalan.push(g);
  };

  function gunuUygula(gun: string) {
    const satirlar = yazi.gunler.find((x) => x.gun === gun)?.gorevler ?? [];
    const temeli = temel?.gunler.find((x) => x.gun === gun)?.gorevler ?? [];
    const simdiki = gorevler.filter((g) => g.gun === gun);
    const temeldeki = new Set(temeli.map(icerik));
    const temelEsleri = new Set(esle(temeli, simdiki).values());
    const esler = esle(satirlar, simdiki);

    for (const s of satirlar) {
      const g = esler.get(s);
      const dokunuldu = !temel || !temeldeki.has(icerik(s));
      if (!g) {
        // Dokunulmamış satırın görevi yoksa başka cihazda taşınmış ya da çıkarılmıştır; geri getirilmez.
        if (!dokunuldu) continue;
        planaKoy(kimlikUret(), gun, s);
        ozet.eklenen.push(s.ad);
      } else if (!dokunuldu || icerik(s) === icerik(g)) {
        oldugugibi(g, s.no);
      } else {
        planaKoy(g.id, gun, s);
        ozet.degisen.push(s.ad);
        if (temel && !temeldeki.has(icerik(g))) ozet.cakisan.push(s.ad);
      }
    }
    const eslenen = new Set(esler.values());
    for (const g of simdiki) {
      if (eslenen.has(g)) continue;
      // Kutu açıldıktan sonra başka cihazda eklenmiş ya da bu güne taşınmış: dokunulmaz.
      if (temel && !temelEsleri.has(g)) {
        oldugugibi(g);
        continue;
      }
      if (temel && !temeldeki.has(icerik(g))) ozet.cakisan.push(g.ad);
      if (emekVar(g)) {
        oldugugibi({ ...g, tur: 'ekstra' });
        ozet.ekstraKalan.push(g.ad);
      } else {
        ozet.silinen.push(g.ad);
        if (g.kayit) silinecek.push(g.kayit);
      }
    }
  }

  const yazilan = new Set(yazi.gunler.map((g) => g.gun));
  const mevcutGunler = hafta ? haftaninGunleri(hafta, gorevler) : [];
  for (const gun of new Set([...yazilan, ...mevcutGunler])) {
    const eskiEnAz = eskiGunler[gun];
    const yazidaki = yazi.gunler.find((g) => g.gun === gun);
    const temeldekiGun = temel?.gunler.find((g) => g.gun === gun);
    if (yazidaki) {
      const dokunuldu = !temel || !temeldekiGun || temeldekiGun.enAz !== yazidaki.enAz;
      // Yalnız bir gün yapıştırıldıysa ve "en az" yazılmadıysa eskisi kalır.
      const yeniEnAz = yazidaki.enAz ?? (tam ? null : (eskiEnAz ?? null));
      yeni.gunler[gun] = dokunuldu ? yeniEnAz : (eskiEnAz ?? null);
      if (hafta && yeni.gunler[gun] !== (eskiEnAz ?? null)) {
        const ad = `${gunYaz(gun)} "en az" süresi`;
        ozet.degisen.push(ad);
        if (temeldekiGun && (temeldekiGun.enAz ?? null) !== (eskiEnAz ?? null)) ozet.cakisan.push(ad);
      }
      gunuUygula(gun);
    } else if (!tam || (temel && !temeldekiGun)) {
      if (eskiEnAz !== undefined) yeni.gunler[gun] = eskiEnAz;
      gorevler.filter((g) => g.gun === gun).forEach((g) => oldugugibi(g));
    } else {
      ozet.cikanGunler.push(gun);
      gunuUygula(gun);
    }
  }

  konulariUygula();
  for (const [bolum, ad] of [['kurallar', 'KURALLAR'], ['kaynaklar', 'KAYNAKLAR']] as const) {
    const eski = hafta?.[bolum] ?? '';
    const yazidaki = yazi[bolum] ?? (tam ? '' : null);
    const temeldeki = temel ? (temel[bolum] ?? '') : null;
    if (yazidaki === null || yazidaki === temeldeki) yeni[bolum] = eski;
    else {
      yeni[bolum] = yazidaki;
      if (hafta && yazidaki !== eski) ozet.degisen.push(ad);
      if (temeldeki !== null && eski !== temeldeki && eski !== yazidaki) ozet.cakisan.push(ad);
    }
  }

  function konulariUygula() {
    const satirlar = yazi.konular ?? (tam ? [] : null);
    if (!satirlar) {
      for (const k of konular) yeni.konular[k.id] = { sira: k.sira, ad: k.ad };
      return;
    }
    const temeldeki = temel && new Set((temel.konular ?? []).map(adAnahtari));
    const kalan = [...konular];
    let sira = 0;
    for (const ad of satirlar) {
      const i = kalan.findIndex((k) => adAnahtari(k.ad) === adAnahtari(ad));
      if (i >= 0) {
        const [k] = kalan.splice(i, 1);
        yeni.konular[k!.id] = { sira: sira++, ad };
      } else if (!temeldeki?.has(adAnahtari(ad))) {
        yeni.konular[kimlikUret()] = { sira: sira++, ad };
        ozet.eklenen.push(ad);
      }
    }
    for (const k of kalan) {
      if (temeldeki && !temeldeki.has(adAnahtari(k.ad))) yeni.konular[k.id] = { sira: sira++, ad: k.ad };
      else {
        ozet.silinenKonular.push(k.ad);
        if (k.kayit) silinecek.push(k.kayit);
      }
    }
  }

  const sonGorevler: PlanGorevi[] = [...Object.values(yeni.gorevler), ...plansizKalan];
  ozet.gun = haftaninGunleri(yeni, sonGorevler).length;
  ozet.gorev = sonGorevler.length;
  ozet.dakika = sonGorevler.reduce((t, g) => t + (g.tahmini ?? 0), 0);
  ozet.soru = sonGorevler.reduce((t, g) => t + (g.hedefSoru ?? 0), 0);

  return {
    kimlik: haftaKimligi(yeni),
    eski: hafta,
    yeni,
    silinecek,
    degisti: !hafta || silinecek.length > 0 || programYaz(yeni, sonGorevler) !== programYaz(hafta, gorevler),
    ozet,
  };
}
