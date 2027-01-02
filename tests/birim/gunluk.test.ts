import { expect, it } from 'vitest';
import type { Deneme } from '../../src/deneme';
import {
  adresi,
  bekleyeneEkle,
  gosterilecekRetler,
  ilerlemeleriUnut,
  kabulEdildi,
  kabulEdilmeyenler,
  kabulYaz,
  kayitOf,
  oku,
  reddet,
  reddiKapat,
  type Girdi,
  type ProgramGirdisi,
} from '../../src/gunluk';
import type { Ilerleme } from '../../src/program';
import type { Oturum } from '../../src/sure';

const o: Oturum = { id: 'x', dersId: 'tyt-fizik', baslangic: 1, bitis: 2, durum: 'tamam', surum: 'B', onceki: 'A' };
const yaz: Girdi = { tur: 'yaz', oturum: o };

it('sunucuda bizim damgamız varsa kabul edilmiştir', () => {
  expect(kabulEdildi(yaz, o)).toBe(true);
  expect(kabulEdildi(yaz, { ...o, surum: 'C', onceki: 'B' })).toBe(true);
});

it('başka cihazın damgası varsa ya da kayıt yoksa reddedilmiştir', () => {
  expect(kabulEdildi(yaz, { ...o, surum: 'Z', onceki: 'A' })).toBe(false);
  expect(kabulEdildi(yaz, null)).toBe(false);
});

it('başlatma, kayıt sunucudaysa kabul edilmiştir; sonradan kaç kez değiştiği fark etmez', () => {
  const baslat: Girdi = { tur: 'yaz', oturum: { ...o, bitis: null, durum: 'acik', surum: 'A', onceki: '' } };
  expect(kabulEdildi(baslat, { ...o, surum: 'D', onceki: 'C' })).toBe(true);
  expect(kabulEdildi(baslat, null)).toBe(false);
});

it('silme, kayıt sunucudan kalkınca kabul edilmiştir', () => {
  expect(kabulEdildi({ tur: 'sil', oturum: o }, null)).toBe(true);
  expect(kabulEdildi({ tur: 'sil', oturum: o }, o)).toBe(false);
});

const deneme = (surum: string): Deneme => ({
  id: 'd',
  tur: 'tyt',
  tarih: '2026-01-10',
  ad: 'Örnek',
  sure: null,
  not: '',
  sonuclar: { turkce: { d: 30, y: 6, b: 4 } },
  durum: 'tamam',
  surum,
  onceki: 'A',
});
const kalan = (uid: string) => oku('reddedilen', uid).map((g) => kayitOf(g).surum);

it('kaydedilemeyen denemenin sayıları sonraki retle silinmez; kronometre kaydında yalnız son ret kalır', () => {
  reddet('u1', { tur: 'yaz', deneme: deneme('B') });
  reddet('u1', { tur: 'yaz', deneme: deneme('C') });
  reddet('u1', { tur: 'sil', deneme: deneme('D') });
  expect(kalan('u1')).toEqual(['B', 'C', 'D']);
  reddiKapat('u1', 'C');
  expect(kalan('u1')).toEqual(['B', 'D']);

  reddet('u2', yaz);
  reddet('u2', { tur: 'yaz', oturum: { ...o, surum: 'E' } });
  expect(kalan('u2')).toEqual(['E']);
});

it('diske yazılamıyorsa günlük bellekte birikir', () => {
  // Bu ortamda localStorage yoktur: her yazma başarısızdır.
  bekleyeneEkle('u3', yaz);
  bekleyeneEkle('u3', { tur: 'yaz', deneme: deneme('F') });
  expect(oku('bekleyen', 'u3')).toHaveLength(2);
});

const program = (surum: string, onceki: string): ProgramGirdisi => ({
  tur: 'yaz',
  program: { id: 'h', baslangic: '2027-01-02', bitis: '2027-01-09', surum, onceki },
  metin: 'yazı',
  temel: null,
  aciklama: null,
});
const ilerleme = (id: string, surum: string, onceki: string): Girdi => ({
  tur: 'yaz',
  ilerleme: {
    ...{ id, hafta: 'h', tur: 'gorev', gun: '2027-01-04', sira: 1, ders: 'Fizik', ad: 'Örnek', yer: 'ev', tahmini: 45 },
    ...{ hedefSoru: null, not: '', yapildi: true, yapildigiGun: '2027-01-04', elle: {}, durum: 'tamam', surum, onceki },
  } as Ilerleme,
  dk: 0,
  soru: 0,
});

