import { describe, expect, it } from 'vitest';
import {
  DERS_SINIRI,
  GOREV_ADI_SINIRI,
  elleDuzelt,
  elleyiKirp,
  emekGunu,
  emekVar,
  gorevleriKur,
  gununEmegi,
  gununHaftasi,
  haftaKimligi,
  haftaSonucu,
  haftaYaz,
  konulariKur,
  kronometreDersi,
  type Gorev,
  type Hafta,
  type HaftaVerisi,
  type Ilerleme,
} from '../../src/program';
import { degisiklikHesapla } from '../../src/programDegisikligi';
import { ORNEK_YAZI, TARIF, dakikaOku, programYaz, yaziyiCoz, type ProgramYazisi } from '../../src/programYazisi';
import type { Oturum } from '../../src/sure';

let sayac = 0;
const kimlikUret = () => `g${sayac++}`;

function coz(metin: string, acik: HaftaVerisi | null = null): ProgramYazisi {
  const s = yaziyiCoz(metin, acik);
  if ('hatalar' in s) throw new Error(JSON.stringify(s.hatalar));
  return s.yazi;
}
const nedenler = (metin: string, acik: HaftaVerisi | null = null) => {
  const s = yaziyiCoz(metin, acik);
  return 'hatalar' in s ? s.hatalar.map((h) => `${h.no}: ${h.neden}`) : [];
};
const damgala = (v: HaftaVerisi): Hafta => ({ ...v, id: haftaKimligi(v), durum: 'tamam', surum: 'A', onceki: '' });
const kur = (metin: string): Hafta =>
  damgala(
    degisiklikHesapla({ yazi: coz(metin), temel: null, hafta: null, gorevler: [], konular: [], kimlikUret }).yeni,
  );

const ilerleme = (h: Hafta, ad: string, ek: Partial<Ilerleme>): Ilerleme => {
  const [id, p] = Object.entries(h.gorevler).find(([, g]) => g.ad === ad)!;
  const { no: _, tur: __, ...plan } = p;
  const yapildigiGun = ek.yapildi ? plan.gun : '';
  return { ...plan, id, hafta: h.id, tur: 'gorev', yapildi: false, yapildigiGun, elle: {}, durum: 'tamam', surum: 'A', onceki: '', ...ek };
};
const oturum = (gorev: string, gun: string, dk: number, ek: Partial<Oturum> = {}): Oturum => {
  const baslangic = new Date(`${gun}T15:00:00`).getTime();
  return { id: `o${sayac++}`, dersId: 'tyt-matematik', baslangic, bitis: baslangic + dk * 60_000, durum: 'tamam', gorev, surum: 'A', onceki: '', ...ek };
};

/** Açık haftanın yazısını değiştirip uygular. `simdi`: o arada haftanın aldığı hal. */
function duzenle(
  h: Hafta,
  metin: string,
  { ilerlemeler = [], oturumlar = [], simdi = h }: { ilerlemeler?: Ilerleme[]; oturumlar?: Oturum[]; simdi?: Hafta } = {},
) {
  const temel = coz(programYaz(h, gorevleriKur(h, [], [])));
  return degisiklikHesapla({
    yazi: coz(metin, h),
    temel,
    hafta: simdi,
    gorevler: gorevleriKur(simdi, ilerlemeler, oturumlar),
    konular: konulariKur(simdi, ilerlemeler),
    kimlikUret,
  });
}
const yazisi = (h: HaftaVerisi) => programYaz(h, Object.values(h.gorevler));
const adlar = (h: HaftaVerisi) => Object.values(h.gorevler).map((g) => g.ad).sort();
const kimlik = (h: HaftaVerisi, ad: string) => Object.entries(h.gorevler).find(([, g]) => g.ad === ad)?.[0];

