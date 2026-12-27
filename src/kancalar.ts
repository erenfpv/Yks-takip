import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { dinle, oku, type Girdi } from './gunluk';
import type { Deneme } from './deneme';
import { denemeleriDinle } from './denemeler';
import { aciklariDinle, bagliOturumlariDinle, sonlariDinle, type Dinleme } from './oturumlar';
import { gorevBagi, gorevleriKur, konulariKur, type Gorev, type Hafta, type Ilerleme, type Konu } from './program';
import { haftalariDinle, ilerlemeleriDinle } from './programlar';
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

interface HaftaIcerigi {
  ilerlemeler: Ilerleme[] | null;
  oturumlar: Dinleme['oturumlar'] | null;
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
  icerik: (h: Hafta) => { gorevler: Gorev[]; konular: Konu[]; kayitlar: Ilerleme[]; onbellekten: boolean } | null;
  /** Kronometre kaydının bağlı olduğu görev. */
  gorevBul: (bag: string | undefined) => Gorev | null;
}

const hazirAnahtari = (uid: string) => `yks-takip:program-hazir:${uid}`;

function hazirOku(uid: string): boolean {
  try {
    return localStorage.getItem(hazirAnahtari(uid)) === '1';
  } catch {
    return false;
  }
}

/**
 * Planların hepsi, görevlerin işaretleri ise hafta hafta dinlenir: süren ve gelecek haftalar
 * (internetsiz açılışta dolu gelsin diye) ile `ek`te istenenler.
 *
 * `hazir` olmadan program eklenmez ve görevden kronometre başlatılmaz: kural metni eskiyse
 * göreve bağlı kronometre kaydı reddedilir ve kaybolurdu.
 */
export function useProgram(uid: string, bugun: string, ek: string[]): ProgramDurumu {
  const [plan, setPlan] = useState<{ haftalar: Hafta[]; onbellekten: boolean } | null>(null);
  const [icerikler, setIcerikler] = useState<Record<string, HaftaIcerigi>>({});
  const [istenen, setIstenen] = useState<string[]>([]);
  const [hata, setHata] = useState(false);
  const [hazir, setHazir] = useState(() => hazirOku(uid));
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
          try {
            localStorage.setItem(hazirAnahtari(uid), '1');
          } catch {
            // Depolama kapalıysa bilgi bu açılış boyunca geçerlidir.
          }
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
      const taze = { ilerleme: false, oturum: false };
      const yaz = (degisen: Partial<HaftaIcerigi>) =>
        setIcerikler((i) => ({
          ...i,
          [id]: {
            ...(i[id] ?? { ilerlemeler: null, oturumlar: null }),
            ...degisen,
            onbellekten: !taze.ilerleme || !taze.oturum,
          },
        }));
      const birak = [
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
    const m = new Map<string, NonNullable<ReturnType<ProgramDurumu['icerik']>>>();
    for (const h of plan?.haftalar ?? []) {
      const i = icerikler[h.id];
      if (!i?.ilerlemeler || !i.oturumlar) continue;
      m.set(h.id, {
        gorevler: gorevleriKur(h, i.ilerlemeler, i.oturumlar),
        konular: konulariKur(h, i.ilerlemeler),
        kayitlar: i.ilerlemeler,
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
  };
}
