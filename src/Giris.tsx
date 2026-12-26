import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { useState, type FormEvent } from 'react';
import { auth } from './firebase';
import { hataMetni } from './hatalar';

export function Giris() {
  const [yeni, setYeni] = useState(false);
  const [eposta, setEposta] = useState('');
  const [parola, setParola] = useState('');
  const [mesaj, setMesaj] = useState<{ hata: boolean; yazi: string } | null>(null);
  const [mesgul, setMesgul] = useState(false);

  async function calistir(is: () => Promise<unknown>) {
    setMesgul(true);
    setMesaj(null);
    try {
      await is();
    } catch (hata) {
      setMesaj({ hata: true, yazi: hataMetni(hata) });
    } finally {
      setMesgul(false);
    }
  }

  function gonder(e: FormEvent) {
    e.preventDefault();
    const adres = eposta.trim();
    void calistir(() =>
      yeni
        ? createUserWithEmailAndPassword(auth, adres, parola)
        : signInWithEmailAndPassword(auth, adres, parola),
    );
  }

  function parolaYenile() {
    const adres = eposta.trim();
    if (!adres) {
      setMesaj({ hata: true, yazi: 'Önce e-posta adresini yaz.' });
      return;
    }
    void calistir(async () => {
      await sendPasswordResetEmail(auth, adres);
      setMesaj({
        hata: false,
        yazi: 'Bu adresle bir hesap varsa yenileme bağlantısı gönderildi. Gelmediyse istenmeyenler klasörüne bak.',
      });
    });
  }

  return (
    <main className="orta">
      <form className="kutu form" onSubmit={gonder}>
        <h1>YKS Takip</h1>
        <div className="sekmeler">
          <button type="button" aria-pressed={!yeni} onClick={() => setYeni(false)}>
            Giriş
          </button>
          <button type="button" aria-pressed={yeni} onClick={() => setYeni(true)}>
            Yeni hesap
          </button>
        </div>
        <label>
          E-posta
          <input
            type="email"
            name="email"
            autoComplete="username"
            autoCapitalize="none"
            required
            value={eposta}
            onChange={(e) => setEposta(e.target.value)}
          />
        </label>
        <label>
          Parola
          <input
            type="password"
            name="password"
            autoComplete={yeni ? 'new-password' : 'current-password'}
            required
            minLength={yeni ? 6 : undefined}
            value={parola}
            onChange={(e) => setParola(e.target.value)}
          />
        </label>
        {yeni && <p className="soluk">Parola en az 6 karakter olmalı.</p>}
        {mesaj && (
          <p className={mesaj.hata ? 'hata' : 'bilgi'} role="alert">
            {mesaj.yazi}
          </p>
        )}
        <button className="ana-dugme" disabled={mesgul}>
          {yeni ? 'Hesap aç' : 'Giriş yap'}
        </button>
        {!yeni && (
          <button type="button" className="yazi-dugme" disabled={mesgul} onClick={parolaYenile}>
            Parolamı unuttum
          </button>
        )}
      </form>
    </main>
  );
}
