import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { bugunTarihi } from './deneme';
import { db } from './firebase';
import { ilerlemeleriUnut, type ProgramGirdisi } from './gunluk';
import {
  elleDuzelt,
  emekGunu,
  emekVar,
  haftaKimligi,
  sifirlandi,
  tarihEkle,
  type ElleEmek,
  type Gorev,
  type Hafta,
  type HaftaVerisi,
  type Ilerleme,
  type Konu,
} from './program';
import type { Degisiklik } from './programDegisikligi';
import { gonder, yeniKimlik, type Yazim } from './yazma';

const haftaBelgesi = (uid: string, id: string) => doc(db, 'kullanicilar', uid, 'haftalar', id);
const ilerlemeler = (uid: string) => collection(db, 'kullanicilar', uid, 'ilerleme');
const ilerlemeBelgesi = (uid: string, id: string) => doc(db, 'kullanicilar', uid, 'ilerleme', id);

function belgeye<T extends { id: string }>({ id: _, ...alanlar }: T) {
  return alanlar;
}

// ---- Okuma ----

export function haftalariDinle(
  uid: string,
  al: (liste: Hafta[], onbellekten: boolean) => void,
  hata: (e: Error) => void,
) {
  return onSnapshot(
    collection(db, 'kullanicilar', uid, 'haftalar'),
    { includeMetadataChanges: true },
    (s) =>
      al(
        s.docs
          .map((d) => ({ ...(d.data() as Omit<Hafta, 'id'>), id: d.id }))
          .filter((h) => h.durum === 'tamam')
          .sort((a, b) => a.baslangic.localeCompare(b.baslangic) || a.bitis.localeCompare(b.bitis)),
        s.metadata.fromCache,
      ),
    hata,
  );
}

export function ilerlemeleriDinle(
  uid: string,
  haftaId: string,
  al: (liste: Ilerleme[], onbellekten: boolean) => void,
  hata: (e: Error) => void,
) {
  return onSnapshot(
    query(ilerlemeler(uid), where('hafta', '==', haftaId)),
    { includeMetadataChanges: true },
    (s) =>
      al(
        s.docs
          .map((d) => ({ ...(d.data() as DocumentData as Omit<Ilerleme, 'id'>), id: d.id }))
          .filter((i) => i.durum === 'tamam'),
        s.metadata.fromCache,
      ),
    hata,
  );
}

// ---- Görevin emeği ----

function ilerlemeKaydet(uid: string, i: Ilerleme, dk: number, soru: number): Promise<boolean> {
  const belge = ilerlemeBelgesi(uid, i.id);
  const islem = i.onceki === '' ? setDoc(belge, belgeye(i)) : updateDoc(belge, belgeye(i));
  return gonder(uid, { tur: 'yaz', ilerleme: i, dk, soru }, islem);
}

/** Görevin ilk işaretinde belgesi oluşur; sonra aynı belge güncellenir. */
function ilerlemesi(g: Gorev, degisen: Partial<Ilerleme>): Ilerleme {
  const { id, hafta, gun, sira, ders, ad, yer, tahmini, hedefSoru, not, yapildi, kayit } = g;
  return {
    ...{ id, hafta, tur: 'gorev' as const, gun, sira, ders, ad, yer, tahmini, hedefSoru, not, yapildi },
    yapildigiGun: kayit?.yapildigiGun ?? '',
    elle: kayit?.elle ?? {},
    ...degisen,
    durum: 'tamam',
    surum: yeniKimlik(),
    onceki: kayit?.surum ?? '',
  };
}

export function gorevIsaretle(uid: string, g: Gorev, yapildi: boolean): Promise<boolean> {
  return ilerlemeKaydet(uid, ilerlemesi(g, { yapildi, yapildigiGun: yapildi ? bugunTarihi() : '' }), g.gercek, g.cozulen);
}

/** Sonucu sorularak biten iş: çözülen sorunun toplamı yazılır, kutusu işaretlenir. */
export function gorevBitir(uid: string, g: Gorev, soru: number): void {
  const bugun = bugunTarihi();
  const elle = elleDuzelt(g, g.gercek, soru, emekGunu(g, bugun), sifirlandi(g));
  void ilerlemeKaydet(uid, ilerlemesi(g, { yapildi: true, yapildigiGun: bugun, elle }), g.gercek, soru);
}

export function emegiDuzelt(uid: string, g: Gorev, elle: Record<string, ElleEmek>, dk: number, soru: number): void {
  void ilerlemeKaydet(uid, ilerlemesi(g, { elle }), dk, soru);
}

