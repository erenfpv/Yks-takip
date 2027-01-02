import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import type { Adim } from './adim';
import { adimlariDinle, hedefiDinle } from './adimlar';
import { dinle, oku, type Girdi, type KayitYeri, type Kayitlar } from './gunluk';
import type { Deneme } from './deneme';
import { denemeleriDinle } from './denemeler';
import {
  aciklariDinle,
  bagliOturumlariDinle,
  gunlerinOturumlariniDinle,
  sonlariDinle,
  type Dinleme,
} from './oturumlar';
import { kayitlariDinle } from './kayitlar';
import {
  bagHaftasi,
  gorevBagi,
  gorevleriKur,
  konulariKur,
  kronometreEmegi,
  type Emek,
  type Gorev,
  type Hafta,
  type Ilerleme,
  type Konu,
} from './program';
import { haftalariDinle, ilerlemeleriDinle } from './programlar';
import { HEDEF_YUZDE, bagsizKayitlar, type HaftaKaynagi } from './skor';
import type { Oturum } from './sure';
import { kalanlariDenetle } from './yazma';

/** Şu an. Süre hep bundan hesaplanır; sayaç biriktirilmez, uygulama uyusa da doğru kalır. */
export function useSimdi(aralikMs: number): number {
  const [simdi, setSimdi] = useState(Date.now);
  useEffect(() => {
    const yenile = () => setSimdi(Date.now());
    yenile();
    const no = setInterval(yenile, aralikMs);
    document.addEventListener('visibilitychange', yenile);
    return () => {
      clearInterval(no);
      document.removeEventListener('visibilitychange', yenile);
    };
  }, [aralikMs]);
  return simdi;
}

export function useCevrimici(): boolean {
  return useSyncExternalStore(
    (degisti) => {
      window.addEventListener('online', degisti);
      window.addEventListener('offline', degisti);
      return () => {
        window.removeEventListener('online', degisti);
        window.removeEventListener('offline', degisti);
      };
    },
    () => navigator.onLine,
  );
}

/** Ekran bu ölçüde mi? Örnek: `(min-width: 700px)` */
export function useEkran(olcu: string): boolean {
  return useSyncExternalStore(
    (degisti) => {
      const m = matchMedia(olcu);
      m.addEventListener('change', degisti);
      return () => m.removeEventListener('change', degisti);
    },
    () => matchMedia(olcu).matches,
  );
}

/** Parça ekrana ilk yaklaştığında true olur, öyle kalır. */
export function useYaklasti(parca: RefObject<HTMLElement | null>): boolean {
  const [yaklasti, setYaklasti] = useState(false);
  useEffect(() => {
    if (yaklasti || !parca.current) return;
    const izleyici = new IntersectionObserver(([g]) => g!.isIntersecting && setYaklasti(true), { rootMargin: '300px' });
    izleyici.observe(parca.current);
    return () => izleyici.disconnect();
  }, [parca, yaklasti]);
  return yaklasti;
}

/** Sunucunun cevabı bu kadar beklenir; gelmezse cihazdaki kopyanın eksik olabileceği yazılır. */
const TAZE_BEKLEME = 3000;

/**
 * Yalnızca cihazdaki kopyadan gelen sayılar eksik olabilir. Tarayıcının "bağlı" demesine güvenilmez:
 * ağ internete çıkamıyor olabilir.
 */
export function useEksikOlabilir(onbellekten: boolean, cevrimici: boolean): boolean {
  const [bekledi, setBekledi] = useState(false);
  useEffect(() => {
    if (!onbellekten) return;
    const no = setTimeout(() => setBekledi(true), TAZE_BEKLEME);
    return () => {
      clearTimeout(no);
      setBekledi(false);
    };
  }, [onbellekten]);
  return onbellekten && (!cevrimici || bekledi);
}

export function useGunluk(kutu: 'bekleyen' | 'reddedilen', uid: string): Girdi[] {
  return useSyncExternalStore(dinle, () => oku(kutu, uid));
}

export function useKayitlar(uid: string, adet: number) {
  const [aciklar, setAciklar] = useState<Dinleme | null>(null);
  const [sonlar, setSonlar] = useState<Dinleme | null>(null);
  const [hata, setHata] = useState(false);

  useEffect(() => {
    const hatali = (e: Error) => {
      console.error(e);
      setHata(true);
    };
    return aciklariDinle(uid, setAciklar, hatali);
  }, [uid]);

  useEffect(() => {
    const hatali = (e: Error) => {
      console.error(e);
      setHata(true);
    };
    return sonlariDinle(uid, adet, setSonlar, hatali);
  }, [uid, adet]);

  // Önceki açılıştan kalan değişiklikler kabul edildi mi? Bağlantı yarıda koparsa yeniden bakılır.
  useEffect(() => {
    const bak = () => kalanlariDenetle(uid).catch((e) => console.warn(e));
    void bak();
    window.addEventListener('online', bak);
    return () => window.removeEventListener('online', bak);
  }, [uid]);

  return { aciklar, sonlar, hata };
}

