import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';

const KOD = 'deneme-kodu-123';
const DEPODAKI = readFileSync('firestore.rules', 'utf8');
const kodla = (kod: string) => {
  const metin = DEPODAKI.replace("return 'KODUN';", `return '${kod}';`);
  if (metin === DEPODAKI) throw new Error('Kural metninde KODUN satırı yok');
  return metin;
};
let ortam: RulesTestEnvironment;

beforeAll(async () => {
  ortam = await initializeTestEnvironment({
    projectId: 'demo-yks-kurallar',
    firestore: { rules: kodla(KOD) },
  });
});
afterAll(() => ortam.cleanup());
beforeEach(async () => {
  await ortam.clearFirestore();
  await sunucuda('kullanicilar/ali', { alan: 'sayisal', davetKodu: KOD, olusturma: Timestamp.now() });
  await sunucuda('kullanicilar/veli', { alan: 'dil', davetKodu: KOD, olusturma: Timestamp.now() });
});

const sunucuda = (yol: string, veri: object) =>
  ortam.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore() as never, yol), veri));
const db = (uid: string) => ortam.authenticatedContext(uid).firestore() as never;
const girissiz = () => ortam.unauthenticatedContext().firestore() as never;

const t = (saat: number) => Timestamp.fromMillis(Date.parse('2027-01-10T00:00:00Z') + saat * 3_600_000);
const acik = { dersId: 'ayt-fizik', baslangic: t(10), bitis: null, durum: 'acik', surum: 'A', onceki: '' };
const YOL = 'kullanicilar/ali/oturumlar/o1';
const profil = (kod: unknown) => ({ alan: 'sayisal', davetKodu: kod, olusturma: serverTimestamp() });

it('doğru davet koduyla üyelik açılır', async () => {
  await assertSucceeds(setDoc(doc(db('yeni'), 'kullanicilar/yeni'), profil(KOD)));
});

it('yanlış, boş ya da eksik kodla üyelik açılmaz', async () => {
  for (const kod of ['yanlis-kod-123', '', null, 5]) {
    await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni'), profil(kod)));
  }
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni'), { alan: 'sayisal', olusturma: serverTimestamp() }));
});

it('kodda büyük/küçük harf ve uçtaki boşluk fark etmez', async () => {
  for (const [i, kod] of ['Deneme-Kodu-123', ' DENEME-KODU-123 '].entries()) {
    await assertSucceeds(setDoc(doc(db(`yeni${i}`), `kullanicilar/yeni${i}`), profil(kod)));
  }
});

/** Kural metnini verilen haliyle ayrı bir projeye yükler ve kodu dener. */
async function baskaMetinleDene(projectId: string, rules: string, kod: string) {
  const baska = await initializeTestEnvironment({ projectId, firestore: { rules } });
  try {
    const yeni = baska.authenticatedContext('yeni').firestore() as never;
    return await setDoc(doc(yeni, 'kullanicilar/yeni'), profil(kod)).then(
      () => 'kabul',
      (e: { code: string }) => e.code,
    );
  } finally {
    await baska.clearFirestore();
    await baska.cleanup();
  }
}

it('kod yazılmadan ya da kısa kodla yayınlanırsa kimse üye olamaz', async () => {
  expect(await baskaMetinleDene('demo-yks-hazir', DEPODAKI, 'KODUN')).toBe('permission-denied');
  expect(await baskaMetinleDene('demo-yks-kisa', kodla('yks2027'), 'yks2027')).toBe('permission-denied');
  // Aynı yol, 8 karakterlik kodla açılır: yukarıdakiler gerçekten kod yüzünden reddedildi.
  expect(await baskaMetinleDene('demo-yks-sekiz', kodla('yks20277'), 'yks20277')).toBe('kabul');
});

it('özel karakterli ve büyük harfli kod da çalışır', async () => {
  expect(await baskaMetinleDene('demo-yks-ozel', kodla('Yks2027!Kod.x?'), 'Yks2027!Kod.x?')).toBe('kabul');
  expect(await baskaMetinleDene('demo-yks-i', kodla('ISIK2027'), 'isik2027')).toBe('kabul');
});

it('tanımlı olmayan yerler okunamaz ve yazılamaz (eski davet kodu belgesi dahil)', async () => {
  await sunucuda('ayarlar/davet', { kod: 'eski-davet-kodu' });
  await assertFails(getDoc(doc(db('ali'), 'ayarlar/davet')));
  await assertFails(setDoc(doc(db('ali'), 'ayarlar/davet'), { kod: 'benim-kodum-1' }));
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni'), profil('eski-davet-kodu')));
});

it('bilinmeyen alan, fazladan bilgi, başkası adına üyelik ve profil değişikliği reddedilir', async () => {
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni'), { ...profil(KOD), alan: 'baska' }));
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni'), { ...profil(KOD), yonetici: true }));
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/baskasi'), profil(KOD)));
  await assertFails(updateDoc(doc(db('ali'), 'kullanicilar/ali'), { alan: 'dil' }));
  await assertFails(deleteDoc(doc(db('ali'), 'kullanicilar/ali')));
});