describe('yazı', () => {
  it('örnek yazı okunur, aynı biçimde geri yazılır', () => {
    const y = coz(ORNEK_YAZI);
    expect(y.hafta).toEqual({ baslangic: '2027-01-02', bitis: '2027-01-09' });
    expect(y.gunler.map((g) => [g.gun, g.enAz, g.gorevler.length])).toEqual([
      ['2027-01-02', 120, 3],
      ['2027-01-04', 180, 1],
    ]);
    expect(y.gunler[0]!.gorevler[1]).toEqual({
      ...{ sira: 2, no: 1, ders: 'Kimya', ad: 'Örnek konu tekrarı', tahmini: 60, hedefSoru: null },
      ...{ tur: 'hedef', yer: 'ev', not: 'akşam' },
    });
    expect(yazisi(kur(ORNEK_YAZI))).toBe(ORNEK_YAZI);
    expect(TARIF).toContain(ORNEK_YAZI);
  });

  it('sohbetten gelen süsler ve küçük yazım farkları sorun çıkarmaz', () => {
    const y = coz(
      [
        '```',
        '**hafta: 2.1.2027 – 9.1.2027**',
        '## Gün: 04/01/2027 pazartesi | En az 2,5 saat',
        '- 1. | Fizik | Test | 1 sa 30 dk | 20 | hedef | ev |',
        '| 2 | Fizik | Ek | - | – | EKSTRA | okul |',
        '---',
        'Kurallar:',
        '• Telefon kapalı',
        'Erken yat',
        '```',
      ].join('\r\n'),
    );
    expect(y.gunler[0]).toMatchObject({ gun: '2027-01-04', enAz: 150 });
    expect(y.gunler[0]!.gorevler).toMatchObject([
      { sira: 1, tahmini: 90, hedefSoru: 20, tur: 'hedef', yer: 'ev', not: '' },
      { sira: 2, tahmini: null, hedefSoru: null, tur: 'ekstra', yer: 'okul' },
    ]);
    expect(y.kurallar).toBe('Telefon kapalı\nErken yat');
  });

  it('aynı sıradaki satırların düzeni ve bütün bölümler gidip gelince korunur', () => {
    const metin = [
      'HAFTA: 26.12.2026 - 02.01.2027',
      '',
      'GÜN: 28.12.2026 Pazartesi | en az 2 saat 30 dk',
      '0 | Tarih | Z işi | 40 dk | - | Hedef | Okul',
      '0 | Fizik | A işi | 40 dk | 10 soru | Hedef | Okul',
      '2 | Kimya | Ek iş | - | - | Ekstra | Ev | not, virgüllü',
      '',
      'GÜN: 29.12.2026 Salı',
      '',
      'KONU HEDEFLERİ',
      '- İkinci',
      '- Birinci',
      '',
      'KURALLAR',
      '- GÜN: diye başlayan kural',
      '- iki',
    ].join('\n');
    expect(yazisi(kur(metin))).toBe(metin);
  });

  it('hatalı satır numarası ve nedeniyle söylenir', () => {
    const gun = 'GÜN: 04.01.2027 Pazartesi | en az 2 saat';
    const hafta = 'HAFTA: 02.01.2027 - 09.01.2027';
    const satir = (s: string) => nedenler(`${hafta}\n${gun}\n${s}`)[0];
    const iyi = '1 | Fizik | Test | 45 dk | 25 soru | Hedef | Ev';
    expect(satir(iyi)).toBeUndefined();
    expect(satir('1 | Fizik | Test | 45 dk | Hedef | Ev')).toMatch(/^3: Satırda eksik var/);
    expect(satir(`${iyi} | not | fazla`)).toMatch(/^3: Satırda fazla/);
    expect(satir('bir | Fizik | Test | 45 dk | - | Hedef | Ev')).toMatch(/sıra bir sayı/);
    expect(satir('1 | | Test | 45 dk | - | Hedef | Ev')).toBe('3: Dersin adı yok.');
    expect(satir('1 | Fizik | | 45 dk | - | Hedef | Ev')).toBe('3: Görevin adı yok.');
    expect(satir('1 | Fizik | Test | çok | - | Hedef | Ev')).toMatch(/dakika anlaşılmadı: "çok"/);
    expect(satir('1 | Fizik | Test | - | - | Hedef | Ev')).toMatch(/Tahmini dakika yazılmalı/);
    expect(satir('1 | Fizik | Test | 45 dk | az | Hedef | Ev')).toMatch(/Hedef soru anlaşılmadı/);
    expect(satir('1 | Fizik | Test | 45 dk | - | Önemli | Ev')).toMatch(/Tür Hedef/);
    expect(satir('1 | Fizik | Test | 45 dk | - | Hedef | Kafe')).toMatch(/Yer Ev ya da Okul/);
    expect(satir('0 | Fizik | Test | 45 dk | - | Hedef | Ev')).toMatch(/okulda yapılır/);
    expect(satir('Bugün dinlen')).toMatch(/Satırda eksik/);
    expect(nedenler(`${hafta}\nGÜN: 05.01.2027 Pazartesi\n${iyi}`)).toEqual(['2: 05.01.2027 Pazartesi değil, Salı.']);
    expect(nedenler(`${hafta}\nGÜN: 31.02.2027\n${iyi}`)[0]).toMatch(/^2: Doğrusu şöyle/);
    expect(nedenler(`${hafta}\nGÜN: 04.01.2027 | en az 2\n${iyi}`)[0]).toMatch(/en az süresi/);
    expect(nedenler(`${hafta}\nGÜN: 10.01.2027\n${iyi}`)[0]).toMatch(/^2: Bu gün haftanın dışında/);
    expect(nedenler(`${hafta}\n${gun}\n${iyi}\n${gun}`)).toEqual(['4: Bu gün iki kez yazılmış.']);
    expect(nedenler(`${hafta}\n${hafta}\n${gun}\n${iyi}`)).toEqual(['2: HAFTA satırı iki kez yazılmış.']);
    expect(nedenler('HAFTA: 09.01.2027 - 02.01.2027')).toEqual(['1: Haftanın bitişi başlangıcından sonra olmalı.']);
    expect(nedenler('HAFTA: 02.01.2027 - 09.02.2027')[0]).toMatch(/38 gün sürüyor/);
    expect(nedenler(`${hafta}\n${iyi}`)[0]).toMatch(/^2: Bu görev hangi günün/);
    expect(nedenler(`${hafta}\n${gun}\n${iyi}\nKURALLAR\n${iyi}`)[0]).toMatch(/^5: Görev satırı bir GÜN/);
    expect(nedenler(hafta)).toEqual(['0: Yazıda hiç görev yok.']);
    expect(nedenler(`${gun}\n${iyi}`)[0]).toMatch(/HAFTA satırını yaz/);
    expect(nedenler('')[0]).toMatch(/Yazı boş/);
    expect(nedenler('  ', kur(ORNEK_YAZI))[0]).toMatch(/Yazı boş/);
  });

  it('sınırı aşan ad kaydedilmez: uzun ders adı kronometre kaydını kaybettirirdi', () => {
    const dene = (ders: number, ad: number) =>
      nedenler(
        `HAFTA: 02.01.2027 - 09.01.2027\nGÜN: 04.01.2027\n1 | ${'d'.repeat(ders)} | ${'a'.repeat(ad)} | 45 dk | - | Hedef | Ev`,
      );
    expect(dene(DERS_SINIRI, GOREV_ADI_SINIRI)).toEqual([]);
    expect(dene(DERS_SINIRI + 1, 5)[0]).toMatch(/Dersin adı 40 harfi/);
    expect(dene(5, GOREV_ADI_SINIRI + 1)[0]).toMatch(/Görevin adı 200 harfi/);
  });

  it('süre yazımları', () => {
    expect(['45 dk', '45', '1 saat', '1,5 saat', '1.5 sa', '2 saat 15 dakika', '90dk'].map((s) => dakikaOku(s, true))).toEqual([
      45, 45, 60, 90, 90, 135, 90,
    ]);
    expect(dakikaOku('45', false)).toBeNull();
    expect(dakikaOku('kırk', true)).toBeNull();
  });
});