export interface DenemeDurumu {
  /** Eskiden yeniye. null: henüz okunmadı. */
  liste: Deneme[] | null;
  /** Cihazdaki kopya; öbür cihazlarda eklenenler henüz gelmemiş olabilir. */
  onbellekten: boolean;
  hata: boolean;
  yenidenDene: () => void;
}

/** Uygulama açılır açılmaz dinlenir ki Denemelerim internetsiz de dolu gelsin. */
export function useDenemeler(uid: string): DenemeDurumu {
  const [liste, setListe] = useState<Deneme[] | null>(null);
  const [onbellekten, setOnbellekten] = useState(true);
  const [hata, setHata] = useState(false);
  const [deneme, setDeneme] = useState(0);

  useEffect(
    () =>
      denemeleriDinle(
        uid,
        (l, o) => {
          setListe(l);
          setOnbellekten(o);
          setHata(false);
        },
        (e) => {
          console.error(e);
          setHata(true);
        },
      ),
    [uid, deneme],
  );

  return { liste, onbellekten, hata, yenidenDene: () => setDeneme((n) => n + 1) };
}

/**
 * Art arda iki dokunuş aynı kayda iki değişiklik yapmasın: `surum` değişene, yani ilk değişiklik
 * ekrana yansıyana kadar yenisi başlamaz. Değişiklik kabul edilmezse yeniden denenebilir.
 */
export function useTekSefer(surum: string): [boolean, (is: () => Promise<boolean>) => void] {
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  return [
    bekleyen === surum,
    (is) => {
      setBekleyen(surum);
      void is().then((oldu) => oldu || setBekleyen(null));
    },
  ];
}

export interface YolDurumu {
  /** null: henüz okunmadı. */
  adimlar: Adim[] | null;
  /** Grafikteki hedef çizgisi, yüzde. */
  hedef: number;
  onbellekten: boolean;
  /** Yeni kural metni yayınlanmamışsa yalnız yol haritası ve hedef çizgisini değiştirme kapanır. */
  hata: boolean;
  yenidenDene: () => void;
}

export function useYolHaritasi(uid: string): YolDurumu {
  const [adimlar, setAdimlar] = useState<{ liste: Adim[]; onbellekten: boolean } | null>(null);
  const [hedef, setHedef] = useState({ yuzde: HEDEF_YUZDE, onbellekten: true });
  const [hata, setHata] = useState(false);
  const [deneme, setDeneme] = useState(0);

  useEffect(() => {
    const hatali = (e: Error) => {
      console.error(e);
      setHata(true);
    };
    const birak = [
      adimlariDinle(uid, (liste, onbellekten) => setAdimlar({ liste, onbellekten }), hatali),
      hedefiDinle(uid, (yuzde, onbellekten) => setHedef({ yuzde, onbellekten }), hatali),
    ];
    return () => birak.forEach((b) => b());
  }, [uid, deneme]);

  return {
    adimlar: adimlar?.liste ?? null,
    hedef: hedef.yuzde,
    onbellekten: !adimlar || adimlar.onbellekten || hedef.onbellekten,
    hata,
    yenidenDene() {
      setHata(false);
      setAdimlar(null);
      setDeneme((n) => n + 1);
    },
  };
}

const DONGU_YERLERI = ['analizler', 'karne', 'gunler', 'sonraya', 'cihazlar'] as const satisfies KayitYeri[];
type DonguListeleri = { [Y in (typeof DONGU_YERLERI)[number]]: Kayitlar[Y][] };

/** Kaçan sorular, karne, kapanan günler, "Sonraya" ve bildirimi açık cihazlar. Yeni kural metni yayınlanmamışsa yalnız bunlar kapanır. */
export interface DonguDurumu extends DonguListeleri {
  /** Kayıtlar okundu, değiştirilebilir. */
  acik: boolean;
  /** Kapalıysa nedeni; daha okunuyorsa null. */
  neden: string | null;
  onbellekten: boolean;
  hata: boolean;
  yenidenDene: () => void;
}

const BOS_DONGU: DonguListeleri = { analizler: [], karne: [], gunler: [], sonraya: [], cihazlar: [] };