it('üye olmayan kayıt yazamaz', async () => {
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni/oturumlar/o1'), acik));
  await assertFails(setDoc(doc(girissiz(), YOL), acik));
});

it('herkes yalnızca kendi kayıtlarını görür ve değiştirir', async () => {
  await assertSucceeds(setDoc(doc(db('ali'), YOL), acik));
  await assertSucceeds(getDocs(collection(db('ali'), 'kullanicilar/ali/oturumlar')));

  await assertFails(getDoc(doc(db('veli'), YOL)));
  await assertFails(getDocs(collection(db('veli'), 'kullanicilar/ali/oturumlar')));
  await assertFails(getDoc(doc(db('veli'), 'kullanicilar/ali')));
  await assertFails(getDocs(collection(db('veli'), 'kullanicilar')));
  await assertFails(setDoc(doc(db('veli'), 'kullanicilar/ali/oturumlar/o2'), acik));
  await assertFails(updateDoc(doc(db('veli'), YOL), { ...acik, surum: 'B', onceki: 'A' }));
  await assertFails(deleteDoc(doc(db('veli'), YOL)));
  await assertFails(getDoc(doc(girissiz(), YOL)));
});

it('başlat, durdur, düzelt zinciri geçer', async () => {
  const b = doc(db('ali'), YOL);
  await assertSucceeds(setDoc(b, acik));
  await assertSucceeds(updateDoc(b, { ...acik, bitis: t(14), durum: 'onay', surum: 'B', onceki: 'A' }));
  await assertSucceeds(updateDoc(b, { ...acik, bitis: t(12), durum: 'tamam', surum: 'C', onceki: 'B' }));
});

it('bayat ekrandan gelen art arda iki değişiklik de doğru kaydı ezemez', async () => {
  await sunucuda(YOL, { ...acik, bitis: t(11), durum: 'tamam', surum: 'B', onceki: 'A' });
  const b = doc(db('ali'), YOL);
  await assertFails(updateDoc(b, { ...acik, bitis: t(12), durum: 'tamam', surum: 'X', onceki: 'A' }));
  await assertFails(updateDoc(b, { ...acik, bitis: t(12), durum: 'tamam', surum: 'Y', onceki: 'X' }));
  await assertFails(updateDoc(b, { bitis: t(12) }));
  await ortam.withSecurityRulesDisabled(async (c) => {
    const son = await getDoc(doc(c.firestore() as never, YOL));
    expect((son.data() as unknown as { bitis: Timestamp }).bitis.toMillis()).toBe(t(11).toMillis());
  });
});

it('silme: işaretlenince silinir, işaretsiz ya da bayat işaretle silinmez', async () => {
  const b = doc(db('ali'), YOL);
  await sunucuda(YOL, { ...acik, bitis: t(11), durum: 'tamam', surum: 'B', onceki: 'A' });
  await assertFails(deleteDoc(b));
  await assertFails(updateDoc(b, { ...acik, durum: 'siliniyor', surum: 'X', onceki: 'A' }));
  await assertFails(deleteDoc(b));

  await assertSucceeds(updateDoc(b, { ...acik, bitis: t(11), durum: 'siliniyor', surum: 'C', onceki: 'B' }));
  await assertFails(deleteDoc(doc(db('veli'), YOL)));
  await assertSucceeds(deleteDoc(b));
  // Yanıtı kaybolup yinelenen silme de sorun çıkarmaz.
  await assertSucceeds(deleteDoc(b));
});

it('bağlantı koptuğu için yinelenen aynı yazma reddedilmez', async () => {
  const b = doc(db('ali'), YOL);
  const son = { ...acik, bitis: t(11), durum: 'tamam', surum: 'B', onceki: 'A' };
  await assertSucceeds(setDoc(b, acik));
  await assertSucceeds(setDoc(b, acik));
  await assertSucceeds(updateDoc(b, son));
  await assertSucceeds(updateDoc(b, son));
  // Aynı damgayla başka içerik yinelenen yazma sayılmaz.
  await assertFails(updateDoc(b, { ...son, bitis: t(12) }));
});

it('silinmiş kayıt eski bir değişiklikle geri gelmez', async () => {
  await assertFails(updateDoc(doc(db('ali'), YOL), { ...acik, surum: 'B', onceki: 'A' }));
});

it('saati ters kayıt onay bekleyen olarak kabul, tamam olarak reddedilir', async () => {
  const b = doc(db('ali'), YOL);
  await assertSucceeds(setDoc(b, acik));
  await assertFails(updateDoc(b, { ...acik, bitis: t(9), durum: 'tamam', surum: 'B', onceki: 'A' }));
  await assertSucceeds(updateDoc(b, { ...acik, bitis: t(9), durum: 'onay', surum: 'B', onceki: 'A' }));
});

it('saati ileri ya da geri cihazın kaydı reddedilmez', async () => {
  await assertSucceeds(setDoc(doc(db('ali'), YOL), { ...acik, baslangic: t(24 * 3000) }));
  await assertSucceeds(setDoc(doc(db('ali'), 'kullanicilar/ali/oturumlar/o2'), { ...acik, baslangic: t(-24 * 3000) }));
});