it('iki cihaz aynı haftayı ya da aynı görevin işaretini açarsa ikincisi kabul edilmiş sayılmaz', () => {
  for (const g of [program('B', ''), ilerleme('g', 'B', '')]) {
    expect(kabulEdildi(g, { surum: 'A', onceki: '' })).toBe(false);
    expect(kabulEdildi(g, { surum: 'B', onceki: '' })).toBe(true);
    expect(kabulEdildi(g, { surum: 'C', onceki: 'B' })).toBe(true);
    expect(kabulEdildi(g, null)).toBe(false);
  }
});

it('kaydedilemeyen program yazısı ve görev emeği, sonraki retle silinmez', () => {
  reddet('u4', program('B', 'A'));
  reddet('u4', program('C', 'A'));
  reddet('u4', ilerleme('g', 'D', 'A'));
  reddet('u4', ilerleme('g', 'E', 'A'));
  expect(kalan('u4')).toEqual(['B', 'C', 'D', 'E']);
});

it('bilerek kaldırılan görevin bekleyen işareti unutulur, öbürleri kalır', () => {
  bekleyeneEkle('u5', ilerleme('g1', 'A', ''));
  bekleyeneEkle('u5', ilerleme('g2', 'B', ''));
  bekleyeneEkle('u5', yaz);
  ilerlemeleriUnut('u5', ['g1']);
  expect(oku('bekleyen', 'u5').map((g) => kayitOf(g).id)).toEqual(['g2', 'x']);
});

const kalanSurumler = (liste: ProgramGirdisi[], sunucu: { surum: string; onceki: string } | null) =>
  kabulEdilmeyenler(liste, (g) => kabulEdildi(g, sunucu)).map((g) => g.program.surum);

it('art arda değişen programda kabul edilmeyen her yazı ayrı ayrı bulunur', () => {
  const liste = [program('B', 'A'), program('C', 'B'), program('D', 'C')];
  // Tablet önce davranmış: hiçbiri geçmemiştir.
  expect(kalanSurumler(liste, { surum: 'Z', onceki: 'A' })).toEqual(['B', 'C', 'D']);
  expect(kalanSurumler(liste, null)).toEqual(['B', 'C', 'D']);
  // Sonuncusu geçtiyse dayandığı öncekiler de geçmiştir.
  expect(kalanSurumler(liste, { surum: 'D', onceki: 'C' })).toEqual([]);
  expect(kalanSurumler(liste, { surum: 'Y', onceki: 'D' })).toEqual([]);
  expect(kalanSurumler(liste, { surum: 'B', onceki: 'A' })).toEqual(['C', 'D']);
  // Retten sonra yeniden kaydedilen yazı geçti diye reddedilen unutulmaz.
  expect(kalanSurumler([program('B', 'A'), program('E', 'Z')], { surum: 'E', onceki: 'Z' })).toEqual(['B']);
});

it('kabul edilen değişiklik, dayandığı öncekileri de günlükten çıkarır; başkasına dokunmaz', () => {
  for (const g of [program('X', 'W'), program('B', 'A'), program('C', 'B')]) bekleyeneEkle('u6', g);
  kabulYaz('u6', 'C');
  expect(oku('bekleyen', 'u6').map((g) => kayitOf(g).surum)).toEqual(['X']);
});

it('silinip aynı tarihlerle yeniden açılan hafta geçtiyse silme reddedilmiş sayılmaz', () => {
  const liste = [program('B', 'A'), { ...program('C', 'B'), tur: 'sil' as const, metin: null }, program('N', '')];
  expect(kalanSurumler(liste, { surum: 'N', onceki: '' })).toEqual([]);
  // Silme yoksa hafta başka cihazda silinmiştir: önceki yazı kabul edilmemiştir.
  expect(kalanSurumler([program('B', 'A'), program('N', '')], { surum: 'N', onceki: '' })).toEqual(['B']);
});

it('sessiz girdi reddedilince ikinci bir uyarı çıkmaz', () => {
  const g: Girdi = { ...program('B', 'A'), sessiz: true };
  bekleyeneEkle('u7', g);
  reddet('u7', g);
  expect(oku('bekleyen', 'u7')).toEqual([]);
  expect(kalan('u7')).toEqual([]);
});

