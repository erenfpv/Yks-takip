import { readFileSync } from 'node:fs';
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

export const KOD = 'test-davet-kodu';
export const PAROLA = 'gizli-parola-1';
export const ADRES = '/yks-takip/';
const FS = 'http://127.0.0.1:8080/v1/projects/demo-yks/databases/(default)/documents';
const SAHIP = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

/** Uygulama sahibinin yaptığını yapar: kural metnindeki KODUN yerine kodu yazıp yayınlar. */
export async function davetKodunuKur({ denemesiz = false, programsiz = false, adimsiz = false, dongusuz = false } = {}) {
  const depodaki = readFileSync('firestore.rules', 'utf8');
  let content = depodaki.replace("return 'KODUN';", `return '${KOD}';`);
  if (content === depodaki) throw new Error('Kural metninde KODUN satırı yok');
  if (denemesiz) {
    // Denemelerden önceki kural metni: bu yola hiç izin yok.
    if (!content.includes('match /denemeler/')) throw new Error('Kural metninde denemeler yok');
    content = content.replace('match /denemeler/', 'match /yok/');
  }
  if (programsiz) {
    // Haftalık programdan önceki kural metni: bu yollara ve göreve bağlı kronometre kaydına izin yok.
    for (const [yeni, eski] of [
      ['match /haftalar/', 'match /yok1/'],
      ['match /ilerleme/', 'match /yok2/'],
      [", 'gorev', 'soru']", ']'],
    ] as const) {
      if (!content.includes(yeni)) throw new Error(`Kural metninde ${yeni} yok`);
      content = content.replace(yeni, eski);
    }
  }
  if (adimsiz) {
    // 3. parçadan önceki kural metni: yol haritası ve hedef çizgisi yok.
    for (const yeni of ['match /adimlar/', 'match /ayarlar/']) {
      if (!content.includes(yeni)) throw new Error(`Kural metninde ${yeni} yok`);
      content = content.replace(yeni, `match /yok-${yeni.slice(7)}`);
    }
  }
  if (dongusuz) {
    // 5. parçadan önceki kural metni: bu kayıtların hiçbirine izin yok.
    for (const yer of ['analizler', 'karne', 'gunler', 'sonraya', 'cihazlar', 'genel']) {
      const yeni = `match /${yer}/`;
      if (!content.includes(yeni)) throw new Error(`Kural metninde ${yeni} yok`);
      content = content.replace(yeni, `match /yok-${yer}/`);
    }
  }
  const y = await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-yks:securityRules', {
    method: 'PUT',
    headers: SAHIP,
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }),
  });
  if (!y.ok) throw new Error(await y.text());
}

let sira = 0;
export const yeniEposta = () => `ogrenci-${Date.now()}-${process.pid}-${sira++}@ornek.test`;

/** Yeni bir cihaz: ayrı depolama, ayrı oturum. */
export async function cihaz(browser: Browser): Promise<{ baglam: BrowserContext; sayfa: Page }> {
  const baglam = await browser.newContext();
  const sayfa = await baglam.newPage();
  return { baglam, sayfa };
}

export async function hesapAc(p: Page, eposta: string) {
  await p.goto(ADRES);
  await p.getByRole('button', { name: 'Yeni hesap' }).click();
  await p.getByLabel('E-posta').fill(eposta);
  await p.getByLabel('Parola').fill(PAROLA);
  await p.getByRole('button', { name: 'Hesap aç' }).click();
  await expect(p.getByRole('heading', { name: 'Son bir adım' })).toBeVisible();
}

/** Hesap açar ve Kronometre sekmesine geçer; uygulamanın kendisi Haftalık Programım ile açılır. */
export async function uyeOl(p: Page, eposta: string, alan = 'Sayısal') {
  await hesapAc(p, eposta);
  await p.getByRole('button', { name: alan }).click();
  await p.getByLabel('Davet kodu').fill(KOD);
  await p.getByRole('button', { name: 'Başla' }).click();
  await sekme(p, 'Kronometre');
  await expect(p.getByRole('heading', { name: 'Ne çalışacaksın?' })).toBeVisible();
}

export async function girisYap(p: Page, eposta: string) {
  await p.goto(ADRES);
  await p.getByLabel('E-posta').fill(eposta);
  await p.getByLabel('Parola').fill(PAROLA);
  await p.getByRole('button', { name: 'Giriş yap' }).click();
  await expect(p.getByRole('heading', { name: 'YKS Takip' })).toBeVisible();
  await sekme(p, 'Kronometre');
  await expect(p.getByRole('heading', { name: 'Kayıtlar' })).toBeVisible();
}

export async function baslat(p: Page, bolum: 'TYT' | 'AYT', ders: string) {
  await p.getByRole('button', { name: bolum, exact: true }).click();
  await p.getByRole('button', { name: ders, exact: true }).click();
  await p.getByRole('button', { name: `Başlat ${bolum} ${ders}` }).click();
  await expect(p.getByRole('timer')).toBeVisible();
}

export const sekme = (p: Page, ad: 'Denemelerim' | 'Kronometre' | 'Haftalık Programım') =>
  p.getByRole('navigation', { name: 'Sayfalar' }).getByRole('button', { name: ad }).click();