it('bozuk kayıt reddedilir', async () => {
  const b = doc(db('ali'), YOL);
  const { dersId: _, ...derssiz } = acik;
  const bozuklar: object[] = [
    derssiz,
    { ...acik, dersId: '' },
    { ...acik, dersId: 'x'.repeat(41) },
    { ...acik, baslangic: 'dün' },
    { ...acik, bitis: t(11) },
    { ...acik, durum: 'tamam' },
    { ...acik, durum: 'baska' },
    { ...acik, fazla: 1 },
    { ...acik, surum: '' },
  ];
  for (const k of bozuklar) await assertFails(setDoc(b, k));
});

const D_YOL = 'kullanicilar/ali/denemeler/d1';
const deneme = {
  tur: 'tyt',
  tarih: '2027-01-10',
  ad: 'Örnek deneme',
  sure: 165,
  not: '',
  sonuclar: { turkce: { d: 30, y: 6, b: 4 }, geometri: { d: 4, y: 1, b: 5 } },
  durum: 'tamam',
  surum: 'A',
  onceki: '',
};

it('deneme: ekle, düzelt, işaretle, sil zinciri geçer', async () => {
  const belge = doc(db('ali'), D_YOL);
  await assertSucceeds(setDoc(belge, deneme));
  await assertSucceeds(updateDoc(belge, { ad: 'Yeni ad', sure: null, surum: 'B', onceki: 'A' }));
  await assertFails(deleteDoc(belge));
  await assertSucceeds(updateDoc(belge, { durum: 'siliniyor', surum: 'C', onceki: 'B' }));
  await assertSucceeds(deleteDoc(belge));
  await assertSucceeds(deleteDoc(belge));
});

it('deneme: bayat ekrandan gelen değişiklik ve silme reddedilir, yinelenen yazma geçer', async () => {
  const belge = doc(db('ali'), D_YOL);
  await sunucuda(D_YOL, { ...deneme, surum: 'B', onceki: 'A' });
  await assertFails(updateDoc(belge, { ad: 'Bayat', surum: 'X', onceki: 'A' }));
  await assertFails(updateDoc(belge, { durum: 'siliniyor', surum: 'X', onceki: 'A' }));
  await assertFails(setDoc(belge, deneme));
  await assertSucceeds(setDoc(belge, { ...deneme, surum: 'B', onceki: 'A' }));
});

it('denemeleri yalnızca sahibi görür ve değiştirir; üye olmayan yazamaz', async () => {
  await sunucuda(D_YOL, deneme);
  await assertSucceeds(getDocs(collection(db('ali'), 'kullanicilar/ali/denemeler')));
  for (const baskasi of [db('veli'), girissiz()]) {
    await assertFails(getDoc(doc(baskasi, D_YOL)));
    await assertFails(getDocs(collection(baskasi, 'kullanicilar/ali/denemeler')));
    await assertFails(setDoc(doc(baskasi, 'kullanicilar/ali/denemeler/d2'), deneme));
    await assertFails(updateDoc(doc(baskasi, D_YOL), { ad: 'x', surum: 'B', onceki: 'A' }));
    await assertFails(deleteDoc(doc(baskasi, D_YOL)));
  }
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni/denemeler/d1'), deneme));
});

it('bozuk deneme reddedilir', async () => {
  const bozuk = [
    { tur: 'lgs' },
    { tarih: '10.01.2027' },
    { ad: '' },
    { ad: 'a'.repeat(101) },
    { sure: 0 },
    { sure: '165' },
    { not: 'a'.repeat(2001) },
    { sonuclar: {} },
    { sonuclar: { muzik: { d: 1, y: 1, b: 1 } } },
    { durum: 'acik' },
    { surum: '' },
    { onceki: 'Z' },
    { fazla: 1 },
  ];
  for (const b of bozuk) await assertFails(setDoc(doc(db('ali'), D_YOL), { ...deneme, ...b }));
  const { not: _, ...eksik } = deneme;
  await assertFails(setDoc(doc(db('ali'), D_YOL), eksik));
  // Uygulamanın yazabileceği en dolu deneme geçer.
  const dersler = ['turkce', 'sosyal', 'matematik', 'fen', 'temel-matematik', 'geometri', 'fizik', 'kimya', 'biyoloji'];
  const sonuclar = Object.fromEntries(dersler.map((d) => [d, { d: 500, y: 0, b: 0 }]));
  const dolu = { ...deneme, tur: 'tyt-brans', ad: 'a'.repeat(100), not: 'ş'.repeat(2000), sure: 1440, sonuclar };
  await assertSucceeds(setDoc(doc(db('ali'), D_YOL), dolu));
  await assertSucceeds(updateDoc(doc(db('ali'), D_YOL), { durum: 'siliniyor', surum: 'B', onceki: 'A' }));
});

