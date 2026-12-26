import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Deneme, DenemeVerisi } from './deneme';

export type Sekme = 'denemeler' | 'kronometre' | 'program';

/** Denemelerim sekmesinde listenin üstüne açılan sayfa. */
export type Gorunum =
  | { tur: 'deneme'; id: string }
  /** `ilk`: formun açılacağı sayılar. `ret`: kaydedilince kapanacak uyarı. */
  | { tur: 'form'; eski: Deneme | null; ilk: DenemeVerisi | null; ret: string | null }
  | { tur: 'aktar' };

const derinlikOku = (durum: unknown): number => (durum as { derinlik?: number } | null)?.derinlik ?? 0;

/**
 * Açılan her sayfa tarayıcı geçmişine bir adım ekler: telefonun geri hareketi
 * uygulamadan çıkmaz, bir önceki sayfaya döner. Sekme değişimi geçmişe yazılmaz.
 */
export function useGezinme() {
  const [sekme, setSekme] = useState<Sekme>('kronometre');
  const [yigin, setYigin] = useState<Gorunum[]>([]);
  const [silmeSorusu, setSilmeSorusu] = useState(false);
  const kirli = useRef(false);
  const zorla = useRef(false);
  const konumlar = useRef(new Map<string, number>());

  const yer = `${sekme}:${yigin.length}`;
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
      const pencere = document.querySelector('dialog[open]');
      if (!zorla.current && (pencere || sekme !== 'denemeler' || kirli.current)) {
        history.pushState({ derinlik: yigin.length }, '');
        if (pencere) pencere.dispatchEvent(new Event('cancel', { cancelable: true }));
        else if (sekme !== 'denemeler') {
          // Yarım kalan form gizli sekmede olabilir; görünmeden kapatılmaz.
          konumuSakla();
          setSekme('denemeler');
        } else setSilmeSorusu(true);
        return;
      }
      zorla.current = false;
      setSilmeSorusu(false);
      setYigin(yigin.slice(0, hedef));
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
    /** En üstteki sayfa; yoksa liste görünür. */
    gorunum: yigin.at(-1) ?? null,
    ac(g: Gorunum) {
      konumuSakla();
      konumlar.current.delete(`${sekme}:${yigin.length + 1}`);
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
    kirliBildir: useCallback((k: boolean) => {
      kirli.current = k;
    }, []),
    yarimForm: () => kirli.current,
    silmeSorusu,
    soruyuKapat: () => setSilmeSorusu(false),
  };
}