/** Kronometre kaydıyla birlikte tek seferde gönderilen görev düzeltmesi: kayıt reddedilirse bu da olmaz. */
export function birlikteDuzelt(uid: string, g: Gorev, elle: Record<string, ElleEmek>, dk: number, soru: number): Yazim {
  const i = ilerlemesi(g, { elle });
  return {
    girdi: { tur: 'yaz', ilerleme: i, dk, soru, sessiz: true },
    ekle: (yazim) => yazim.update(ilerlemeBelgesi(uid, i.id), belgeye(i)),
  };
}

export function konuIsaretle(uid: string, k: Konu, yapildi: boolean): Promise<boolean> {
  const i: Ilerleme = {
    ...{ id: k.id, hafta: k.hafta, tur: 'konu', gun: '', sira: k.sira, ders: '', ad: k.ad, yer: 'ev' },
    ...{ tahmini: null, hedefSoru: null, not: '', yapildi, elle: {}, durum: 'tamam' },
    yapildigiGun: yapildi ? bugunTarihi() : '',
    surum: yeniKimlik(),
    onceki: k.kayit?.surum ?? '',
  };
  return ilerlemeKaydet(uid, i, 0, 0);
}

export type EkstraVerisi = Pick<Ilerleme, 'hafta' | 'gun' | 'sira' | 'ders' | 'ad' | 'tahmini'> &
  /** `id`: silinmiş görev, kendi kronometre kayıtlarıyla yeniden açılıyorsa. */
  Partial<Pick<Ilerleme, 'id' | 'yer' | 'hedefSoru' | 'not' | 'yapildi' | 'yapildigiGun' | 'elle'>>;

/** Programda olmayan iş. Plan belgesine dokunmaz; öbür cihazdaki yazı düzenlemesiyle çakışmaz. */
export function ekstraEkle(uid: string, veri: EkstraVerisi, dk = 0, soru = 0): void {
  const i: Ilerleme = {
    ...{ id: yeniKimlik(), yer: 'ev', hedefSoru: null, not: '', yapildi: false, yapildigiGun: '', elle: {} },
    ...veri,
    ...{ tur: 'gorev', durum: 'tamam', surum: yeniKimlik(), onceki: '' },
  };
  void ilerlemeKaydet(uid, i, dk, soru);
}

// ---- Plan ----

const yeniHal = (eski: Hafta, degisen: Partial<HaftaVerisi>): Hafta => ({
  ...eski,
  ...degisen,
  surum: yeniKimlik(),
  onceki: eski.surum,
});

function programGirdisi(tur: 'yaz' | 'sil', h: Hafta, ek: Partial<ProgramGirdisi> = {}): ProgramGirdisi {
  const { id, baslangic, bitis, surum, onceki } = h;
  return { tur, program: { id, baslangic, bitis, surum, onceki }, metin: null, temel: null, aciklama: null, ...ek };
}

/** İşaretler ve silmeler plan ile birlikte gider: plan reddedilirse hiçbiri olmaz. */
export function programKaydet(uid: string, d: Degisiklik, metin: string, temel: string | null): void {
  const h: Hafta = d.eski
    ? yeniHal(d.eski, d.yeni)
    : { ...d.yeni, id: haftaKimligi(d.yeni), durum: 'tamam', surum: yeniKimlik(), onceki: '' };
  const yazim = writeBatch(db);
  if (d.eski) yazim.update(haftaBelgesi(uid, h.id), belgeye(h));
  else yazim.set(haftaBelgesi(uid, h.id), belgeye(h));
  for (const i of d.silinecek) {
    yazim.update(ilerlemeBelgesi(uid, i.id), { durum: 'siliniyor', surum: yeniKimlik(), onceki: i.surum });
  }
  const islemler = [yazim.commit()];
  if (d.silinecek.length > 0) {
    const silme = writeBatch(db);
    for (const i of d.silinecek) silme.delete(ilerlemeBelgesi(uid, i.id));
    islemler.push(silme.commit());
    ilerlemeleriUnut(uid, d.silinecek.map((i) => i.id));
  }
  void gonder(uid, programGirdisi('yaz', h, { metin, temel }), Promise.all(islemler));
}

/** Yarın hangi haftada? Bu haftanın içindeyse o; değilse yarını içeren öbür hafta. */
export function yarininHaftasi(haftalar: Hafta[], h: Hafta, bugun: string): Hafta | null {
  const yarin = tarihEkle(bugun, 1);
  const icinde = (x: Hafta) => x.baslangic <= yarin && yarin <= x.bitis;
  return icinde(h) ? h : (haftalar.filter(icinde).at(-1) ?? null);
}

