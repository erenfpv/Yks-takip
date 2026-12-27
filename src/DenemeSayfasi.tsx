import { useState } from 'react';
import {
  bransMi,
  girilenler,
  net,
  netYaz,
  sinavDersleri,
  sinavi,
  soruSayisi,
  tarihYaz,
  toplamNet,
  turAdi,
  yuzde,
  yuzdeYaz,
  type Deneme,
} from './deneme';
import type { Alan } from './dersler';
import { DenemeSilme } from './DenemeSilme';
import { CubukGrafik, SonucGrafigi } from './Grafik';

interface Ozellik {
  alan: Alan;
  /** null: açıkken başka bir cihazdan silindi. */
  deneme: Deneme | null;
  kapali: boolean;
  duzelt: (d: Deneme) => void;
  sil: (d: Deneme) => void;
}

export function DenemeSayfasi({ alan, deneme: d, kapali, duzelt, sil }: Ozellik) {
  const [silinecek, setSilinecek] = useState<Deneme | null>(null);
  if (!d) return <p className="soluk">Bu deneme silinmiş.</p>;

  const dersler = sinavDersleri(sinavi(d.tur), alan);
  const satirlar = girilenler(d.sonuclar, dersler);
  const toplam = toplamNet(d.sonuclar, dersler, true);
  const sosyalsiz = toplamNet(d.sonuclar, dersler, false);

  return (
    <>
      <section className="kutu deneme-basi">
        <h2>{d.ad}</h2>
        <p className="soluk">
          {turAdi(d.tur, alan)} · {tarihYaz(d.tarih)}
          {d.sure !== null && ` · ${d.sure} dakika`}
        </p>
        <p>
          <span className="buyuk">{toplam === null ? '–' : netYaz(toplam)}</span> toplam net
        </p>
        {!bransMi(d.tur) && sosyalsiz !== null && sosyalsiz !== toplam && (
          <p className="soluk">Sosyal hariç {netYaz(sosyalsiz)} net</p>
        )}
        {/* Üstte durur: grafiklerin ya da uzun bir notun altında kalınca telefonda görünmüyordu. */}
        <button className="tehlike" disabled={kapali} onClick={() => setSilinecek(d)}>
          Sil
        </button>
        {d.not && <p className="deneme-notu">{d.not}</p>}
      </section>

      <div className="grafik-izgara">
        <section className="kutu">
          <SonucGrafigi satirlar={satirlar} />
        </section>
        <section className="kutu">
          <CubukGrafik
            baslik="Net"
            satirlar={satirlar.map((s) => ({ ...s, deger: net(s.sonuc) }))}
            tam={Math.max(1, ...satirlar.map((s) => soruSayisi(s.sonuc)))}
          />
        </section>
        <section className="kutu">
          <CubukGrafik
            baslik="Başarı yüzdesi (net / soru sayısı)"
            satirlar={satirlar.map((s) => ({ ...s, deger: yuzde(s.sonuc) }))}
            tam={100}
            yuzde
          />
        </section>
      </div>

      <section className="kutu tablo-kutusu">
        <table>
          <caption>Bütün sayılar</caption>
          <thead>
            <tr>
              <th scope="col">Ders</th>
              <th scope="col">Soru</th>
              <th scope="col">Doğru</th>
              <th scope="col">Yanlış</th>
              <th scope="col">Boş</th>
              <th scope="col">Net</th>
              <th scope="col">Başarı</th>
            </tr>
          </thead>
          <tbody>
            {satirlar.map(({ id, ad, alt, sonuc: s }) => (
              <tr key={id} className={alt ? 'alt' : undefined}>
                <th scope="row">{ad}</th>
                <td>{soruSayisi(s)}</td>
                <td>{s.d}</td>
                <td>{s.y}</td>
                <td>{s.b}</td>
                <td>{netYaz(net(s))}</td>
                <td>{yuzdeYaz(yuzde(s))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="yanyana">
        <button disabled={kapali} onClick={() => duzelt(d)}>
          Düzelt
        </button>
      </div>

      {silinecek && (
        <DenemeSilme
          alan={alan}
          denemeler={[silinecek]}
          sil={() => {
            setSilinecek(null);
            sil(silinecek);
          }}
          vazgec={() => setSilinecek(null)}
        />
      )}
    </>
  );
}