describe('günün haftası', () => {
  const eski = { baslangic: '2026-12-26', bitis: '2027-01-02' };
  const yeni = { baslangic: '2027-01-02', bitis: '2027-01-09' };
  it('ortak Cumartesi 12.00’ye kadar biten, sonra başlayan haftanındır', () => {
    expect(gununHaftasi([yeni, eski], '2027-01-02', 11)).toBe(eski);
    expect(gununHaftasi([yeni, eski], '2027-01-02', 12)).toBe(yeni);
    expect(gununHaftasi([yeni, eski], '2027-01-05', 9)).toBe(yeni);
  });
  it('öbür hafta yoksa var olan görünür', () => {
    expect(gununHaftasi([eski], '2027-01-02', 18)).toBe(eski);
    expect(gununHaftasi([yeni], '2027-01-02', 9)).toBe(yeni);
    expect(gununHaftasi([eski], '2027-01-03', 9)).toBeNull();
  });
  it('hafta adı', () => {
    expect(haftaYaz(yeni)).toBe('2 – 9 Ocak 2027');
    expect(haftaYaz(eski)).toBe('26 Aralık 2026 – 2 Ocak 2027');
  });
});

describe('emek', () => {
  const h = kur(ORNEK_YAZI);
  const bag = `${h.id}/${kimlik(h, 'Örnek test')}`;
  const bul = (l: Gorev[], ad: string) => l.find((g) => g.ad === ad)!;

  it('dakika ve soru kronometre kayıtlarından toplanır; bitmemiş ve onay bekleyen kayıt sayılmaz', () => {
    const g = bul(
      gorevleriKur(h, [], [
        oturum(bag, '2027-01-02', 30, { soru: 12 }),
        oturum(bag, '2027-01-02', 20, { soru: 8 }),
        oturum(bag, '2027-01-02', 200, { durum: 'onay' }),
        oturum(bag, '2027-01-02', 0, { durum: 'acik', bitis: null }),
      ]),
      'Örnek test',
    );
    expect(g).toMatchObject({ gercek: 50, cozulen: 20, gunluk: { '2027-01-02': { dk: 50, soru: 20 } } });
  });

  it('elle düzeltme toplamı tutturur, sonraki kronometre üstüne eklenir', () => {
    const oturumlar = [oturum(bag, '2027-01-02', 50, { soru: 20 })];
    const g = bul(gorevleriKur(h, [], oturumlar), 'Örnek test');
    const kayit = ilerleme(h, 'Örnek test', { elle: elleDuzelt(g, 40, 25, '2027-01-02') });
    expect(kayit.elle).toEqual({ '2027-01-02': { dk: -10, soru: 5 } });
    expect(bul(gorevleriKur(h, [kayit], oturumlar), 'Örnek test')).toMatchObject({ gercek: 40, cozulen: 25 });
    const sonra = [...oturumlar, oturum(bag, '2027-01-02', 15, { soru: 3 })];
    expect(bul(gorevleriKur(h, [kayit], sonra), 'Örnek test')).toMatchObject({ gercek: 55, cozulen: 28 });
    // Kronometre kaydı silinirse eksiye düşmez; yeniden yazılan toplam yine tutar.
    const silinmis = bul(gorevleriKur(h, [kayit], []), 'Örnek test');
    expect(silinmis).toMatchObject({ gercek: 0, cozulen: 5 });
    const yeni = { ...kayit, elle: elleDuzelt(silinmis, 30, 5, '2027-01-02') };
    expect(bul(gorevleriKur(h, [yeni], []), 'Örnek test')).toMatchObject({ gercek: 30, cozulen: 5 });
  });

  it('kronometre kaydı silinince ya da kısalınca eksi düzeltmenin fazlası atılır, sonraki çalışmadan düşülmez', () => {
    const uzun = oturum(bag, '2027-01-02', 50, { soru: 20 });
    const kayit = ilerleme(h, 'Örnek test', { elle: { '2027-01-02': { dk: -10, soru: 5 } } });
    const g = bul(gorevleriKur(h, [kayit], [uzun]), 'Örnek test');
    const k = elleyiKirp(g, uzun, null)!;
    expect(k).toEqual({ elle: { '2027-01-02': { dk: 0, soru: 5 } }, dk: 0, soru: 5 });
    const sonra = gorevleriKur(h, [{ ...kayit, elle: k.elle }], [oturum(bag, '2027-01-02', 30)]);
    expect(bul(sonra, 'Örnek test')).toMatchObject({ gercek: 30, cozulen: 5 });
    expect(elleyiKirp(g, uzun, { ...uzun, bitis: uzun.baslangic + 6 * 60_000 })).toMatchObject({
      elle: { '2027-01-02': { dk: -6, soru: 5 } },
      dk: 0,
      soru: 25,
    });
    expect(elleyiKirp(g, uzun, { ...uzun, bitis: uzun.baslangic + 45 * 60_000 })).toBeNull();
    // Kayıt o arada başka cihazda silinmiş: elle eklenen emek büyümez, eksi olan artıya geçmez.
    const arti = ilerleme(h, 'Örnek test', { elle: { '2027-01-02': { dk: 10, soru: -5 } } });
    const silinmis = bul(gorevleriKur(h, [arti], []), 'Örnek test');
    expect(elleyiKirp(silinmis, uzun, null)).toEqual({ elle: { '2027-01-02': { dk: 10, soru: 0 } }, dk: 10, soru: 0 });
  });

  it('taşınan görevin emeği çalışıldığı günde kalır; elle eklenen yazıldığı güne girer, azaltma önce o günden düşer', () => {
    const oturumlar = [oturum(bag, '2027-01-02', 130)];
    const id = kimlik(h, 'Örnek test')!;
    const tasinmis = { ...h, gorevler: { ...h.gorevler, [id]: { ...h.gorevler[id]!, gun: '2027-01-03' } } };
    const liste = gorevleriKur(tasinmis, [], oturumlar);
    expect(bul(liste, 'Örnek test')).toMatchObject({ gun: '2027-01-03', gercek: 130 });
    expect(gununEmegi(liste, '2027-01-02').dk).toBe(130);
    expect(gununEmegi(liste, '2027-01-03').dk).toBe(0);
    expect(elleDuzelt(bul(liste, 'Örnek test'), 150, 0, '2027-01-03')).toEqual({ '2027-01-03': { dk: 20, soru: 0 } });
    expect(elleDuzelt(bul(liste, 'Örnek test'), 100, 0, '2027-01-03')).toEqual({ '2027-01-02': { dk: -30, soru: 0 } });
    // Salı eklenen 20 dakika 15'e indirilirse Salı'dan düşer, önceki günün emeğine dokunulmaz.
    const elle = elleDuzelt(bul(liste, 'Örnek test'), 150, 0, '2027-01-05');
    const sali = bul(gorevleriKur(tasinmis, [ilerleme(tasinmis, 'Örnek test', { elle })], oturumlar), 'Örnek test');
    expect(sali.gunluk).toEqual({ '2027-01-02': { dk: 130, soru: 0 }, '2027-01-05': { dk: 20, soru: 0 } });
    expect(elleDuzelt(sali, 145, 0, '2027-01-05')).toEqual({ '2027-01-05': { dk: 15, soru: 0 } });
  });

  it('elle eklenen emeğin günü: haftanın içindeyse bugün, değilse görevin günü', () => {
    const g = bul(gorevleriKur(h, [], []), 'Örnek test');
    expect(emekGunu(g, '2027-01-05')).toBe('2027-01-05');
    expect(emekGunu(g, '2027-01-09')).toBe('2027-01-09');
    expect(emekGunu(g, '2027-01-10')).toBe('2027-01-02');
    expect(emekGunu(g, '2027-01-01')).toBe('2027-01-02');
  });

  it('planda karşılığı kalmayan emek gizlenmez, Ekstra olarak görünür', () => {
    const liste = gorevleriKur(
      h,
      [{ ...ilerleme(h, 'Ek test', { yapildi: true }), id: 'yok1' }],
      [oturum(`${h.id}/yok2`, '2027-01-04', 25), oturum('2027-01-09_2027-01-16/yok3', '2027-01-09', 25)],
    );
    expect(liste.filter((g) => !g.planda)).toMatchObject([
      { id: 'yok1', ad: 'Ek test', tur: 'ekstra', yapildi: true, gun: '2027-01-02' },
      { id: 'yok2', ad: 'Yazıdan çıkarılan görev', ders: 'TYT Matematik', gercek: 25, gun: '2027-01-04' },
    ]);
  });

  it('sonuç yazısı', () => {
    const l = gorevleriKur(h, [ilerleme(h, 'Örnek test', { yapildi: true })], [oturum(bag, '2027-01-02', 50, { soru: 20 })]);
    const s = haftaSonucu(h, l, konulariKur(h, []));
    expect(s).toContain('HAFTA SONUCU: 02.01.2027 - 09.01.2027');
    expect(s).toContain('Yapıldı: TYT Matematik | Örnek test | Hedef, Ev | çalışılan 50 dk / tahmini 45 dk | çözülen 20 / hedef 25 soru');
    expect(s).toContain('Gün toplamı: 1 / 3 görev, çalışılan 50 dk, çözülen 20 soru');
    expect(s).toContain('Bitmedi: Örnek konu bitecek');
    expect(s).toContain('Görev: 1 / 4');
    // Programda olmayan günde çalışılan da görünür; günlerin toplamı haftanınkini tutar.
    const carsamba = haftaSonucu(h, gorevleriKur(h, [], [oturum(bag, '2027-01-06', 30)]), []);
    expect(carsamba).toContain('GÜN: 06.01.2027 Çarşamba\nGün toplamı: 0 / 0 görev, çalışılan 30 dk, çözülen 0 soru');
  });

  it('ders adı kronometre dersine yalnızca tek karşılığı varsa çevrilir', () => {
    expect(kronometreDersi('tyt  matematik', 'sayisal')).toBe('tyt-matematik');
    expect(kronometreDersi('Paragraf', 'sayisal')).toBe('tyt-paragraf');
    expect(kronometreDersi('Kimya', 'sayisal')).toBe('Kimya');
    expect(kronometreDersi('Kimya', 'dil')).toBe('tyt-kimya');
  });
});

