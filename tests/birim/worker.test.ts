import { createVerify, generateKeyPairSync } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Ilerleme } from '../../src/program';
// Cloudflare'e yapıştırılan dosyanın kendisi denenir: "npm run build" üretir.
// @ts-expect-error Derlenmiş dosyanın türü yoktur.
import derlenmis from '../../bildirim/worker.js';
import { ilerleme, kur } from './yardim';

const worker = derlenmis as { fetch: () => Response; scheduled: (o: { scheduledTime: number }, ortam: object) => Promise<void> };

// Anahtar her çalışmada yeniden üretilir; hiçbir gerçek bilgi yoktur.
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const ANAHTAR = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
const ORTAM = {
  SERVIS_HESABI: JSON.stringify({ project_id: 'ornek', client_email: 'gonderen@ornek.test', private_key: ANAHTAR }),
};
const KOK = 'projects/ornek/databases/(default)/documents';

/** Kayıtlar; anahtarı belgenin yolu. */
let kayitlar: Record<string, Record<string, unknown>>;
let istekler: { adres: string; yontem: string; govde: any }[];
let gunluk: string[];
/** Bu kimliklere gönderim böyle sonuçlanır. */
let cevaplar: Record<string, [durum: number, kod: string]>;
let okunamayan: string | null;
const eskiDilim = process.env.TZ;

function degere(v: unknown): object {
  if (v === null) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(degere) } };
  if (typeof v === 'object') return { mapValue: { fields: alanlara(v) } };
  if (typeof v === 'number') return { integerValue: String(v) };
  return typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v };
}
const alanlara = (o: object) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, degere(v)]));

/** Firestore'un sorgusu: koleksiyon ve karşılaştırmalar. */
function sorgula(kok: string, { from, where }: any) {
  const [{ collectionId, allDescendants }] = from;
  const uyar = (b: Record<string, unknown>) =>
    (where?.compositeFilter.filters ?? []).every(({ fieldFilter: f }: any) => {
      const ham = b[f.field.fieldPath];
      if (ham === undefined) return false;
      const a = ham instanceof Date ? ham.getTime() : String(ham);
      const z = f.value.timestampValue ? Date.parse(f.value.timestampValue) : f.value.stringValue;
      return f.op === 'EQUAL' ? a === z : f.op === 'LESS_THAN' ? a < z : a >= z;
    });
  const sonuc = Object.entries(kayitlar).filter(([yol, b]) => {
    const parca = yol.split('/');
    const ust = parca.slice(0, -2).join('/');
    return parca.at(-2) === collectionId && (allDescendants ? yol.startsWith(kok) : ust === kok) && uyar(b);
  });
  return sonuc.length === 0
    ? [{ readTime: 'x' }]
    : sonuc.map(([yol, b]) => ({ document: { name: `${KOK}/${yol}`, fields: alanlara(b) } }));
}