const H_ID = '2027-01-02_2027-01-09';
const H_YOL = `kullanicilar/ali/haftalar/${H_ID}`;
const planGorevi = (ek: object = {}) => ({
  gun: '2027-01-04',
  sira: 1,
  no: 0,
  ders: 'Fizik',
  ad: 'Örnek test',
  tur: 'hedef',
  yer: 'ev',
  tahmini: 45,
  hedefSoru: 25,
  not: '',
  ...ek,
});
const hafta = {
  baslangic: '2027-01-02',
  bitis: '2027-01-09',
  gunler: { '2027-01-04': 120 },
  gorevler: { g1: planGorevi() },
  konular: { k1: { sira: 0, ad: 'Örnek konu' } },
  kurallar: 'Örnek kural',
  kaynaklar: '',
  durum: 'tamam',
  surum: 'A',
  onceki: '',
};
const I_YOL = 'kullanicilar/ali/ilerleme/g1';
const ilerleme = {
  hafta: H_ID,
  tur: 'gorev',
  gun: '2027-01-04',
  sira: 1,
  ders: 'Fizik',
  ad: 'Örnek test',
  yer: 'ev',
  tahmini: 45,
  hedefSoru: 25,
  not: '',
  yapildi: true,
  yapildigiGun: '2027-01-05',
  elle: { '2027-01-04': { dk: 30, soru: 10 } },
  durum: 'tamam',
  surum: 'A',
  onceki: '',
};

it('göreve bağlı kronometre kaydı ve sorusu geçer; bozuk bağ geçmez', async () => {
  const b = doc(db('ali'), YOL);
  const bagli = { ...acik, gorev: `${H_ID}/g1` };
  await assertSucceeds(setDoc(b, bagli));
  await assertSucceeds(updateDoc(b, { ...acik, bitis: t(11), durum: 'tamam', surum: 'B', onceki: 'A' }));
  await assertSucceeds(updateDoc(b, { soru: 20, surum: 'C', onceki: 'B' }));
  await assertSucceeds(getDocs(query(collection(db('ali'), 'kullanicilar/ali/oturumlar'), where('gorev', '>=', H_ID))));
  const c = doc(db('ali'), 'kullanicilar/ali/oturumlar/o2');
  // Uygulamanın kabul ettiği en uzun ders adı kurala da uyar.
  await assertSucceeds(setDoc(c, { ...bagli, dersId: 'ş'.repeat(40) }));
  for (const ek of [{ gorev: '' }, { gorev: 5 }, { gorev: 'x'.repeat(101) }, { soru: -1 }, { soru: '20' }, { soru: 2001 }]) {
    await assertFails(setDoc(doc(db('ali'), 'kullanicilar/ali/oturumlar/o3'), { ...bagli, ...ek }));
  }
});

it('hafta: ekle, değiştir, işaretle, sil; bayat değişiklik ve ikinci kez açma reddedilir', async () => {
  const b = doc(db('ali'), H_YOL);
  await assertSucceeds(setDoc(b, hafta));
  await assertSucceeds(setDoc(b, hafta));
  await assertFails(setDoc(b, { ...hafta, surum: 'X' }));
  await assertSucceeds(updateDoc(b, { kurallar: '', surum: 'B', onceki: 'A' }));
  await assertFails(updateDoc(b, { kurallar: 'Bayat', surum: 'X', onceki: 'A' }));
  await assertFails(deleteDoc(b));
  await assertSucceeds(updateDoc(b, { durum: 'siliniyor', surum: 'C', onceki: 'B' }));
  await assertSucceeds(deleteDoc(b));
});

it('bozuk hafta reddedilir, en dolu hafta geçer', async () => {
  const b = doc(db('ali'), H_YOL);
  const bozuk = [
    { baslangic: '02.01.2027' },
    { bitis: '2027-01-10' },
    { gorevler: [] },
    { konular: 'x' },
    { gunler: null },
    { kurallar: 5 },
    { kaynaklar: 'a'.repeat(20_001) },
    { durum: 'acik' },
    { surum: '' },
    { onceki: 'Z' },
    { fazla: 1 },
  ];
  for (const x of bozuk) await assertFails(setDoc(b, { ...hafta, ...x }));
  const ters = { ...hafta, baslangic: '2027-01-09', bitis: '2027-01-02' };
  await assertFails(setDoc(doc(db('ali'), 'kullanicilar/ali/haftalar/2027-01-09_2027-01-02'), ters));
  const { kurallar: _, ...eksik } = hafta;
  await assertFails(setDoc(b, eksik));

  const gorevler = Object.fromEntries(
    Array.from({ length: 300 }, (_, i) => [`g${i}`, planGorevi({ ders: 'ş'.repeat(40), ad: 'ş'.repeat(200), not: 'ş'.repeat(500) })]),
  );
  const konular = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`k${i}`, { sira: i, ad: 'ş'.repeat(200) }]));
  const yazi = 'ş'.repeat(20_000);
  await assertSucceeds(setDoc(b, { ...hafta, gorevler, konular, kurallar: yazi, kaynaklar: yazi }));
});