describe('programı düzenleme', () => {
  const h = kur(ORNEK_YAZI);
  const bag = `${h.id}/${kimlik(h, 'Örnek test')}`;

  it('değişmeyen yazı hiçbir şeyi değiştirmez', () => {
    const d = duzenle(h, ORNEK_YAZI, { ilerlemeler: [ilerleme(h, 'Ek test', { yapildi: true })] });
    expect(d.degisti).toBe(false);
    expect(d.yeni.gorevler).toEqual(h.gorevler);
    expect(d.ozet).toMatchObject({ gun: 2, gorev: 4, dakika: 190, soru: 25, eklenen: [], degisen: [], silinen: [] });
  });

  it('satır değişince aynı adlı görev kimliğini, dolayısıyla emeğini korur', () => {
    const d = duzenle(h, ORNEK_YAZI.replace('1 | TYT Matematik | Örnek test | 45 dk | 25 soru', '3 | TYT Geometri | örnek  test | 50 dk | 30 soru'));
    expect(kimlik(d.yeni, 'örnek  test')).toBe(kimlik(h, 'Örnek test'));
    expect(d.ozet).toMatchObject({ degisen: ['örnek  test'], eklenen: [], silinen: [], cakisan: [] });
  });

  it('aynı günde aynı adlı iki görevden biri çıkınca öbürünün emeği karışmaz', () => {
    const iki = kur(ORNEK_YAZI.replace('2 | Kimya | Örnek konu tekrarı', '2 | Kimya | Örnek test'));
    const kimya = Object.entries(iki.gorevler).find(([, g]) => g.ders === 'Kimya')![0];
    const d = duzenle(iki, yazisi(iki).split('\n').filter((s) => !s.startsWith('1 |')).join('\n'));
    expect(kimlik(d.yeni, 'Örnek test')).toBe(kimya);
  });

  it('yazıdan çıkan görev: emek varsa Ekstra kalır, yoksa silinir', () => {
    const metin = ORNEK_YAZI.split('\n').filter((s) => !/^[13] \|/.test(s)).join('\n');
    const bos = ilerleme(h, 'Ek test', {});
    const d = duzenle(h, metin, { ilerlemeler: [bos], oturumlar: [oturum(bag, '2027-01-02', 10)] });
    expect(d.yeni.gorevler[kimlik(h, 'Örnek test')!]).toMatchObject({ ad: 'Örnek test', tur: 'ekstra', gun: '2027-01-02' });
    expect(kimlik(d.yeni, 'Ek test')).toBeUndefined();
    expect(d.silinecek).toEqual([bos]);
    expect(d.ozet).toMatchObject({ ekstraKalan: ['Örnek test'], silinen: ['Ek test'], gorev: 3 });
    // Kronometresi çalışan ya da işaretli görev de emektir.
    const acik = duzenle(h, metin, { oturumlar: [oturum(bag, '2027-01-02', 0, { durum: 'acik', bitis: null })] });
    expect(acik.ozet.ekstraKalan).toEqual(['Örnek test']);
    const isaretli = duzenle(h, metin, { ilerlemeler: [ilerleme(h, 'Örnek test', { yapildi: true })] });
    expect(isaretli.ozet.ekstraKalan).toEqual(['Örnek test']);
  });

  it('HAFTA satırı yoksa yalnızca yazılan gün değişir', () => {
    const d = duzenle(h, 'GÜN: 04.01.2027 Pazartesi\n1 | Fizik | Yeni iş | 30 dk | - | Hedef | Ev');
    expect(adlar(d.yeni)).toEqual(['Ek test', 'Yeni iş', 'Örnek konu tekrarı', 'Örnek test'].sort());
    expect(d.yeni.gunler).toEqual({ '2027-01-02': 120, '2027-01-04': 180 });
    expect(d.yeni.kurallar).toBe('Örnek kural');
    expect(Object.values(d.yeni.konular)).toHaveLength(1);
    expect(d.ozet).toMatchObject({ eklenen: ['Yeni iş'], silinen: ['Örnek sayfalar'], cikanGunler: [] });
  });

  it('HAFTA satırı varsa yazılmayan gün çıkar ve özette söylenir', () => {
    const d = duzenle(h, 'HAFTA: 02.01.2027 - 09.01.2027\nGÜN: 04.01.2027\n0 | Geometri | Örnek sayfalar | 60 dk | - | Hedef | Okul');
    expect(d.ozet.cikanGunler).toEqual(['2027-01-02']);
    expect(d.ozet.silinen).toHaveLength(3);
    expect(d.ozet.silinenKonular).toEqual(['Örnek konu bitecek']);
    expect(d.yeni.gunler).toEqual({ '2027-01-04': null });
    expect(d.yeni.kurallar).toBe('');
  });

  it('başka tarihli yazı yeni hafta açar', () => {
    const d = degisiklikHesapla({ yazi: coz(ORNEK_YAZI), temel: null, hafta: null, gorevler: [], konular: [], kimlikUret });
    expect(d).toMatchObject({ kimlik: '2027-01-02_2027-01-09', eski: null, degisti: true });
    expect(d.ozet).toMatchObject({ gun: 2, gorev: 4, dakika: 190, soru: 25 });
  });

  describe('kutu açıkken başka cihazda değişen program geri alınmaz', () => {
    const baskaCihaz = (degis: (m: string) => string) => damgala(duzenle(h, degis(ORNEK_YAZI)).yeni);
    const cuma = (m: string) => m.replace('en az 3 saat', 'en az 4 saat');

    it('değiştirilen satır', () => {
      const simdi = baskaCihaz((m) => m.replace('25 soru', '40 soru').replace('- Örnek kural', '- Başka kural'));
      const d = duzenle(h, cuma(ORNEK_YAZI), { simdi });
      expect(Object.values(d.yeni.gorevler).find((g) => g.ad === 'Örnek test')!.hedefSoru).toBe(40);
      expect(d.yeni.kurallar).toBe('Başka kural');
      expect(d.yeni.gunler['2027-01-04']).toBe(240);
      expect(d.ozet).toMatchObject({ cakisan: [], degisen: ['4 Ocak Pazartesi "en az" süresi'] });
    });

    it('eklenen, çıkarılan ve taşınan görev', () => {
      const eklenmis = baskaCihaz((m) => m.replace('GÜN: 04', '4 | Fizik | Tablette eklenen | 30 dk | - | Hedef | Ev\n\nGÜN: 04').replace('3 | TYT Matematik | Ek test | 25 dk | - | Yetişirse | Ev\n', ''));
      const d = duzenle(h, cuma(ORNEK_YAZI), { simdi: eklenmis });
      expect(adlar(d.yeni)).toContain('Tablette eklenen');
      expect(adlar(d.yeni)).not.toContain('Ek test');
      expect(d.ozet).toMatchObject({ eklenen: [], silinen: [] });

      const id = kimlik(h, 'Ek test')!;
      const tasinmis = { ...h, gorevler: { ...h.gorevler, [id]: { ...h.gorevler[id]!, gun: '2027-01-04' } } };
      const t = duzenle(h, cuma(ORNEK_YAZI), { simdi: tasinmis });
      expect(t.yeni.gorevler[id]!.gun).toBe('2027-01-04');
      expect(Object.keys(t.yeni.gorevler)).toHaveLength(4);
    });

    it('aynı satır iki yerde de değiştiyse özette söylenir', () => {
      const simdi = baskaCihaz((m) => m.replace('25 soru', '40 soru').replace('- Örnek kural', '- Başka kural'));
      const d = duzenle(h, ORNEK_YAZI.replace('25 soru', '30 soru').replace('- Örnek kural', '- Benim kuralım'), { simdi });
      expect(d.ozet.cakisan).toEqual(['Örnek test', 'KURALLAR']);
      expect(Object.values(d.yeni.gorevler).find((g) => g.ad === 'Örnek test')!.hedefSoru).toBe(30);
    });

    it('"en az" süresi iki yerde de değiştiyse ya da silinen satır orada değiştiyse özette söylenir', () => {
      const simdi = baskaCihaz((m) => m.replace('en az 3 saat', 'en az 5 saat').replace('Ek test | 25 dk', 'Ek test | 35 dk'));
      const d = duzenle(h, cuma(ORNEK_YAZI).split('\n').filter((s) => !s.includes('Ek test')).join('\n'), { simdi });
      expect(d.yeni.gunler['2027-01-04']).toBe(240);
      expect(d.ozet).toMatchObject({ silinen: ['Ek test'], cakisan: ['Ek test', '4 Ocak Pazartesi "en az" süresi'] });
    });
  });

  it('konu hedefinin işareti düzenlemede kalır, çıkarılan hedef özette yazar', () => {
    const id = Object.keys(h.konular)[0]!;
    const kayit: Ilerleme = { ...ilerleme(h, 'Ek test', { yapildi: true }), id, tur: 'konu' };
    const d = duzenle(h, ORNEK_YAZI.replace('- Örnek konu bitecek', '- Yeni hedef\n- örnek konu bitecek'), { ilerlemeler: [kayit] });
    expect(d.yeni.konular[id]).toEqual({ sira: 1, ad: 'örnek konu bitecek' });
    const c = duzenle(h, ORNEK_YAZI.replace('- Örnek konu bitecek', '- Yeni hedef'), { ilerlemeler: [kayit] });
    expect(c.ozet.silinenKonular).toEqual(['Örnek konu bitecek']);
    expect(c.silinecek).toEqual([kayit]);
  });

  it('emek ölçüsü', () => {
    const [g] = gorevleriKur(h, [], []);
    expect(emekVar(g!)).toBe(false);
    expect(emekVar({ ...g!, cozulen: 1 })).toBe(true);
  });
});
