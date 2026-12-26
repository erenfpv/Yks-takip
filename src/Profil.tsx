import { signOut } from 'firebase/auth';
import { useState, type FormEvent } from 'react';
import { ALANLAR, type Alan } from './dersler';
import { auth } from './firebase';
import { hataMetni } from './hatalar';
import { profilOlustur } from './oturumlar';

export function Profil({ uid, eposta }: { uid: string; eposta: string }) {
  const [alan, setAlan] = useState<Alan | null>(null);
  const [kod, setKod] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (!alan) {
      setHata('Önce alanını seç.');
      return;
    }
    setMesgul(true);
    setHata(null);
    try {
      await profilOlustur(uid, alan, kod.trim());
    } catch (h) {
      setHata(hataMetni(h));
    } finally {
      setMesgul(false);
    }
  }

  return (
    <main className="orta">
      <form className="kutu form" onSubmit={gonder}>
        <h1>Son bir adım</h1>
        <fieldset>
          <legend>Alanın</legend>
          <div className="secenekler iki">
            {ALANLAR.map((a) => (
              <button key={a.id} type="button" aria-pressed={alan === a.id} onClick={() => setAlan(a.id)}>
                {a.ad}
              </button>
            ))}
          </div>
          <p className="soluk">Ders listen buna göre gelir. Sonradan değiştirilemez.</p>
        </fieldset>
        <label>
          Davet kodu
          <input
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={kod}
            onChange={(e) => setKod(e.target.value)}
          />
        </label>
        {hata && (
          <p className="hata" role="alert">
            {hata}
          </p>
        )}
        <button className="ana-dugme" disabled={mesgul}>
          Başla
        </button>
        <button type="button" className="yazi-dugme" onClick={() => void signOut(auth)}>
          {eposta} hesabından çık
        </button>
      </form>
    </main>
  );
}
