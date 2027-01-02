import { describe, expect, it } from 'vitest';
import { gorevleriKur, tarihEkle, noktaliTarih, type Hafta } from '../../src/program';
import type { HaftaKaynagi } from '../../src/skor';
import type { Oturum } from '../../src/sure';
import { gunTemposu, planUyarilari, tempoHaftalari } from '../../src/tempo';
import { kur, oturum } from './yardim';

const CUMARTESI = '2027-01-02';
/** `no` hafta sonraki, Cumartesi'den Cumartesi'ye hafta. Günler haftanın başından sayılır: 0 ilk, 7 son Cumartesi. */
const hafta = (no: number, plan: Record<number, number>): Hafta => {
  const gun = (i: number) => noktaliTarih(tarihEkle(CUMARTESI, no * 7 + i));
  const gunler = Object.entries(plan).map(([i, dk]) => `GÜN: ${gun(Number(i))}\n1 | Fizik | İş ${i} | ${dk} dk | - | Hedef | Ev`);
  return kur([`HAFTA: ${gun(0)} - ${gun(7)}`, ...gunler].join('\n'));
};
/** Günlere göre çalışılan dakika; göreve bağlı olmadan. */
const kaynak = (no: number, plan: Record<number, number>, calisilan: Record<number, number>): HaftaKaynagi => {
  const h = hafta(no, plan);
  const bagsiz = Object.entries(calisilan).map(([i, dk]): Oturum => {
    const { gorev: _, ...o } = oturum('', tarihEkle(h.baslangic, Number(i)), dk);
    return o;
  });
  return { hafta: h, gorevler: gorevleriKur(h, [], []), bagsiz, obur: [] };
};
// Günler: 0 Cumartesi, 1 Pazar, 2 Pazartesi, 3 Salı, ... 7 son Cumartesi.
const BUGUN = tarihEkle(CUMARTESI, 3 * 7 + 1);

describe('gerçekçi plan uyarısı', () => {
  const eskiler = [kaynak(0, { 3: 100 }, { 3: 60 }), kaynak(1, { 3: 100 }, { 3: 100 }), kaynak(2, { 3: 100 }, { 3: 80 })];

  it('ortalamanın hem 1,3 katını hem 30 dakika fazlasını aşan güne uyarı çıkar', () => {
    const uyari = (dk: number) => planUyarilari(hafta(3, { 3: dk }), eskiler, BUGUN)!.uyarilar[0];
    expect(uyari(200)).toBe('Salı için 200 dk yazdın, son 3 Salı’da ortalama 80 dk yaptın.');
    expect(uyari(111)).toContain('Salı için 111 dk');
    expect(uyari(110)).toBeUndefined();
    // 300 dakikanın üstüne 40 eklemek 1,3 katını aşmaz.
    const cok = eskiler.map((_, i) => kaynak(i, { 3: 300 }, { 3: 300 }));
    expect(planUyarilari(hafta(3, { 3: 340 }), cok, BUGUN)).toEqual({ yeterli: true, uyarilar: [] });
  });

  it('programı olup çalışılmayan gün sıfırdır; programı da çalışması da olmayan gün ve kaydı olmayan hafta sayılmaz', () => {
    const iki = [kaynak(0, { 2: 50, 3: 100 }, { 2: 40 }), kaynak(1, { 2: 50 }, { 2: 40 }), kaynak(2, { 3: 100 }, {})];
    expect(gunTemposu(iki, BUGUN)).toMatchObject([
      { tur: 'Pazartesi', adet: 2, calisilan: 40, plan: 50 },
      { tur: 'Salı', adet: 1, calisilan: 0 },
    ]);
  });

  it('haftanın ilk Cumartesi’si ilklerle, son Cumartesi’si sonlarla karşılaştırılır', () => {
    const plan = { 0: 60, 7: 60 };
    const iki = [0, 1].map((no) => kaynak(no, plan, { 0: 120, 7: 10 }));
    const { uyarilar } = planUyarilari(hafta(3, { 7: 90 }), iki, BUGUN)!;
    expect(uyarilar).toEqual(['30 Ocak Cumartesi için 90 dk yazdın, son 2 haftanın son gününde ortalama 10 dk yaptın.']);
    expect(planUyarilari(hafta(4, { 0: 90 }), iki, BUGUN)!.uyarilar).toEqual([]);
  });

  it('en az iki örnek yoksa uyarı yoktur; geçmiş güne ve bitmiş haftaya uyarı çıkmaz', () => {
    expect(planUyarilari(hafta(3, { 3: 500 }), eskiler.slice(0, 1), BUGUN)).toEqual({ yeterli: false, uyarilar: [] });
    expect(planUyarilari(hafta(3, { 0: 500 }), eskiler, BUGUN)).toBeNull();
    expect(planUyarilari(hafta(0, { 3: 500 }), eskiler, BUGUN)).toBeNull();
  });

  it('süren haftanın bitmiş günleri sayılır, bugünü ve sonrası sayılmaz', () => {
    const suren = kaynak(3, { 0: 60, 1: 60, 2: 60 }, { 0: 30, 1: 30 });
    expect(gunTemposu([suren], BUGUN).map((t) => t.tur)).toEqual(['Cumartesi']);
  });

  it('en az iki bitmiş hafta varsa haftanın toplamı da karşılaştırılır', () => {
    const plan = { 2: 300, 4: 300, 5: 300 };
    expect(planUyarilari(hafta(3, plan), eskiler, BUGUN)!.uyarilar).toEqual([
      'Haftanın toplamı için 15 sa yazdın, son 3 haftada ortalama 1 sa 20 dk yaptın.',
    ]);
    expect(planUyarilari(hafta(3, plan), eskiler.slice(1, 2), BUGUN)!.uyarilar).toEqual([]);
  });

  it('başlamış son dört haftaya bakılır; düzenlenen sayılmaz', () => {
    const haftalar = [0, 1, 2, 3, 4, 5].map((no) => hafta(no, { 3: 10 }));
    const bugun = tarihEkle(CUMARTESI, 4 * 7 + 2);
    expect(tempoHaftalari(haftalar, null, bugun)).toEqual(haftalar.slice(1, 5));
    expect(tempoHaftalari(haftalar, haftalar[4]!.id, bugun)).toEqual(haftalar.slice(0, 4));
  });
});
