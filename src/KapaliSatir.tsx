import { useState, type ReactNode } from 'react';
import { Ok } from './Simge';

/** Dokununca açılan satır. İçi ilk açılışta kurulur; kapanınca durur, yeniden açılınca kaldığı gibidir. */
export function KapaliSatir({
  baslik,
  bilgi,
  uyari = false,
  children,
}: {
  baslik: string;
  /** Satırın sağındaki kısa bilgi. */
  bilgi?: string | null;
  uyari?: boolean;
  children: ReactNode;
}) {
  const [acildi, setAcildi] = useState(false);
  return (
    <details className="kapali-satir" onToggle={(e) => e.currentTarget.open && setAcildi(true)}>
      <summary>
        <span>{baslik}</span>
        {bilgi && <span className={uyari ? 'soluk tehlike' : 'soluk'}>{bilgi}</span>}
        <Ok />
      </summary>
      {acildi && <div className="satir-ici">{children}</div>}
    </details>
  );
}