it('işaret: ekle, düzelt, sil; bayat olan ve ikinci cihazın açtığı reddedilir', async () => {
  await sunucuda(H_YOL, hafta);
  const b = doc(db('ali'), I_YOL);
  await assertSucceeds(setDoc(b, ilerleme));
  await assertFails(setDoc(b, { ...ilerleme, yapildi: false, yapildigiGun: '', surum: 'X' }));
  await assertSucceeds(updateDoc(b, { yapildi: false, yapildigiGun: '', elle: {}, surum: 'B', onceki: 'A' }));
  await assertFails(updateDoc(b, { yapildi: true, yapildigiGun: '2027-01-05', surum: 'X', onceki: 'A' }));
  await assertFails(deleteDoc(b));
  await assertSucceeds(updateDoc(b, { durum: 'siliniyor', surum: 'C', onceki: 'B' }));
  await assertSucceeds(deleteDoc(b));
  const konu = { ...ilerleme, tur: 'konu', gun: '', ders: '', ad: 'Örnek konu', tahmini: null, hedefSoru: null, elle: {} };
  await assertSucceeds(setDoc(doc(db('ali'), 'kullanicilar/ali/ilerleme/k1'), konu));
});

it('silinmiş haftaya geç gelen işaret reddedilir; hafta silinince kalan işaret silinebilir', async () => {
  const b = doc(db('ali'), I_YOL);
  await assertFails(setDoc(b, ilerleme));
  await sunucuda(I_YOL, ilerleme);
  await assertFails(updateDoc(b, { yapildi: false, yapildigiGun: '', surum: 'B', onceki: 'A' }));
  await assertSucceeds(updateDoc(b, { durum: 'siliniyor', surum: 'B', onceki: 'A' }));
  await assertSucceeds(deleteDoc(b));
});

it('bozuk işaret reddedilir', async () => {
  await sunucuda(H_YOL, hafta);
  const bozuk = [
    { hafta: '../veli' },
    { tur: 'baska' },
    { gun: '' },
    { sira: -1 },
    { ders: 'x'.repeat(41) },
    { ad: '' },
    { ad: 'x'.repeat(201) },
    { yer: 'kafe' },
    { tahmini: 0 },
    { hedefSoru: '25' },
    { not: 'x'.repeat(501) },
    { yapildi: 'evet' },
    { yapildigiGun: '' },
    { yapildigiGun: 'Salı' },
    { yapildi: false },
    { elle: 5 },
    { durum: 'acik' },
    { surum: '' },
    { onceki: 'Z' },
    { fazla: 1 },
  ];
  for (const x of bozuk) await assertFails(setDoc(doc(db('ali'), I_YOL), { ...ilerleme, ...x }));
});

it('programı yalnızca sahibi görür ve değiştirir; üye olmayan yazamaz', async () => {
  await sunucuda(H_YOL, hafta);
  await sunucuda(I_YOL, ilerleme);
  await assertSucceeds(getDocs(collection(db('ali'), 'kullanicilar/ali/haftalar')));
  await assertSucceeds(getDocs(collection(db('ali'), 'kullanicilar/ali/ilerleme')));
  for (const baskasi of [db('veli'), girissiz()]) {
    for (const [yol, veri] of [[H_YOL, hafta], [I_YOL, ilerleme]] as const) {
      await assertFails(getDoc(doc(baskasi, yol)));
      await assertFails(setDoc(doc(baskasi, yol), veri));
      await assertFails(updateDoc(doc(baskasi, yol), { durum: 'siliniyor', surum: 'B', onceki: 'A' }));
      await assertFails(deleteDoc(doc(baskasi, yol)));
    }
    await assertFails(getDocs(collection(baskasi, 'kullanicilar/ali/haftalar')));
    await assertFails(getDocs(collection(baskasi, 'kullanicilar/ali/ilerleme')));
  }
  await assertFails(setDoc(doc(db('yeni'), `kullanicilar/yeni/haftalar/${H_ID}`), hafta));
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni/ilerleme/g1'), ilerleme));
});

it('plan reddedilirse aynı anda gönderilen işaret silmesi de olmaz', async () => {
  await sunucuda(H_YOL, { ...hafta, surum: 'B', onceki: 'A' });
  await sunucuda(I_YOL, ilerleme);
  const ali = db('ali');
  const yazim = writeBatch(ali);
  yazim.update(doc(ali, H_YOL), { gorevler: {}, surum: 'X', onceki: 'A' });
  yazim.update(doc(ali, I_YOL), { durum: 'siliniyor', surum: 'X', onceki: 'A' });
  await assertFails(yazim.commit());
  await assertFails(deleteDoc(doc(ali, I_YOL)));
  await assertSucceeds(getDoc(doc(ali, I_YOL)));
});

const A_YOL = 'kullanicilar/ali/adimlar/a1';
const adim = {
  ...{ ad: 'Örnek adım', grup: '1. hafta', bitis: '2027-01-10', bitti: false, not: '', sira: 1 },
  ...{ durum: 'tamam', surum: 'A', onceki: '' },
};