beforeEach(() => {
  // Cloudflare'de yerel saat UTC'dir.
  process.env.TZ = 'UTC';
  kayitlar = {};
  istekler = [];
  gunluk = [];
  cevaplar = {};
  okunamayan = null;
  vi.spyOn(console, 'log').mockImplementation((...x) => void gunluk.push(x.join(' ')));
  vi.stubGlobal('fetch', async (adres: string, { method = 'GET', body, headers }: RequestInit) => {
    const govde = body instanceof URLSearchParams ? Object.fromEntries(body) : body ? JSON.parse(String(body)) : null;
    istekler.push({ adres, yontem: method, govde });
    const json = (x: object, status = 200) => new Response(JSON.stringify(x), { status });
    if (adres === 'https://oauth2.googleapis.com/token') {
      const [bas, orta, imza] = govde.assertion.split('.');
      const gecerli = createVerify('RSA-SHA256').update(`${bas}.${orta}`).verify(publicKey, imza, 'base64url');
      return gecerli ? json({ access_token: 'jeton' }) : json({}, 401);
    }
    expect((headers as Record<string, string>).Authorization).toBe('Bearer jeton');
    if (adres.endsWith(':runQuery')) {
      const yer = adres.slice(`https://firestore.googleapis.com/v1/${KOK}/`.length - 1).replace(/^\/|:runQuery$/g, '');
      if (okunamayan && yer.endsWith(okunamayan)) return json({}, 503);
      return json(sorgula(yer, govde.structuredQuery));
    }
    if (adres === 'https://fcm.googleapis.com/v1/projects/ornek/messages:send') {
      const [durum, errorCode] = cevaplar[govde.message.fid] ?? [200, ''];
      return json(durum === 200 ? { name: 'x' } : { error: { details: [{ errorCode }] } }, durum);
    }
    if (method === 'DELETE') {
      delete kayitlar[decodeURIComponent(adres.split(`${KOK}/`)[1]!)];
      return json({});
    }
    throw new Error(`Beklenmeyen istek: ${adres}`);
  });
});
afterEach(() => {
  process.env.TZ = eskiDilim;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const h = kur(`HAFTA: 02.01.2027 - 09.01.2027
GÜN: 04.01.2027
1 | TYT Matematik | A | 45 dk | - | Hedef | Ev
2 | Kimya | B | 30 dk | - | Hedef | Ev
3 | TYT Matematik | C | 30 dk | - | Hedef | Okul
4 | Fizik | D | 30 dk | - | Yetişirse | Ev
GÜN: 05.01.2027
1 | Fizik | E | 30 dk | - | Hedef | Ev`);

function kisi(uid: string, isaretler: Ilerleme[] = [], cihazlar: Record<string, object> = { [`${uid}-c`]: {} }, hafta = h) {
  const ekle = (yer: string, { id, ...b }: { id: string }) => void (kayitlar[`kullanicilar/${uid}/${yer}/${id}`] = b);
  ekle('haftalar', hafta);
  for (const i of isaretler) ekle('ilerleme', i);
  for (const [id, c] of Object.entries(cihazlar)) {
    ekle('cihazlar', { ...{ aksam: true, gece: true, durum: 'tamam', surum: 'A', onceki: '' }, ...c, id });
  }
}
/** Türkiye saatiyle başlayan kronometre kaydı. */
function calisma(uid: string, id: string, an: string, dk: number, gorev?: string) {
  const baslangic = new Date(`${an}+03:00`);
  const bitis = new Date(baslangic.getTime() + dk * 60_000);
  const o = { dersId: 'tyt-fizik', baslangic, bitis, durum: 'tamam', surum: 'A', onceki: '', ...(gorev && { gorev }) };
  kayitlar[`kullanicilar/${uid}/oturumlar/${id}`] = o;
}
const calistir = (an: string) => worker.scheduled({ scheduledTime: Date.parse(an) }, ORTAM);
const aksam = (gun = '2027-01-04') => calistir(`${gun}T14:30:00Z`);
const gece = (gun = '2027-01-04') => calistir(`${gun}T20:00:00Z`);
const gidenler = () => istekler.filter((i) => i.adres.endsWith('messages:send')).map((i) => i.govde.message);
const metinler = () => gidenler().map((m) => `${m.webpush.data.baslik} | ${m.webpush.data.metin}`);

it('17.30: işaretlenmemiş Hedef işlerinin dersleri ve sayısı; hepsi bittiyse ya da bugün program yoksa gönderilmez', async () => {
  kisi('ali', [ilerleme(h, 'C', { yapildi: true })]);
  kisi('biten', ['A', 'B', 'C'].map((ad) => ilerleme(h, ad, { yapildi: true })));
  kisi('kapali', [], { k1: { aksam: false }, k2: { durum: 'siliniyor' } });
  await aksam();
  expect(metinler()).toEqual(['Bugün için bunlar kaldı | TYT Matematik, Kimya: 2 iş']);
  expect(gidenler()[0]).toEqual({
    fid: 'ali-c',
    webpush: {
      headers: { TTL: '10800', Urgency: 'high' },
      data: { baslik: 'Bugün için bunlar kaldı', metin: 'TYT Matematik, Kimya: 2 iş', etiket: 'aksam-2027-01-04' },
    },
  });
  istekler = [];
  await aksam('2027-01-06');
  await aksam('2027-01-20');
  expect(gidenler()).toEqual([]);
});

it('23.00: biten ve kalan iş sayısı, uygulamanın hesabıyla çalışılan süre', async () => {
  const a = ilerleme(h, 'A', { yapildi: true, yapildigiGun: '2027-01-04' });
  kisi('ali', [a]);
  await gece();
  // Kronometresiz işaretlenen işin tahmini dakikası sayılır.
  expect(metinler()).toEqual(['Bugün neler yaptın? | 4 işin 1’i bitti, 3’ü kaldı. Çalışılan süre: 45 dk']);

  istekler = [];
  calisma('ali', 'o1', '2027-01-04T18:00:00', 20, `${h.id}/${a.id}`);
  calisma('ali', 'o2', '2027-01-04T00:30:00', 60);
  // Türkiye'de ertesi ve önceki gün; UTC'de bugün sayılırdı.
  calisma('ali', 'o3', '2027-01-05T00:10:00', 100);
  calisma('ali', 'o4', '2027-01-03T23:50:00', 100);
  // Bitmiş haftanın işine bağlı kayıt, uygulamadaki gibi o haftada sayılır.
  calisma('ali', 'o5', '2027-01-04T12:00:00', 100, '2026-12-26_2027-01-02/g1');
  await gece();
  expect(metinler()).toEqual(['Bugün neler yaptın? | 4 işin 1’i bitti, 3’ü kaldı. Çalışılan süre: 1 sa 20 dk']);

  istekler = [];
  await gece('2027-01-05');
  expect(metinler()).toEqual(['Bugün neler yaptın? | 1 iş vardı, bitmedi. Çalışılan süre: 1 sa 40 dk']);
  istekler = [];
  await gece('2027-01-06');
  expect(gidenler()).toEqual([]);
});

it('ortak Cumartesi’nin akşamı yeni haftanındır', async () => {
  const gun = (ad: string, bas: string, bit: string) =>
    kur(`HAFTA: ${bas}.01.2027 - ${bit}.01.2027\nGÜN: 09.01.2027\n1 | ${ad} | İş | 30 dk | - | Hedef | Ev`);
  kisi('ali', [], {}, gun('Kimya', '02', '09'));
  kisi('ali', [], undefined, gun('Fizik', '09', '16'));
  await aksam('2027-01-09');
  expect(metinler()).toEqual(['Bugün için bunlar kaldı | Fizik: 1 iş']);
});

it('geçersiz cihazın kaydı silinir, öbür hatalarda silinmez; birinin hatası öbürünü durdurmaz', async () => {
  kisi('ali', [], { eski: {}, gecici: {}, yeni: {} });
  kisi('bozuk');
  kisi('veli');
  cevaplar = { eski: [404, 'UNREGISTERED'], gecici: [503, 'UNAVAILABLE'] };
  okunamayan = 'bozuk';
  await aksam();
  const cihazlar = Object.keys(kayitlar).filter((y) => y.includes('/cihazlar/')).map((y) => y.split('/').at(-1));
  expect(cihazlar).toEqual(['gecici', 'yeni', 'bozuk-c', 'veli-c']);
  expect(gidenler().map((m) => m.fid).sort()).toEqual(['eski', 'gecici', 'veli-c', 'yeni']);
  expect(gunluk).toEqual(['aksam {"kisi":3,"gonderilen":2,"silinen":1,"hatali":2,"atlanan":0}']);
  // Hiçbiri gitmediyse çalışma hatalı biter: Cloudflare'in listesinde kırmızı görünür.
  kayitlar = {};
  kisi('bozuk');
  await expect(aksam()).rejects.toThrow('Hiç bildirim gönderilemedi.');
});

it('ücretsiz planın 50 istek sınırı aşılmaz; kalanların sırası ertesi gün gelir', async () => {
  for (let i = 0; i < 20; i++) kisi(`k${String(i).padStart(2, '0')}`);
  const gidilen: string[][] = [];
  for (const gun of ['2027-01-04', '2027-01-05']) {
    istekler = [];
    await gece(gun);
    expect(istekler.length).toBeLessThanOrEqual(50);
    gidilen.push(gidenler().map((m) => m.fid));
  }
  expect(gidilen[0]!.length).toBeGreaterThanOrEqual(8);
  expect(gidilen[0]).not.toEqual(gidilen[1]);
  expect(gunluk[0]).toMatch(/"atlanan":1\d/);
});

it('sayfası yalnızca kurulu olduğunu yazar, hiçbir şey okumaz', async () => {
  const cevap = worker.fetch();
  expect(cevap.status).toBe(200);
  expect(await cevap.text()).toBe('YKS Takip bildirim programı kurulu.');
  expect(istekler).toEqual([]);
});

it('servis hesabı eksik ya da bozuksa söylenir; anahtar günlüğe ve hataya yazılmaz', async () => {
  const olay = { scheduledTime: Date.parse('2027-01-04T14:30:00Z') };
  await expect(worker.scheduled(olay, {})).rejects.toThrow('SERVIS_HESABI adlı gizli değişken yok.');
  const yarim = ORTAM.SERVIS_HESABI.slice(0, 900);
  const hata = await worker.scheduled(olay, { SERVIS_HESABI: yarim }).catch((e: Error) => e);
  expect(String(hata)).toBe('Error: SERVIS_HESABI eksik ya da bozuk. İndirdiğin dosyanın tamamını yapıştır.');
  const bozuk = JSON.stringify({ project_id: 'ornek', client_email: 'x', private_key: ANAHTAR.slice(0, 300) });
  const hata2 = await worker.scheduled(olay, { SERVIS_HESABI: bozuk }).catch((e: Error) => e);
  expect(String(hata2)).toBe('Error: SERVIS_HESABI içindeki anahtar okunamadı.');
  kisi('ali');
  await aksam();
  expect(gunluk).toHaveLength(1);
  expect(gunluk[0]).not.toMatch(/"ali|ali-c|PRIVATE|jeton|@/);
});
