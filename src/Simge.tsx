/** Süs simgeleri; anlamı yanındaki yazı ya da düğmenin adı taşır. */

export function Tik({ boy = 14, kalinlik = 2.4 }: { boy?: number; kalinlik?: number }) {
  return (
    <svg className="tik" aria-hidden="true" width={boy} height={boy} viewBox="0 0 14 14" strokeWidth={kalinlik}>
      <path d="M2.5 7.5l3 3 6-7" />
    </svg>
  );
}

export function Ok() {
  return (
    <svg className="ok" aria-hidden="true" width="9" height="16" viewBox="0 0 9 16">
      <path d="M1.5 1.5L7.5 8l-6 6.5" />
    </svg>
  );
}

export function Oynat() {
  return (
    <svg aria-hidden="true" width="16" height="18" viewBox="0 0 16 18" fill="currentColor">
      <path d="M1 1.8v14.4a1 1 0 0 0 1.5.87l12.2-7.2a1 1 0 0 0 0-1.74L2.5.93A1 1 0 0 0 1 1.8z" />
    </svg>
  );
}

export function UcNokta() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="currentColor">
      <circle cx="10" cy="4" r="1.7" />
      <circle cx="10" cy="10" r="1.7" />
      <circle cx="10" cy="16" r="1.7" />
    </svg>
  );
}

export function Kisi() {
  return (
    <svg className="kisi" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" strokeWidth="1.7">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-3.6 3.6-6 8-6s8 2.4 8 6" />
    </svg>
  );
}