it('yol haritası: ekle, işaretle, sil; bayat değişiklik ve bayat silme reddedilir', async () => {
  const b = doc(db('ali'), A_YOL);
  await assertSucceeds(setDoc(b, adim));
  await assertSucceeds(updateDoc(b, { bitti: true, surum: 'B', onceki: 'A' }));
  await assertSucceeds(updateDoc(b, { bitti: true, surum: 'B', onceki: 'A' }));
  await assertFails(updateDoc(b, { bitis: '2027-01-12', surum: 'X', onceki: 'A' }));
  await assertFails(updateDoc(b, { durum: 'siliniyor', surum: 'X', onceki: 'A' }));
  await assertFails(deleteDoc(b));
  await assertSucceeds(updateDoc(b, { durum: 'siliniyor', surum: 'C', onceki: 'B' }));
  await assertSucceeds(deleteDoc(b));
  await assertFails(updateDoc(b, { ...adim, surum: 'D', onceki: 'C' }));
});

it('bozuk adım reddedilir; tarihsiz ve grupsuz adım geçer', async () => {
  const bozuk = [
    { ad: '' },
    { ad: 'x'.repeat(201) },
    { grup: 'x'.repeat(61) },
    { grup: null },
    { bitis: null },
    { bitis: '10 Ocak' },
    { bitti: 'evet' },
    { not: 'x'.repeat(501) },
    { sira: 1.5 },
    { sira: -1 },
    { durum: 'acik' },
    { surum: '' },
    { onceki: 'Z' },
    { fazla: 1 },
  ];
  for (const x of bozuk) await assertFails(setDoc(doc(db('ali'), A_YOL), { ...adim, ...x }));
  await assertSucceeds(setDoc(doc(db('ali'), A_YOL), { ...adim, grup: '', bitis: '' }));
});

it('hedef çizgisi: 1–200 arası tam sayı; başka ayar yazılamaz', async () => {
  const b = doc(db('ali'), 'kullanicilar/ali/ayarlar/grafik');
  for (const hedef of [90, 1, 200]) await assertSucceeds(setDoc(b, { hedef }));
  for (const x of [{ hedef: 0 }, { hedef: 201 }, { hedef: 85.5 }, { hedef: '85' }, {}, { hedef: 85, fazla: 1 }]) {
    await assertFails(setDoc(b, x));
  }
  await assertFails(setDoc(doc(db('ali'), 'kullanicilar/ali/ayarlar/baska'), { hedef: 85 }));
});

it('yol haritasını ve ayarı yalnızca sahibi görür ve değiştirir; üye olmayan yazamaz', async () => {
  const AYAR = 'kullanicilar/ali/ayarlar/grafik';
  await sunucuda(A_YOL, adim);
  await sunucuda(AYAR, { hedef: 90 });
  await assertSucceeds(getDocs(collection(db('ali'), 'kullanicilar/ali/adimlar')));
  await assertSucceeds(getDoc(doc(db('ali'), AYAR)));
  for (const baskasi of [db('veli'), girissiz()]) {
    await assertFails(getDocs(collection(baskasi, 'kullanicilar/ali/adimlar')));
    await assertFails(updateDoc(doc(baskasi, A_YOL), { bitti: true, surum: 'B', onceki: 'A' }));
    await assertFails(setDoc(doc(baskasi, 'kullanicilar/ali/adimlar/a2'), adim));
    await assertFails(getDoc(doc(baskasi, AYAR)));
    await assertFails(setDoc(doc(baskasi, AYAR), { hedef: 50 }));
  }
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni/adimlar/a1'), adim));
  await assertFails(setDoc(doc(db('yeni'), 'kullanicilar/yeni/ayarlar/grafik'), { hedef: 90 }));
});

const AN_YOL = 'kullanicilar/ali/analizler/d1';
const analiz = {
  kacanlar: { k1: { sira: 0, ders: 'Matematik', no: 14, konu: 'Örnek konu', sonuc: 'bos', sebep: 'yol', not: '' } },
  konular: { c1: { sira: 0, ders: 'Matematik', konu: 'Örnek konu', d: 2, y: 0, b: 1 } },
  durum: 'tamam',
  surum: 'A',
  onceki: '',
};
const KA_YOL = 'kullanicilar/ali/karne/tyt%7Cmatematik%7C%C3%B6rnek';
const konu = {
  sinav: 'tyt',
  ders: 'Matematik',
  ad: 'Örnek',
  yeniAd: '',
  calistim: ['2027-01-05'],
  tekrarlar: { t1: { gun: '2027-01-07', soru: 6, dogru: 5, karma: false } },
  durum: 'tamam',
  surum: 'A',
  onceki: '',
};

