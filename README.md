# YKS Takip

YKS çalışma süresi takip uygulaması. iPhone, Android telefon ve tablette çalışır.
Ne yaptığı [SPEC.md](SPEC.md) dosyasında yazar.

## Kurulum (bir kez, uygulama sahibi yapar)

### 1. Firebase
[Firebase ekranında](https://console.firebase.google.com/project/yks-takip-2a39e/overview) sırayla:

1. **Authentication → Sign-in method → Email/Password** seçeneğini aç. Alttaki "Email link" kapalı kalsın.
2. **Firestore Database → Create database.** "Production mode" seç. Yer olarak Avrupa'yı (`eur3`) seçebilirsin; bu sonradan değişmez.
3. **Firestore Database → Rules.** Oradaki metnin tamamını sil, [firestore.rules](firestore.rules) dosyasının tamamını yapıştır, **Publish**'e bas.
4. **Firestore Database → Data → Start collection.** Davet kodunu burada belirlersin:
   - Collection ID: `ayarlar`
   - Document ID: `davet`
   - Field: `kod`, Type: `string`, Value: kendi belirlediğin kod

Kod en az 8 karakter olsun; küçük harf ve rakam kullan, Türkçe harf kullanma. Kodu GitHub'a yazma.
Değiştirmek istersen aynı yerden değiştir; eski üyeler etkilenmez.

### 2. GitHub
1. **Settings → General → Repository name:** `yks-takip` yap (küçük harf). Adres buna göre oluşur.
2. **Settings → Pages:** Source "Deploy from a branch", Branch `main`, klasör `/docs`, **Save**.

Birkaç dakika sonra adres açılır: https://erenfpv.github.io/yks-takip/

## Telefona ekleme
- **iPhone, iPad:** Safari'de aç → Paylaş → **Ana Ekrana Ekle**.
- **Android:** Chrome'da aç → sağ üstteki üç nokta → **Ana ekrana ekle** ya da **Uygulamayı yükle**.

Önce ana ekrana ekle, sonra oradan açıp giriş yap. İlk açılışta internet gerekir, sonra internetsiz de çalışır.

## Geliştirme
Komutlar [CLAUDE.md](CLAUDE.md) dosyasında. Testler için Node 22+, Java 21+ ve Chromium gerekir.
