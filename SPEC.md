# YKS Takip — ne yapıyoruz?

Bu dosya uygulamanın sözleşmesidir. Burada yazmayan bir özellik eklenmez.

## 1. Amaç
YKS'ye hazırlanan öğrenci dersini seçer, kronometreyi başlatır, durdurur. Kayıtları bütün cihazlarında aynı görünür.

## 2. İlk sürümde olanlar

### Kayıt ve giriş
- E-posta ve parola ile hesap açılır, girilir, çıkılır. Parola unutulursa e-postayla yenileme bağlantısı istenir.
- Hesap açıldıktan sonra **alan** (sayısal, eşit ağırlık, sözel, dil) ve **davet kodu** sorulur. Kod doğru değilse uygulama kullanılamaz, veri yazılamaz.
- Davet kodunu uygulama sahibi Firebase'de, kural metninin başındaki tek satıra yazar. Kod en az 8 karakterdir; depoya, siteye ya da bu dosyaya yazılmaz.
- Kod girilirken büyük/küçük harf ve baştaki, sondaki boşluk fark etmez.
- Kod değişirse eski üyeler etkilenmez.
- Alan sonradan uygulamadan değiştirilemez; ekranda bu açıkça yazar.
- Herkes yalnızca kendi kayıtlarını okur ve yazar. Bunu sunucudaki kurallar (`firestore.rules`) zorlar.

### Ders seçimi
- TYT ve AYT dersleri ayrı görünür. Dil alanında AYT yerine YDT vardır.
- Geometri, Paragraf ve Deneme ayrı seçenektir.

| Bölüm | Seçenekler |
|---|---|
| TYT (herkes) | Türkçe, Paragraf, Matematik, Geometri, Fizik, Kimya, Biyoloji, Tarih, Coğrafya, Felsefe, Din Kültürü, Deneme |
| AYT sayısal | Matematik, Geometri, Fizik, Kimya, Biyoloji, Deneme |
| AYT eşit ağırlık | Matematik, Geometri, Edebiyat, Tarih, Coğrafya, Deneme |
| AYT sözel | Edebiyat, Tarih, Coğrafya, Felsefe Grubu, Din Kültürü, Deneme |
| YDT dil | Yabancı Dil, Deneme |

### Kronometre
- Ders seçilir, **Başlat**'a basılır. Başlangıç saati o anda kalıcı olarak kaydedilir.
- Geçen süre her zaman "şimdi − başlangıç saati" ile hesaplanır. Uygulama kapansa, telefon kapansa da süre doğru kalır.
- Kronometre çalışırken yenisi başlatılamaz. Pomodoro, mola, duraklatma yoktur.
- Bir cihazda başlatılan kronometre öbür cihazda da görünür ve oradan durdurulabilir.
- İki cihaz da internetsizken ayrı ayrı başlatılmışsa ikisi de gösterilir; hiçbiri kendiliğinden silinmez.
- **3 saati geçen kayıt:** Durdur'a basılınca bitiş saati hemen kaydedilir, ama kayıt "onay bekliyor" olur. Kullanıcı süreyi onaylar, düzeltir ya da kaydı siler. Onaylanmadan listeye ve toplama girmez. Uygulama kapanırsa onay sorusu yeniden görünür.
- Bitiş saati başlangıçtan önce görünüyorsa (cihaz saati yanlış) kayıt atılmaz, süre kullanıcıya sorulur.

### Kayıt listesi
- En yeni üstte, gün gün gruplu. Her satırda ders, başlangıç–bitiş saati ve süre yazar. Gün başlığında o günün toplamı yazar.
- Gece yarısını geçen kayıt, başladığı güne yazılır.
- Ders ve süre sonradan düzeltilebilir. Süre 1 dakika – 24 saat arasında olur. Süre değişince başlangıç sabit kalır, bitiş değişir; bitiş gelecekte kalacaksa bitiş sabit kalır, başlangıç geri alınır.
- Kayıt silinebilir; silmeden önce sorulur. Eski kalmış ekrandan yapılan silme de doğru kaydı silemez.
- Önce son 50 kayıt gelir, "Daha eskileri göster" ile devam edilir.

### Kalan gün
- TYT: 19 Haziran 2027. AYT: 20 Haziran 2027. Dil alanında ikinci sınav YDT'dir, o da 20 Haziran 2027.
- Türkiye takvimine göre gün farkı yazılır. Sınav günü "Bugün", sonrasında "Yapıldı" yazar.