it('yol haritası adımının reddi, dokunulan alanları bilmek için önceki haliyle saklanır', () => {
  const eski = { ad: 'Örnek', grup: '', bitis: '2027-01-10', bitti: false, not: '' };
  const yaz = (surum: string, onceki: string): Girdi => ({
    tur: 'yaz',
    adim: { ...eski, bitis: '2027-01-12', id: 'a', sira: 1, durum: 'tamam', surum, onceki },
    temel: eski,
  });
  // Rastgele kimlikli yeni adım sunucudaysa eklenmiştir; değişiklik damgasına bakılarak anlaşılır.
  expect(kabulEdildi(yaz('A', ''), { surum: 'C', onceki: 'B' })).toBe(true);
  expect(kabulEdildi(yaz('B', 'A'), { surum: 'Z', onceki: 'A' })).toBe(false);
  bekleyeneEkle('u-adim', yaz('B', 'A'));
  reddet('u-adim', yaz('B', 'A'));
  expect(oku('bekleyen', 'u-adim')).toEqual([]);
  expect(oku('reddedilen', 'u-adim')).toMatchObject([{ temel: { bitis: '2027-01-10' }, adim: { bitis: '2027-01-12' } }]);
});

it('ret geldikten sonra, uyarı çıkmadan aynı kayda yeni değişiklik yapılırsa eskisi yine gösterilir', () => {
  const g = (surum: string, onceki: string, tur: 'yaz' | 'sil' = 'yaz'): Girdi => ({
    tur,
    deneme: { ...deneme(surum), onceki },
  });
  const goster = (liste: Girdi[], denetlenen: string[], ...kabul: string[]) =>
    gosterilecekRetler(liste, denetlenen, (x) => kabul.includes(kayitOf(x).surum)).map((x) => kayitOf(x).surum);
  // Birbirine dayananların yalnız sonuncusu gösterilir; o kabul edildiyse hiçbiri.
  expect(goster([g('B', 'A'), g('C', 'B')], ['B', 'C'])).toEqual(['C']);
  expect(goster([g('B', 'A'), g('C', 'B')], ['B', 'C'], 'C')).toEqual([]);
  // Yeni değişiklik öbür cihazın haline (X) dayanıyor: eskisi onunla kabul edilmiş sayılmaz.
  expect(goster([g('B', 'A'), g('C', 'X')], ['B', 'C'], 'C')).toEqual(['B']);
  expect(goster([g('B', 'A'), g('C', 'X')], ['B', 'C'])).toEqual(['B', 'C']);
  // Yenisinin sonucu daha belli değilse yalnız ona dayanmayan gösterilir.
  expect(goster([g('B', 'A'), g('C', 'X')], ['B'])).toEqual(['B']);
  expect(goster([g('B', 'A'), g('C', 'B')], ['B'])).toEqual([]);
  // Kullanıcı kaydı sildiyse öncekiler aranmaz.
  expect(goster([g('B', 'A'), g('C', 'X', 'sil')], ['B', 'C'], 'C')).toEqual([]);
});

it('deneme ile analizinin kimliği aynıdır; biri öbürünün günlüğünü silmez', () => {
  const analiz = (surum: string, onceki: string, tur: 'yaz' | 'sil' = 'yaz'): Girdi => ({
    ...{ tur, yer: 'analizler', temel: null },
    kayit: { id: 'd', kacanlar: {}, konular: {}, durum: 'tamam', surum, onceki },
  });
  expect(adresi(analiz('A', ''))).toBe('analizler/d');
  expect(adresi({ tur: 'yaz', deneme: deneme('B') })).toBe('denemeler/d');

  // Kabul edilen deneme, analizin silme girdisini kendi zincirine katmaz.
  bekleyeneEkle('u8', analiz('S', 'R', 'sil'));
  bekleyeneEkle('u8', { tur: 'yaz', deneme: { ...deneme('B'), onceki: '' } });
  kabulYaz('u8', 'B');
  expect(oku('bekleyen', 'u8').map((g) => kayitOf(g).surum)).toEqual(['S']);

  reddet('u9', analiz('A', ''));
  reddet('u9', { tur: 'sil', deneme: deneme('B') });
  expect(kalan('u9')).toEqual(['A', 'B']);

  // Kimliği rastgele değildir: başka cihaz aynı kaydı açtıysa bizimki kabul edilmemiştir.
  expect(kabulEdildi(analiz('A', ''), { surum: 'Z', onceki: '' })).toBe(false);
  expect(kabulEdildi(analiz('A', ''), { surum: 'A', onceki: '' })).toBe(true);
});