/**
 * Cihaz bu kayıtları sunucudan bir kez okumadan değişiklik yapılamaz: kural metni eskiyse internetsizken
 * yazılanlar reddedilirdi.
 */
export function useDongu(uid: string): DonguDurumu {
  const [listeler, setListeler] = useState<Partial<DonguListeleri>>({});
  const [taze, setTaze] = useState<Partial<Record<KayitYeri, boolean>>>({});
  const [hata, setHata] = useState(false);
  const [hazir, setHazir] = useState(() => hazirOku(donguAnahtari(uid)));
  const [deneme, setDeneme] = useState(0);

  useEffect(() => {
    const birak = DONGU_YERLERI.map((yer) =>
      kayitlariDinle(
        uid,
        yer,
        (liste, onbellekten) => {
          setListeler((l) => ({ ...l, [yer]: liste }));
          setTaze((t) => ({ ...t, [yer]: !onbellekten }));
        },
        (e) => {
          console.error(e);
          setHata(true);
        },
      ),
    );
    return () => birak.forEach((b) => b());
  }, [uid, deneme]);

  const hepsiTaze = DONGU_YERLERI.every((y) => taze[y]);
  useEffect(() => {
    if (!hepsiTaze) return;
    setHazir(true);
    hazirYaz(donguAnahtari(uid));
  }, [uid, hepsiTaze]);

  const okundu = DONGU_YERLERI.every((y) => listeler[y]);
  return {
    ...BOS_DONGU,
    ...listeler,
    acik: !hata && hazir && okundu,
    neden: hata
      ? "Uygulamanın yeni kural metni Firebase'e henüz yapıştırılmamış olabilir."
      : hazir || !okundu
        ? null
        : 'Bu cihazda ilk kez açmak için internet gerekiyor.',
    onbellekten: !hepsiTaze,
    hata,
    yenidenDene() {
      setHata(false);
      setTaze({});
      setDeneme((n) => n + 1);
    },
  };
}

interface HaftaIcerigi {
  ilerlemeler: Ilerleme[] | null;
  /** Haftanın görevlerine bağlı kayıtlar. */
  oturumlar: Oturum[] | null;
  /** Haftanın günlerinde başlayan bütün kayıtlar. */
  gunlerdeki: Oturum[] | null;
  onbellekten: boolean;
}

/** Bir haftanın görevleri ve emeği. */
export interface HaftaninHali extends HaftaKaynagi {
  konular: Konu[];
  kayitlar: Ilerleme[];
  onbellekten: boolean;
}

export interface ProgramDurumu {
  /** Eskiden yeniye. null: henüz okunmadı. */
  haftalar: Hafta[] | null;
  hata: boolean;
  /** Bu hesabın programı bu cihazda en az bir kez sunucudan okundu mu? */
  hazir: boolean;
  onbellekten: boolean;
  yenidenDene: () => void;
  /** Bu haftanın görevlerini de getirir. */
  izle: (haftaId: string) => void;
  /** null: haftanın işaretleri henüz okunmadı. */
  icerik: (h: Hafta) => HaftaninHali | null;
  /** Kronometre kaydının bağlı olduğu görev. */
  gorevBul: (bag: string | undefined) => Gorev | null;
  /** Göreve bağlı kronometre kayıtlarının toplamı, haftası silinmiş olsa da. null: henüz okunmadı. */
  bagliEmek: (bag: string) => Emek | null;
}

const programAnahtari = (uid: string) => `yks-takip:program-hazir:${uid}`;
const donguAnahtari = (uid: string) => `yks-takip:dongu-hazir:${uid}`;

function hazirOku(anahtar: string): boolean {
  try {
    return localStorage.getItem(anahtar) === '1';
  } catch {
    return false;
  }
}

function hazirYaz(anahtar: string): void {
  try {
    localStorage.setItem(anahtar, '1');
  } catch {
    // Depolama kapalıysa bilgi bu açılış boyunca geçerlidir.
  }
}

/**
 * Planların hepsi, görevlerin işaretleri ise hafta hafta dinlenir: süren ve gelecek haftalar
 * (internetsiz açılışta dolu gelsin diye) ile `ek`te ve `izle` ile istenenler. Eski haftalar, gerekmeden
 * okunmaz: Firebase'in günlük ücretsiz okuma sınırı vardır.
 *
 * `hazir` olmadan program eklenmez ve görevden kronometre başlatılmaz: kural metni eskiyse
 * göreve bağlı kronometre kaydı reddedilir ve kaybolurdu.
 */
