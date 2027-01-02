/**
 * Bildirim gönderen program. Cloudflare Workers'ta zamanlanmış çalışır; "npm run build" bu kaynaktan
 * bildirim/worker.js dosyasını üretir. Hesapların hepsi uygulamanın kendi işlevleridir.
 */
import { bugunTarihi } from '../src/deneme';
import { iyelikli } from '../src/ek';
import { bagHaftasi, dkYaz, gorevleriKur, gununHaftasi, tarihEkle, type Hafta, type Ilerleme } from '../src/program';
import { bagsizKayitlar, haftaSkoru } from '../src/skor';
import { SAAT, type Oturum } from '../src/sure';

interface Ortam {
  /** Servis hesabının JSON metni. Yalnızca Cloudflare'deki gizli değişkende durur, hiçbir yere yazılmaz. */
  SERVIS_HESABI?: string;
}
interface Hesap {
  client_email: string;
  private_key: string;
  project_id: string;
}
type Tur = 'aksam' | 'gece';
interface Cihaz {
  uid: string;
  id: string;
}
interface Mesaj {
  baslik: string;
  metin: string;
}

/** Ücretsiz planın çalışma başına sınırı. */
const ISTEK_SINIRI = 50;
/**
 * Türkiye saati, yıl boyunca UTC'nin 3 saat ilerisidir. Cloudflare'in yerel saati UTC'dir; zamanlar 3 saat
 * ileri alınınca uygulamanın yerel saate bakan işlevleri Türkiye'nin gününü ve saatini görür.
 */
const TURKIYE = 3 * SAAT;
const YETKILER = 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging';
const JETON_ADRESI = 'https://oauth2.googleapis.com/token';

// ---- Google'a giriş ----

/** Hata metnine anahtardan parça karışmasın diye asıl hata yazılmaz. */
function hesabiOku(metin: string | undefined): Hesap {
  if (!metin) throw new Error('SERVIS_HESABI adlı gizli değişken yok.');
  let hesap: Partial<Hesap> = {};
  try {
    hesap = JSON.parse(metin) as Partial<Hesap>;
  } catch {
    // Aşağıda söylenir.
  }
  const { client_email, private_key, project_id } = hesap;
  if (!client_email || !private_key || !project_id) {
    throw new Error('SERVIS_HESABI eksik ya da bozuk. İndirdiğin dosyanın tamamını yapıştır.');
  }
  return { client_email, private_key, project_id };
}

const base64url = (b: string) => btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Servis hesabının imzalı giriş isteği. */
async function imzaliIstek(h: Hesap, simdi: number): Promise<string> {
  const sn = Math.floor(simdi / 1000);
  const govde = { iss: h.client_email, scope: YETKILER, aud: JETON_ADRESI, iat: sn, exp: sn + 3600 };
  const metin = [{ alg: 'RS256', typ: 'JWT' }, govde].map((x) => base64url(JSON.stringify(x))).join('.');
  const ham = atob(h.private_key.replace(/-----[^-]+-----|\s/g, ''));
  const tur = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const anahtar = await crypto.subtle
    .importKey('pkcs8', Uint8Array.from(ham, (c) => c.charCodeAt(0)), tur, false, ['sign'])
    .catch(() => {
      throw new Error('SERVIS_HESABI içindeki anahtar okunamadı.');
    });
  const imza = await crypto.subtle.sign(tur.name, anahtar, new TextEncoder().encode(metin));
  return `${metin}.${base64url(String.fromCharCode(...new Uint8Array(imza)))}`;
}

// ---- Firestore ----

interface Deger {
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  stringValue?: string;
  timestampValue?: string;
  arrayValue?: { values?: Deger[] };
  mapValue?: { fields?: Record<string, Deger> };
}
interface Belge {
  name: string;
  fields?: Record<string, Deger>;
}

const alanlar = (f: Record<string, Deger> = {}): Record<string, unknown> =>
  Object.fromEntries(Object.entries(f).map(([ad, d]) => [ad, coz(d)]));

/** Firestore'un REST biçimini uygulamanın kayıt biçimine çevirir. */
function coz(d: Deger): unknown {
  if (d.mapValue) return alanlar(d.mapValue.fields);
  if (d.arrayValue) return (d.arrayValue.values ?? []).map(coz);
  if (d.integerValue !== undefined) return Number(d.integerValue);
  if (d.timestampValue !== undefined) return Date.parse(d.timestampValue) + TURKIYE;
  return d.stringValue ?? d.booleanValue ?? d.doubleValue ?? null;
}

const kayit = <T>(b: Belge): T => ({ ...alanlar(b.fields), id: b.name.slice(b.name.lastIndexOf('/') + 1) }) as T;

type Kosul = [alan: string, islem: string, deger: Deger];
function sorgu(koleksiyon: string, kosullar: Kosul[], herYerde = false) {
  const filters = kosullar.map(([fieldPath, op, value]) => ({ fieldFilter: { field: { fieldPath }, op, value } }));
  return {
    structuredQuery: {
      from: [{ collectionId: koleksiyon, ...(herYerde && { allDescendants: true }) }],
      ...(filters.length > 0 && { where: { compositeFilter: { op: 'AND', filters } } }),
    },
  };
}

