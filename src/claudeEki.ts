import { sebepAdi } from './analiz';
import type { Alan } from './dersler';
import { iyelikli } from './ek';
import { karneSatirlari, type KarneKonusu } from './karne';
import { dkYaz } from './program';
import type { HaftaKaynagi } from './skor';
import { gelecekTekrarlar, konununDersi, type KonuDurumu } from './tekrar';
import { EN_AZ_ORNEK, gunTemposu } from './tempo';

const KONU_SAYISI = 5;

/** "Haftayı Claude'a gönder" metninin sonu. Verisi olmayan bölüm yazılmaz; hiçbiri yoksa boştur. */
export function claudeEki(
  kaynaklar: HaftaKaynagi[],
  konular: Map<string, KarneKonusu>,
  durumlar: Map<string, KonuDurumu>,
  alan: Alan,
  bugun: string,
): string {
  const tempo = gunTemposu(kaynaklar, bugun).filter((t) => t.adet >= EN_AZ_ORNEK);
  const kaybettiren = (['tyt', 'ayt'] as const)
    .flatMap((s) => karneSatirlari(konular.values(), s))
    .filter((s) => s.kacan > 0)
    .sort((a, b) => b.kacan - a.kacan)
    .slice(0, KONU_SAYISI);
  const yaz = (k: KarneKonusu) => `${konununDersi(k, alan)} | ${k.ad}`;
  const ortalama = (dk: number) => dkYaz(Math.round(dk));

  const bolumler: [baslik: string, satirlar: string[]][] = [
    [
      'GERÇEK TEMPO (son haftaların ortalaması)',
      tempo.map((t) => `${t.tur}: planlanan ${ortalama(t.plan)}, çalışılan ${ortalama(t.calisilan)}`),
    ],
    [
      'EN ÇOK KAYBETTİREN KONULAR (son beş deneme)',
      kaybettiren.map(({ konu, kacan, bos, sebepler }) =>
        [
          `${yaz(konu)} | ${kacan} soru kaçtı${bos > 0 ? `, ${iyelikli(bos)} boş` : ''}`,
          sebepler.map((s) => `${sebepAdi(s.sebep)} ${s.sayi}`).join(', '),
        ]
          .filter(Boolean)
          .join(' | '),
      ),
    ],
    ['ÖNÜMÜZDEKİ HAFTA GELECEK TEKRARLAR', gelecekTekrarlar(konular.values(), durumlar, bugun).map(yaz)],
  ];
  return [
    ...bolumler.flatMap(([baslik, satirlar]) => (satirlar.length > 0 ? ['', baslik, ...satirlar] : [])),
    ...(tempo.length > 0 ? ['', 'Yeni haftayı yazarken günlük süreleri bu ortalamaların çok üstüne çıkarma.'] : []),
  ].join('\n');
}