it('kaçan sorular: denemesi varsa eklenir, düzeltilir; bayat değişiklik reddedilir', async () => {
  const belge = doc(db('ali'), AN_YOL);
  await assertFails(setDoc(belge, analiz));
  await sunucuda(D_YOL, { ...deneme, durum: 'siliniyor' });
  await assertFails(setDoc(belge, analiz));
  await sunucuda(D_YOL, deneme);
  await assertSucceeds(setDoc(belge, analiz));
  await assertSucceeds(setDoc(belge, analiz));
  // İki cihaz ayrı ayrı açtıysa ikincisi ilkini ezemez.
  await assertFails(setDoc(belge, { ...analiz, surum: 'X' }));
  await assertSucceeds(updateDoc(belge, { kacanlar: {}, surum: 'B', onceki: 'A' }));
  await assertFails(updateDoc(belge, { konular: {}, surum: 'X', onceki: 'A' }));
  await assertFails(deleteDoc(belge));
});

it('kaçan soruları olan deneme tek başına silinemez; ikisi birlikte silinir', async () => {
  const ali = db('ali');
  const d = doc(ali, D_YOL);
  const a = doc(ali, AN_YOL);
  await sunucuda(D_YOL, deneme);
  await sunucuda(AN_YOL, { ...analiz, surum: 'B', onceki: 'A' });
  // Bu cihaz kaçan soruları görmedi.
  await assertFails(updateDoc(d, { durum: 'siliniyor', surum: 'X', onceki: 'A' }));
  const isaretle = (onceki: string) => {
    const b = writeBatch(ali);
    b.update(d, { durum: 'siliniyor', surum: 'X', onceki: 'A' });
    b.update(a, { durum: 'siliniyor', surum: 'Y', onceki });
    return b.commit();
  };
  // Kaçan soruların eski halini gördü: ikisi de kalır.
  await assertFails(isaretle('A'));
  await assertSucceeds(updateDoc(d, { ad: 'Düzelt', surum: 'A2', onceki: 'A' }));
  await assertSucceeds(updateDoc(d, { ad: 'Yine', surum: 'A', onceki: 'A2' }));
  await assertSucceeds(isaretle('B'));
  await assertSucceeds(isaretle('B'));
  await assertFails(setDoc(a, analiz));
  const sil = writeBatch(ali);
  sil.delete(d);
  sil.delete(a);
  await assertSucceeds(sil.commit());
  await assertFails(setDoc(a, analiz));
});

it('bozuk kaçan soru kaydı reddedilir, en dolusu geçer', async () => {
  await sunucuda(D_YOL, deneme);
  for (const b of [{ kacanlar: [] }, { konular: 'x' }, { durum: 'acik' }, { surum: '' }, { onceki: 'Z' }, { fazla: 1 }]) {
    await assertFails(setDoc(doc(db('ali'), AN_YOL), { ...analiz, ...b }));
  }
  const { konular: _, ...eksik } = analiz;
  await assertFails(setDoc(doc(db('ali'), AN_YOL), eksik));
  const satir = { ...analiz.kacanlar.k1, konu: 'ş'.repeat(100), not: 'ş'.repeat(300) };
  const kacanlar = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`k${i}`, satir]));
  const konular = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`c${i}`, { ...analiz.konular.c1, konu: 'ş'.repeat(100) }]));
  await assertSucceeds(setDoc(doc(db('ali'), AN_YOL), { ...analiz, kacanlar, konular }));
  await assertSucceeds(updateDoc(doc(db('ali'), AN_YOL), { kacanlar: {}, surum: 'B', onceki: 'A' }));
});

it('konu: ekle, değiştir; bayat değişiklik, ikinci kez açma ve bozuk kayıt reddedilir', async () => {
  const belge = doc(db('ali'), KA_YOL);
  await assertSucceeds(setDoc(belge, konu));
  await assertFails(setDoc(belge, { ...konu, surum: 'X' }));
  await assertSucceeds(updateDoc(belge, { yeniAd: 'ş'.repeat(100), surum: 'B', onceki: 'A' }));
  await assertFails(updateDoc(belge, { yeniAd: '', surum: 'X', onceki: 'A' }));
  await assertFails(deleteDoc(belge));
  const bozuk = [
    { sinav: 'lgs' },
    { ders: '' },
    { ad: '' },
    { ad: 'a'.repeat(101) },
    { yeniAd: null },
    { calistim: {} },
    { tekrarlar: [] },
    { durum: 'acik' },
    { onceki: 'Z' },
    { fazla: 1 },
  ];
  for (const b of bozuk) await assertFails(setDoc(doc(db('ali'), 'kullanicilar/ali/karne/k2'), { ...konu, ...b }));
});

const GU_YOL = 'kullanicilar/ali/gunler/2027-01-04';
const gun = {
  gun: '2027-01-04',
  kapandi: false,
  soruKapandi: false,
  birakilan: ['2027-01-02_2027-01-09/g1'],
  durum: 'tamam',
  surum: 'A',
  onceki: '',
};
const SO_YOL = 'kullanicilar/ali/sonraya/s1';
const bekleyen = {
  gun: '2027-01-04',
  sira: 1,
  ders: 'Fizik',
  ad: 'Örnek iş',
  tur: 'hedef',
  yer: 'ev',
  tahmini: 30,
  hedefSoru: null,
  not: '',
  durum: 'tamam',
  surum: 'A',
  onceki: '',
};