/** İstekler burada sayılır: sınır aşılırsa Cloudflare çalışmayı yarıda keser. */
class Baglanti {
  hak = ISTEK_SINIRI;
  private jeton = '';
  private kok: string;

  constructor(private hesap: Hesap) {
    this.kok = `projects/${hesap.project_id}/databases/(default)/documents`;
  }

  private iste(adres: string, secenek: RequestInit): Promise<Response> {
    this.hak--;
    return fetch(adres, secenek);
  }

  private yetkili(adres: string, method: string, govde?: object): Promise<Response> {
    const headers = { Authorization: `Bearer ${this.jeton}`, 'Content-Type': 'application/json' };
    return this.iste(adres, { method, headers, ...(govde && { body: JSON.stringify(govde) }) });
  }

  async gir(simdi: number): Promise<void> {
    const cevap = await this.iste(JETON_ADRESI, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: await imzaliIstek(this.hesap, simdi),
      }),
    });
    if (!cevap.ok) throw new Error(`Google girişi kabul etmedi (${cevap.status}).`);
    this.jeton = ((await cevap.json()) as { access_token: string }).access_token;
  }

  /** `kisi`: kimin kayıtlarında aranacak; boşsa herkesinkinde. */
  async sor(kisi: string | null, ...s: Parameters<typeof sorgu>): Promise<Belge[]> {
    const yer = kisi === null ? this.kok : `${this.kok}/kullanicilar/${kisi}`;
    const cevap = await this.yetkili(`https://firestore.googleapis.com/v1/${yer}:runQuery`, 'POST', sorgu(...s));
    if (!cevap.ok) throw new Error(`Kayıtlar okunamadı (${cevap.status}).`);
    return ((await cevap.json()) as { document?: Belge }[]).flatMap((x) => x.document ?? []);
  }

  async cihazSil(c: Cihaz): Promise<void> {
    await this.yetkili(
      `https://firestore.googleapis.com/v1/${this.kok}/kullanicilar/${c.uid}/cihazlar/${encodeURIComponent(c.id)}`,
      'DELETE',
    );
  }

  gonder(c: Cihaz, data: Record<string, string>, ttl: number): Promise<Response> {
    return this.yetkili(`https://fcm.googleapis.com/v1/projects/${this.hesap.project_id}/messages:send`, 'POST', {
      message: { fid: c.id, webpush: { headers: { TTL: String(ttl), Urgency: 'high' }, data } },
    });
  }
}

// ---- Bildirimin metni ----

const tamamlar = <T extends { durum: string }>(belgeler: Belge[]): T[] =>
  belgeler.map((b) => kayit<T>(b)).filter((k) => k.durum === 'tamam');

/** `simdi`: Türkiye saatine çekilmiş. null: bugün gönderilecek bir şey yok. */
async function mesajiKur(b: Baglanti, uid: string, tur: Tur, simdi: number): Promise<Mesaj | null> {
  const an = new Date(simdi);
  const bugun = bugunTarihi(an);
  const haftalar = tamamlar<Hafta>(
    await b.sor(uid, 'haftalar', [['bitis', 'GREATER_THAN_OR_EQUAL', { stringValue: bugun }]]),
  );
  const h = gununHaftasi(haftalar, bugun, an.getHours());
  if (!h || !Object.values(h.gorevler).some((g) => g.gun === bugun)) return null;
  const ilerlemeler = tamamlar<Ilerleme>(await b.sor(uid, 'ilerleme', [['hafta', 'EQUAL', { stringValue: h.id }]]));

  if (tur === 'aksam') {
    const kalan = gorevleriKur(h, ilerlemeler, []).filter((g) => g.gun === bugun && g.tur === 'hedef' && !g.yapildi);
    if (kalan.length === 0) return null;
    const dersler = [...new Set(kalan.map((g) => g.ders))].join(', ');
    return { baslik: 'Bugün için bunlar kaldı', metin: `${dersler}: ${kalan.length} iş` };
  }

  const geceYarisi = (gun: string): Deger => ({
    timestampValue: new Date(Date.parse(`${gun}T00:00:00Z`) - TURKIYE).toISOString(),
  });
  const [bagli, gunun] = await Promise.all([
    // Bağ "hafta/görev" biçimindedir; "0", "/" işaretinden hemen sonra gelir.
    b.sor(uid, 'oturumlar', [
      ['gorev', 'GREATER_THAN_OR_EQUAL', { stringValue: `${h.id}/` }],
      ['gorev', 'LESS_THAN', { stringValue: `${h.id}0` }],
    ]),
    b.sor(uid, 'oturumlar', [
      ['baslangic', 'GREATER_THAN_OR_EQUAL', geceYarisi(bugun)],
      ['baslangic', 'LESS_THAN', geceYarisi(tarihEkle(bugun, 1))],
    ]),
  ]);
  const gorevler = gorevleriKur(h, ilerlemeler, bagli.map((x) => kayit<Oturum>(x)));
  // Bitmiş haftalar okunmaz; onların görevine bağlı kayıt, uygulamadaki gibi kendi haftasında sayılır.
  const buHaftalik = gunun.map((x) => kayit<Oturum>(x)).filter((o) => !o.gorev || bagHaftasi(o.gorev).slice(11) >= bugun);
  const skor = haftaSkoru({ hafta: h, gorevler, ...bagsizKayitlar(h, haftalar, buHaftalik) }, bugun);
  const isler = gorevler.filter((g) => g.gun === bugun);
  const biten = isler.filter((g) => g.yapildi).length;
  const calisilan = skor.gunler.find((g) => g.gun === bugun)?.calisilan ?? 0;
  return {
    baslik: 'Bugün neler yaptın?',
    metin: `${sonucu(biten, isler.length - biten)}. Çalışılan süre: ${dkYaz(calisilan)}`,
  };
}