### Eşitleme ve internetsiz kullanım
- Uygulama bir kez internetle açılıp giriş yapıldıktan sonra internetsiz açılır; başlatma, durdurma, düzeltme, silme çalışır. Kayıtlar cihazda bekler, internet gelince gönderilir.
- Cihaz ağa bağlı ama internet çalışmıyorsa da uygulama birkaç saniye içinde açılır.
- Hesap açma, giriş ve davet kodu internet ister.
- Ekranda durum yazar: "Eşitlendi", "Eşitleniyor" ya da "İnternet yok, kayıtlar bu cihazda".
- Bir cihaz eski kalmış bir ekrandan aynı kaydı değiştirirse, sunucuya önce ulaşan geçerli olur; sonraki, doğru kaydın üzerine yazamaz.
- Sunucu bir değişikliği kabul etmezse kullanıcıya dersi ve saatleriyle birlikte gösterilir. Uygulama arada kapanıp açılmış olsa da gösterilir.
- Gönderilmemiş kayıt varken çıkış yapılmak istenirse uyarılır. Çıkış, cihazda bekleyen kaydı silmez; aynı hesapla yeniden girilince gönderilir.

### Görünüm
- Yalnızca koyu tema, sade. Telefon ve tablette rahat okunur, büyük düğmeler.
- Ana ekrana eklenince tam ekran açılır.

## 3. İlk sürümde olmayanlar
Pomodoro, duraklatma, elle kayıt ekleme, konu ve soru sayısı, grafik, hedef, bildirim, arkadaş sıralaması, alan değiştirme, ziyaretçi istatistiği (Google Analytics).

## 4. Teknik
- TypeScript, React, Vite. Firebase Authentication (e-posta/parola) ve Firestore; kalıcı çevrimdışı önbellek açık, çoklu sekme destekli.
- Site `docs/` klasörüne derlenir; GitHub Pages `main` dalının `/docs` klasöründen yayınlar. Adres yolu `/yks-takip/`. Dosya yolları görelidir; depo adının büyük/küçük harfi siteyi bozmaz.
- Service worker bütün site dosyalarını önbelleğe alır. Yeni sürüm arka planda iner, uygulama bir sonraki açılışta yenilenir; açık ekran zorla yenilenmez.

### Veri
```
kullanicilar/{uid}                { alan, davetKodu, olusturma }     bir kez oluşturulur
kullanicilar/{uid}/oturumlar/{id} { dersId, baslangic, bitis, durum, surum, onceki }
```
- `durum`: `acik` (kronometre çalışıyor, `bitis` boş), `onay` (süre onayı bekliyor), `tamam`, `siliniyor` (silmeden hemen önceki işaret).
- Başlat yeni bir `acik` belge yazar; Durdur **aynı belgeyi** günceller. Kayıt bir belgeden öbürüne taşınmaz; arada kaybolamaz.
- `surum`: her yazmada yeni, benzersiz bir damga. `onceki`: değişikliğin dayandığı damga. Kural, `onceki` sunucudaki `surum` ile aynı değilse yazmayı reddeder; bayat ekran, art arda birkaç değişiklik yapsa bile doğru kaydı ezemez.
- Silme iki sıralı yazmadır: önce `siliniyor` işareti (aynı damga kuralıyla), sonra belgenin silinmesi. Kural, işaretsiz kaydı sildirmez.
- Bağlantı koptuğu için yinelenen aynı yazma reddedilmez.
- Kural `bitis >= baslangic` koşulunu yalnızca `tamam` için arar; saati yanlış cihazın `onay` kaydı reddedilmez.
- Gönderilmeyi bekleyen her değişiklik cihazda ayrıca bir günlüğe (localStorage) yazılır, sunucu onaylayınca silinir. Uygulama yeniden açılınca günlükte kalanlar sunucudaki kayıtla karşılaştırılır, tutmayan kullanıcıya gösterilir. Açıkken gelen ret de aynı yoldan denetlenir.
- Ekran yalnızca Firestore dinleyicisinden beslenir: kronometre ekranda göründüyse kayıt cihaza yazılmıştır.
- Profil oluşturma çevrimiçi işlemle (transaction) yapılır; davet kodunu sunucu kuralı denetler. Kod, Firebase'e yapıştırılan kural metnindeki `davetKodu()` işlevindedir; istemci okuyamaz. Depodaki metinde yer tutucu (`KODUN`) durur, kural onu kod olarak kabul etmez.
- Kurallar cihaz saatine bakmaz: saati yanlış bir cihazın bekleyen kaydı reddedilip kaybolmasın.

### Bilinen sınır
Firebase'de e-postayla hesap açma herkese açıktır; davet kodu hesabı değil, **veri yazmayı** engeller. Kodsuz açılan hesap boş kalır, hiçbir şey okuyamaz ve yazamaz.

## 5. Testler
- Birim: süre, 3 saat sınırı, gün farkı, gün gruplama, ders listeleri.
- Kurallar (Firestore emülatörü): başkasının kaydı okunamaz/yazılamaz, kodsuz yazılamaz, bozuk kayıt, bayat değişiklik ve bayat silme reddedilir, saati ters `onay` kaydı kabul edilir.
- Uçtan uca (Chromium + emülatör): kayıt, kronometre, kapatıp açma, internetsiz kullanım, iki cihaz arası eşitleme, bayat ekrandan durdurma ve silme, internete çıkamayan ağda açılış, 3 saat onayı, düzeltme ve silme.