const CI_YOL = 'kullanicilar/ali/cihazlar/ornekKimlik_1';
const cihaz = { aksam: true, gece: true, durum: 'tamam', surum: 'A', onceki: '' };

it('kapanan gün, "Sonraya" ve cihaz: eklenir, değişir, iki adımda silinir; bayat değişiklik reddedilir', async () => {
  for (const [yol, kayit, degisen] of [
    [GU_YOL, gun, { kapandi: true }],
    [SO_YOL, bekleyen, { not: 'x' }],
    [CI_YOL, cihaz, { aksam: false }],
  ] as const) {
    const belge = doc(db('ali'), yol);
    await assertSucceeds(setDoc(belge, kayit));
    await assertFails(setDoc(belge, { ...kayit, surum: 'X' }));
    await assertSucceeds(updateDoc(belge, { ...degisen, surum: 'B', onceki: 'A' }));
    await assertFails(updateDoc(belge, { ...degisen, surum: 'X', onceki: 'A' }));
    await assertFails(deleteDoc(belge));
    await assertSucceeds(updateDoc(belge, { durum: 'siliniyor', surum: 'C', onceki: 'B' }));
    await assertSucceeds(deleteDoc(belge));
  }
});

it('"Hangi üçüyle" çok işi de tek seferde ayırır', async () => {
  const d = db('ali');
  const toplu = writeBatch(d);
  for (let i = 0; i < 60; i++) toplu.set(doc(d, `kullanicilar/ali/sonraya/s${i}`), bekleyen);
  await assertSucceeds(toplu.commit());
});

it('biçimi bozuk gün, "Sonraya" ve cihaz kaydı reddedilir', async () => {
  const gunler = [{ gun: '2027-01-05' }, { kapandi: 1 }, { soruKapandi: null }, { birakilan: {} }, { durum: 'x' }, { onceki: 'Z' }, { fazla: 1 }];
  for (const b of gunler) await assertFails(setDoc(doc(db('ali'), GU_YOL), { ...gun, ...b }));
  await assertFails(setDoc(doc(db('ali'), 'kullanicilar/ali/gunler/baska'), gun));
  const isler = [
    { gun: '4 Ocak' },
    { sira: -1 },
    { ders: 'x'.repeat(41) },
    { ad: '' },
    { tur: 'konu' },
    { yer: 'kafe' },
    { tahmini: 0 },
    { hedefSoru: 1.5 },
    { not: 'x'.repeat(501) },
    { surum: '' },
    { onceki: 'Z' },
    { fazla: 1 },
  ];
  for (const b of isler) await assertFails(setDoc(doc(db('ali'), SO_YOL), { ...bekleyen, ...b }));
  for (const b of [{ aksam: 1 }, { gece: null }, { durum: 'x' }, { surum: '' }, { onceki: 'Z' }, { eposta: 'x' }]) {
    await assertFails(setDoc(doc(db('ali'), CI_YOL), { ...cihaz, ...b }));
  }
});

it('5. parçanın kayıtlarını yalnızca sahibi görür ve değiştirir; üye olmayan yazamaz', async () => {
  await sunucuda(D_YOL, deneme);
  await sunucuda(AN_YOL, analiz);
  await sunucuda(KA_YOL, konu);
  await sunucuda(GU_YOL, gun);
  await sunucuda(SO_YOL, bekleyen);
  await sunucuda(CI_YOL, cihaz);
  for (const [yer, yol, kayit] of [
    ['analizler', AN_YOL, analiz],
    ['karne', KA_YOL, konu],
    ['gunler', GU_YOL, gun],
    ['sonraya', SO_YOL, bekleyen],
    ['cihazlar', CI_YOL, cihaz],
  ] as const) {
    await assertSucceeds(getDocs(collection(db('ali'), `kullanicilar/ali/${yer}`)));
    for (const baskasi of [db('veli'), girissiz()]) {
      await assertFails(getDoc(doc(baskasi, yol)));
      await assertFails(getDocs(collection(baskasi, `kullanicilar/ali/${yer}`)));
      await assertFails(setDoc(doc(baskasi, `kullanicilar/ali/${yer}/yeni`), kayit));
      await assertFails(updateDoc(doc(baskasi, yol), { surum: 'B', onceki: 'A' }));
      await assertFails(deleteDoc(doc(baskasi, yol)));
    }
    await assertFails(setDoc(doc(db('yeni'), `kullanicilar/yeni/${yer}/d1`), kayit));
  }
});

it('bildirim anahtarını üyeler okur, uygulamadan kimse yazamaz', async () => {
  await sunucuda('genel/bildirim', { anahtar: 'ornek' });
  await assertSucceeds(getDoc(doc(db('ali'), 'genel/bildirim')));
  for (const d of [db('yeni'), girissiz()]) await assertFails(getDoc(doc(d, 'genel/bildirim')));
  await assertFails(setDoc(doc(db('ali'), 'genel/bildirim'), { anahtar: 'x' }));
  await assertFails(deleteDoc(doc(db('ali'), 'genel/bildirim')));
  await assertFails(getDoc(doc(db('ali'), 'genel/baska')));
});