function sonucu(biten: number, kalan: number): string {
  const hepsi = biten + kalan;
  if (hepsi === 1) return biten === 1 ? '1 iş vardı, bitti' : '1 iş vardı, bitmedi';
  if (kalan === 0) return `${hepsi} işin hepsi bitti`;
  return biten === 0 ? `${hepsi} işin hiçbiri bitmedi` : `${hepsi} işin ${iyelikli(biten)} bitti, ${iyelikli(kalan)} kaldı`;
}

// ---- Gönderme ----

/** Geç kalan bildirim gösterilmez: akşamki üç, geceki beş saat bekler. */
const OMUR: Record<Tur, number> = { aksam: 3 * 3600, gece: 5 * 3600 };

async function gecersizMi(cevap: Response): Promise<boolean> {
  if (cevap.status !== 404) return false;
  const govde = (await cevap.json().catch(() => null)) as { error?: { details?: { errorCode?: string }[] } } | null;
  return !!govde?.error?.details?.some((d) => d.errorCode === 'UNREGISTERED');
}

async function calistir(zaman: number, ortam: Ortam): Promise<void> {
  const simdi = zaman + TURKIYE;
  const tur: Tur = new Date(simdi).getHours() < 20 ? 'aksam' : 'gece';
  const b = new Baglanti(hesabiOku(ortam.SERVIS_HESABI));
  await b.gir(Date.now());

  const kisiler = new Map<string, Cihaz[]>();
  for (const belge of await b.sor(null, 'cihazlar', [], true)) {
    // .../kullanicilar/{uid}/cihazlar/{id}
    const [uid, , id] = belge.name.split('/').slice(-3) as [string, string, string];
    const { durum, [tur]: acik } = alanlar(belge.fields);
    if (durum === 'tamam' && acik === true) kisiler.set(uid, [...(kisiler.get(uid) ?? []), { uid, id }]);
  }
  // İstek hakkı herkese yetmezse her gün aynı kişi dışarıda kalmasın.
  const sirali = [...kisiler].sort(([a], [z]) => a.localeCompare(z));
  const bas = sirali.length > 0 ? Math.floor(simdi / (24 * SAAT)) % sirali.length : 0;

  const sayilar = { kisi: sirali.length, gonderilen: 0, silinen: 0, hatali: 0, atlanan: 0 };
  for (const [uid, cihazlar] of [...sirali.slice(bas), ...sirali.slice(0, bas)]) {
    if (b.hak < (tur === 'aksam' ? 2 : 4) + 2 * cihazlar.length) {
      sayilar.atlanan++;
      continue;
    }
    try {
      const mesaj = await mesajiKur(b, uid, tur, simdi);
      if (!mesaj) continue;
      const data = { ...mesaj, etiket: `${tur}-${bugunTarihi(new Date(simdi))}` };
      for (const c of cihazlar) {
        const cevap = await b.gonder(c, data, OMUR[tur]);
        if (cevap.ok) sayilar.gonderilen++;
        else if (await gecersizMi(cevap)) {
          await b.cihazSil(c);
          sayilar.silinen++;
        } else sayilar.hatali++;
      }
    } catch {
      // Birinin kaydı okunamadı diye öbürleri bildirimsiz kalmasın.
      sayilar.hatali++;
    }
  }
  // Günlüğe yalnızca sayılar yazılır.
  console.log(tur, JSON.stringify(sayilar));
  // Cloudflare'in listesinde satır kırmızı görünsün.
  if (sayilar.hatali > 0 && sayilar.gonderilen === 0) throw new Error('Hiç bildirim gönderilemedi.');
}

export default {
  /** Programın sayfası: Cloudflare'in önizlemesinde hata yerine bu yazar. Hiçbir kayıt okunmaz. */
  fetch: (): Response =>
    new Response('YKS Takip bildirim programı kurulu.', {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    }),
  scheduled: (olay: { scheduledTime: number }, ortam: Ortam): Promise<void> => calistir(olay.scheduledTime, ortam),
};
