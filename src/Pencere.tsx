import { useEffect, useRef, type ReactNode } from 'react';

interface Ozellik {
  baslik: string;
  /** Ekranın tamamını kaplar, başlığının yanında "Kapat" durur. */
  tam?: boolean;
  kapat: () => void;
  children: ReactNode;
}

export function Pencere({ baslik, tam = false, kapat, children }: Ozellik) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const p = ref.current!;
    if (!p.open) p.showModal();
    return () => p.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={tam ? 'tam' : undefined}
      aria-label={baslik}
      onCancel={(e) => {
        e.preventDefault();
        kapat();
      }}
    >
      {tam ? (
        <div className="tam-basi">
          <h2>{baslik}</h2>
          <button onClick={kapat}>Kapat</button>
        </div>
      ) : (
        <h2>{baslik}</h2>
      )}
      {children}
    </dialog>
  );
}
