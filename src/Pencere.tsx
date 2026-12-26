import { useEffect, useRef, type ReactNode } from 'react';

export function Pencere({ baslik, kapat, children }: { baslik: string; kapat: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const p = ref.current!;
    if (!p.open) p.showModal();
    return () => p.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={baslik}
      onCancel={(e) => {
        e.preventDefault();
        kapat();
      }}
    >
      <h2>{baslik}</h2>
      {children}
    </dialog>
  );
}