/** Köşedeki simgeden çıkış penceresine kadar gider ve "Çık"a basar. */
export async function cik(p: Page) {
  await p.getByRole('button', { name: 'Ayarlar', exact: true }).click();
  await p.getByRole('button', { name: 'Hesaptan çık' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Çık' }).click();
}

export const durdur = (p: Page) => p.getByRole('button', { name: 'Durdur' }).click();
export const esitlendi = (p: Page) => expect(p.getByText('Eşitlendi', { exact: true })).toBeVisible({ timeout: 25_000 });
export const satirlar = (p: Page) => p.locator('.liste li');

/** Service worker siteyi önbelleğe alana kadar bekler. */
export async function cevrimdisiHazir(p: Page) {
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50));
  });
}

/** Sayfayı yeniler ve Kronometre sekmesine geçer. */
export async function yenile(p: Page) {
  await p.reload();
  await sekme(p, 'Kronometre');
}

/** Uygulamayı kapatıp yeniden açar. */
export async function kapatAc(p: Page, arada: () => Promise<void> = async () => {}): Promise<Page> {
  const baglam = p.context();
  await p.close();
  await arada();
  const yeni = await baglam.newPage();
  await yeni.goto(ADRES);
  return yeni;
}

async function uidBul(eposta: string): Promise<string> {
  const y = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=test',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: eposta, password: PAROLA, returnSecureToken: true }),
    },
  );
  return ((await y.json()) as { localId: string }).localId;
}

/** Hesabın sunucudaki kayıtları. */
export async function sunucudaki(eposta: string, yer: string): Promise<{ id: string; [alan: string]: unknown }[]> {
  const y = await fetch(`${FS}/kullanicilar/${await uidBul(eposta)}/${yer}`, { headers: SAHIP });
  const { documents = [] } = (await y.json()) as { documents?: { name: string; fields: Record<string, object> }[] };
  return documents.map(({ name, fields }) => ({
    ...Object.fromEntries(Object.entries(fields).map(([a, v]) => [a, Object.values(v)[0]])),
    id: name.split('/').at(-1)!,
  }));
}
export async function sunucudanSil(eposta: string, yer: string, id: string) {
  const y = await fetch(`${FS}/kullanicilar/${await uidBul(eposta)}/${yer}/${id}`, { method: 'DELETE', headers: SAHIP });
  if (!y.ok) throw new Error(await y.text());
}

/** Sunucuya doğrudan bitmiş kayıtlar yazar. */
export async function kayitlariEkle(eposta: string, kayitlar: { ders: string; basla: number; dk: number }[]) {
  const localId = await uidBul(eposta);
  await Promise.all(
    kayitlar.map(async (k, i) => {
      const s = await fetch(`${FS}/kullanicilar/${localId}/oturumlar?documentId=k${i}`, {
        method: 'POST',
        headers: SAHIP,
        body: JSON.stringify({
          fields: {
            dersId: { stringValue: k.ders },
            baslangic: { timestampValue: new Date(k.basla).toISOString() },
            bitis: { timestampValue: new Date(k.basla + k.dk * 60_000).toISOString() },
            durum: { stringValue: 'tamam' },
            surum: { stringValue: `k${i}` },
            onceki: { stringValue: '' },
          },
        }),
      });
      if (!s.ok) throw new Error(await s.text());
    }),
  );
}

/**
 * Silmenin iki yazması arasında kapanmış uygulamayı kurar: sunucuda yalnız "siliniyor" işareti vardır,
 * silme cihazın günlüğünde bekler. Sayfa internetsiz olmalıdır; sonra yeniden açılır.
 */
export async function yarimSilme(p: Page, yer: 'oturumlar' | 'adimlar') {
  const uid = await p.evaluate(
    () => Object.keys(localStorage).find((k) => k.startsWith('yks-takip:bekleyen:'))!.split(':')[2]!,
  );
  const liste = await (await fetch(`${FS}/kullanicilar/${uid}/${yer}`, { headers: SAHIP })).json();
  const { name, fields } = liste.documents[0];
  const surum = `yarim-${yer}`;
  const yeni = { durum: { stringValue: 'siliniyor' }, surum: { stringValue: surum }, onceki: fields.surum };
  const maske = Object.keys(yeni).map((a) => `updateMask.fieldPaths=${a}`).join('&');
  const y = await fetch(`http://127.0.0.1:8080/v1/${name}?${maske}`, {
    method: 'PATCH',
    headers: SAHIP,
    body: JSON.stringify({ fields: yeni }),
  });
  if (!y.ok) throw new Error(await y.text());
  const deger = (v: Record<string, unknown>) => ('integerValue' in v ? Number(v.integerValue) : Object.values(v)[0]);
  const kayit = {
    ...Object.fromEntries(Object.entries(fields).map(([a, v]) => [a, deger(v as Record<string, unknown>)])),
    ...{ id: name.split('/').at(-1), surum, onceki: deger(fields.surum) },
  };
  await p.evaluate(
    ([anahtar, girdi]) => {
      localStorage.setItem(anahtar!, JSON.stringify([...JSON.parse(localStorage.getItem(anahtar!) ?? '[]'), girdi]));
    },
    [
      `yks-takip:bekleyen:${uid}`,
      yer === 'adimlar' ? { tur: 'sil', adim: kayit, temel: null } : { tur: 'sil', oturum: kayit },
    ] as [string, unknown],
  );
  return async () =>
    ((await (await fetch(`${FS}/kullanicilar/${uid}/${yer}`, { headers: SAHIP })).json()).documents ?? []).length;
}
