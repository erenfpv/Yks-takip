import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Deneme, DenemeVerisi } from './deneme';

export type Sekme = 'denemeler' | 'kronometre' | 'program';

/** Bir sekmenin üstüne açılan sayfa. */
export type Gorunum =
  | { sekme: 'denemeler'; tur: 'deneme'; id: string }
  /** `ilk`: formun açılacağı sayılar. `ret`: kaydedilince kapanacak uyarı. */
  | { sekme: 'denemeler'; tur: 'form'; eski: Deneme | null; ilk: DenemeVerisi | null; ret: string | null }
  | { sekme: 'denemeler'; tur: 'aktar' }
  /** Program yazısı. `temel`: haftanın kutu ilk açıldığındaki yazısı; yeni haftada yoktur. */
  | { sekme: 'program'; tur: 'yazi'; hafta: string | null; metin: string; temel: string | null; ret: string | null };

const derinlikOku = (durum: unknown): number => (durum as { derinlik?: number } | null)?.derinlik ?? 0;

/** Sekmenin en üstteki sayfasının yığındaki yeri; yoksa -1. */
const ustteki = (yigin: Gorunum[], sekme: Sekme): number => yigin.map((g): Sekme => g.sekme).lastIndexOf(sekme);

/**
 * Açılan her sayfa tarayıcı geçmişine bir adım ekler: telefonun geri hareketi
 * uygulamadan çıkmaz, bir önceki sayfaya döner. Sekme değişimi geçmişe yazılmaz.
 * Her sekmenin kendi sayfası vardır; birini kapatmak öbür sekmedeki yarım yazıya dokunmaz.
 */
export function useGezinme() {
  const [sekme, setSekme] = useState<Sekme>('kronometre');
  const [yigin, setYigin] = useState<Gorunum[]>([]);
  const [silmeSorusu, setSilmeSorusu] = useState(false);
  const kirli = useRef(new Set<Sekme>());
  const zorla = useRef(false);
  const konumlar = useRef(new Map<string, number>());

  const yer = `${sekme}:${yigin.filter((g) => g.sekme === sekme).length}`;
  const yerRef = useRef(yer);
  const konumuSakla = () => konumlar.current.set(yerRef.current, window.scrollY);

  // Her sayfa kaldığı yerden açılır.
  useLayoutEffect(() => {
    yerRef.current = yer;
    window.scrollTo(0, konumlar.current.get(yer) ?? 0);
  }, [yer]);

  useLayoutEffect(() => {
    history.scrollRestoration = 'manual';
    // Sayfa yenilendiyse eski adımdan kalan sayı geçersizdir.
    history.replaceState({ derinlik: 0 }, '');
  }, []);

  useLayoutEffect(() => {
    function geriGeldi(e: PopStateEvent) {
      const hedef = derinlikOku(e.state);
      if (hedef > yigin.length) {
        history.go(yigin.length - hedef);
        return;
      }
      if (hedef === yigin.length) return;
      // Geçmiş, açık kalan sayfa sayısına yeniden eşitlenir.
      const adimlariKoy = (uzunluk: number) => {
        for (let i = hedef + 1; i <= uzunluk; i++) history.pushState({ derinlik: i }, '');
      };
      const no = ustteki(yigin, sekme);
      const pencere = document.querySelector('dialog[open]');
      if (!zorla.current && (pencere || no < 0 || kirli.current.has(sekme))) {
        adimlariKoy(yigin.length);
        if (pencere) pencere.dispatchEvent(new Event('cancel', { cancelable: true }));
        else if (no < 0) {
          // Yarım kalan form gizli sekmede olabilir; görünmeden kapatılmaz.
          konumuSakla();
          setSekme(yigin.at(-1)!.sekme);
        } else setSilmeSorusu(true);
        return;
      }
      zorla.current = false;
      setSilmeSorusu(false);
      adimlariKoy(yigin.length - 1);
      setYigin(yigin.filter((_, i) => i !== no));
    }
    window.addEventListener('popstate', geriGeldi);
    return () => window.removeEventListener('popstate', geriGeldi);
  }, [sekme, yigin]);

  return {
    sekme,
    sekmeSec(s: Sekme) {
      konumuSakla();
      setSekme(s);
    },
    /** Sekmenin en üstteki sayfası; yoksa sekmenin kendisi görünür. */
    gorunum<S extends Gorunum['sekme']>(s: S): Extract<Gorunum, { sekme: S }> | null {
      return (yigin[ustteki(yigin, s)] as Extract<Gorunum, { sekme: S }> | undefined) ?? null;
    },
    /** Bulunulan sekmede sayfa açar. */
    ac(g: Gorunum) {
      konumuSakla();
      konumlar.current.delete(`${sekme}:${yigin.filter((x) => x.sekme === sekme).length + 1}`);
      history.pushState({ derinlik: yigin.length + 1 }, '');
      setYigin([...yigin, g]);
    },
    /** Yarım form varsa sorar. */
    geri: () => history.back(),
    /** Sormadan döner: kaydedildi, silindi ya da vazgeçildi. */
    kapat() {
      zorla.current = true;
      history.back();
    },
    kirliBildir: useCallback((s: Sekme, k: boolean) => {
      if (k) kirli.current.add(s);
      else kirli.current.delete(s);
    }, []),
    /** Kaydedilmemiş yazısı olan sekmeler. */
    yarimlar: () => [...kirli.current],
    silmeSorusu,
    soruyuKapat: () => setSilmeSorusu(false),
  };
}
