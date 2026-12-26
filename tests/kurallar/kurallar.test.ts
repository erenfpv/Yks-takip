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
  serverTimestamp,
  setDoc,
  updateDoc,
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