export function useProgram(uid: string, bugun: string, ek: string[]): ProgramDurumu {
  const [plan, setPlan] = useState<{ haftalar: Hafta[]; onbellekten: boolean } | null>(null);
  const [icerikler, setIcerikler] = useState<Record<string, HaftaIcerigi>>({});
  const [istenen, setIstenen] = useState<string[]>([]);
  const [hata, setHata] = useState(false);
  const [hazir, setHazir] = useState(() => hazirOku(programAnahtari(uid)));
  const [deneme, setDeneme] = useState(0);
  const dinlenen = useRef(new Map<string, () => void>());

  const hatali = useCallback((e: Error) => {
    console.error(e);
    setHata(true);
  }, []);

  useEffect(
    () =>
      haftalariDinle(
        uid,
        (haftalar, onbellekten) => {
          setPlan({ haftalar, onbellekten });
          setHata(false);
          if (onbellekten) return;
          setHazir(true);
          hazirYaz(programAnahtari(uid));
        },
        hatali,
      ),
    [uid, deneme, hatali],
  );

  const izlenen = [
    ...new Set([...(plan?.haftalar ?? []).filter((h) => h.bitis >= bugun).map((h) => h.id), ...istenen, ...ek]),
  ]
    .sort()
    .join(' ');
  useEffect(() => {
    for (const id of izlenen.split(' ')) {
      if (!id || dinlenen.current.has(id)) continue;
      const taze = { ilerleme: false, oturum: false, gunler: false };
      const yaz = (degisen: Partial<HaftaIcerigi>) =>
        setIcerikler((i) => ({
          ...i,
          [id]: {
            ...(i[id] ?? { ilerlemeler: null, oturumlar: null, gunlerdeki: null }),
            ...degisen,
            onbellekten: !taze.ilerleme || !taze.oturum || !taze.gunler,
          },
        }));
      const [ilkGun, sonGun] = id.split('_') as [string, string];
      const birak = [
        gunlerinOturumlariniDinle(
          uid,
          ilkGun,
          sonGun,
          ({ oturumlar, onbellekten }) => {
            taze.gunler = !onbellekten;
            yaz({ gunlerdeki: oturumlar });
          },
          hatali,
        ),
        ilerlemeleriDinle(
          uid,
          id,
          (ilerlemeler, onbellekten) => {
            taze.ilerleme = !onbellekten;
            yaz({ ilerlemeler });
          },
          hatali,
        ),
        bagliOturumlariDinle(
          uid,
          id,
          ({ oturumlar, onbellekten }) => {
            taze.oturum = !onbellekten;
            yaz({ oturumlar });
          },
          hatali,
        ),
      ];
      dinlenen.current.set(id, () => birak.forEach((b) => b()));
    }
  }, [uid, izlenen, deneme, hatali]);
  useEffect(() => {
    const hepsi = dinlenen.current;
    return () => {
      hepsi.forEach((b) => b());
      hepsi.clear();
    };
  }, [uid, deneme]);

  const kurulu = useMemo(() => {
    const m = new Map<string, HaftaninHali>();
    for (const h of plan?.haftalar ?? []) {
      const i = icerikler[h.id];
      if (!i?.ilerlemeler || !i.oturumlar || !i.gunlerdeki) continue;
      m.set(h.id, {
        hafta: h,
        gorevler: gorevleriKur(h, i.ilerlemeler, i.oturumlar),
        konular: konulariKur(h, i.ilerlemeler),
        kayitlar: i.ilerlemeler,
        ...bagsizKayitlar(h, plan!.haftalar, i.gunlerdeki),
        onbellekten: i.onbellekten,
      });
    }
    return m;
  }, [plan, icerikler]);

  return {
    haftalar: plan?.haftalar ?? null,
    hata,
    hazir,
    onbellekten: !plan || plan.onbellekten || Object.values(icerikler).some((i) => i.onbellekten),
    yenidenDene: () => setDeneme((n) => n + 1),
    izle: useCallback((id: string) => setIstenen((l) => (l.includes(id) ? l : [...l, id])), []),
    icerik: (h) => kurulu.get(h.id) ?? null,
    gorevBul(bag) {
      if (!bag) return null;
      for (const { gorevler } of kurulu.values()) {
        const g = gorevler.find((x) => gorevBagi(x) === bag);
        if (g) return g;
      }
      return null;
    },
    bagliEmek(bag) {
      const kayitlar = icerikler[bagHaftasi(bag)]?.oturumlar?.filter((o) => o.gorev === bag);
      if (!kayitlar) return null;
      const gunler = Object.values(kronometreEmegi(kayitlar));
      return { dk: gunler.reduce((t, e) => t + e.dk, 0), soru: gunler.reduce((t, e) => t + e.soru, 0) };
    },
  };
}