/** Emek verilmiş iş öbür haftaya taşınınca burada "Ekstra" kalır; ikinci kez taşınırsa orada iki tane olurdu. */
export function tasinmisMi(g: Gorev, h: Hafta, hedef: Hafta, bugun: string): boolean {
  if (hedef.id === h.id || g.tur !== 'ekstra' || !emekVar(g)) return false;
  const gun = tarihEkle(bugun, 1);
  return Object.values(hedef.gorevler).some((x) => x.gun === gun && x.ad === g.ad && x.ders === g.ders);
}

/** Görevi yarına taşır. Verilmiş emek çalışıldığı günde kalır. */
export function yarinaTasi(uid: string, g: Gorev, h: Hafta, hedef: Hafta, bugun: string): Promise<boolean> {
  const gun = tarihEkle(bugun, 1);
  const { sira, ders, ad, tur, yer, tahmini, hedefSoru, not } = g;
  const plan = { gun, sira, no: 900, ders, ad, tur, yer, tahmini, hedefSoru, not };
  const aciklama = `"${ad}" yarına taşınamadı.`;
  const yazim = writeBatch(db);

  if (hedef.id === h.id) {
    if (!g.planda) return ilerlemeKaydet(uid, ilerlemesi(g, { gun }), g.gercek, g.cozulen);
    const yeni = yeniHal(h, { gorevler: { ...h.gorevler, [g.id]: plan } });
    yazim.update(haftaBelgesi(uid, h.id), belgeye(yeni));
    const isaret = g.kayit && ilerlemesi(g, { gun });
    if (isaret) yazim.update(ilerlemeBelgesi(uid, g.id), belgeye(isaret));
    const islem = yazim.commit();
    // İşaretin yeni damgası da günlüğe girer; yoksa bekleyen eski işaret reddedilmiş sanılırdı.
    if (isaret) void gonder(uid, { tur: 'yaz', ilerleme: isaret, dk: g.gercek, soru: g.cozulen, sessiz: true }, islem);
    return gonder(uid, programGirdisi('yaz', yeni, { aciklama }), islem);
  }

  // Yarın öbür haftada: görev orada açılır. Emek verilmişse bu haftada da kalır; ama planı yeni haftaya
  // geçtiği için burada "Ekstra" olur, yoksa aynı iş iki haftanın planında birden sayılırdı.
  const yeniHedef = yeniHal(hedef, { gorevler: { ...hedef.gorevler, [yeniKimlik()]: plan } });
  yazim.update(haftaBelgesi(uid, hedef.id), belgeye(yeniHedef));
  let yeniEski: Hafta | null = null;
  const { [g.id]: eskiPlan, ...kalan } = h.gorevler;
  if (eskiPlan && (!emekVar(g) || tur !== 'ekstra')) {
    yeniEski = yeniHal(h, { gorevler: emekVar(g) ? { ...kalan, [g.id]: { ...eskiPlan, tur: 'ekstra' } } : kalan });
    yazim.update(haftaBelgesi(uid, h.id), belgeye(yeniEski));
  }
  if (!emekVar(g) && g.kayit) {
    yazim.update(ilerlemeBelgesi(uid, g.id), { durum: 'siliniyor', surum: yeniKimlik(), onceki: g.kayit.surum });
    ilerlemeleriUnut(uid, [g.id]);
  }
  const islemler = [yazim.commit()];
  if (!emekVar(g) && g.kayit) islemler.push(deleteDoc(ilerlemeBelgesi(uid, g.id)));
  const islem = Promise.all(islemler);
  // Eski haftanın damgası da günlüğe girer; yoksa o haftanın bekleyen yazısı reddedilmiş sanılırdı.
  if (yeniEski) void gonder(uid, programGirdisi('yaz', yeniEski, { sessiz: true }), islem);
  return gonder(uid, programGirdisi('yaz', yeniHedef, { aciklama }), islem);
}

/**
 * Önce plan silinir; sunucu kabul edince işaretler de silinir. Plan bayat ekrandan silinmek
 * istendiyse sunucu reddeder ve işaretlere hiç dokunulmaz.
 */
export async function haftayiSil(uid: string, h: Hafta, kayitlar: Ilerleme[]): Promise<void> {
  const isaret = yeniHal(h, {});
  const belge = haftaBelgesi(uid, h.id);
  const silme = Promise.all([updateDoc(belge, { ...belgeye(isaret), durum: 'siliniyor' }), deleteDoc(belge)]);
  if (!(await gonder(uid, programGirdisi('sil', isaret), silme))) return;
  ilerlemeleriUnut(uid, kayitlar.map((i) => i.id));
  for (const i of kayitlar) {
    const b = ilerlemeBelgesi(uid, i.id);
    updateDoc(b, { durum: 'siliniyor', surum: yeniKimlik(), onceki: i.surum }).catch((e) => console.warn(e));
    deleteDoc(b).catch((e) => console.warn(e));
  }
}
